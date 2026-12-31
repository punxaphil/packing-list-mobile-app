import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { Space, SpaceRole } from "~/types/Space.ts";
import type { SpaceInvite } from "~/types/SpaceInvite.ts";
import type { UserProfile } from "~/types/UserProfile.ts";
import { type BulkWrite, commitBulkWrites } from "./commitBulkWrites.ts";
import { firestore, getUserId } from "./firebase.ts";
import {
  categoryIdsForMove,
  incomingMoveSource,
  movedListData,
  orderMoveWriteGroups,
  PendingMoveError,
  pendingMoveDestination,
  planMovedChanges,
  resumeTargetListId,
} from "./moveListChanges.ts";
import { isReadonlyEmail, isReadonlyInSpace, type ReadonlyListOp, readonlyToggleOps } from "./spaceRole.ts";

const SPACES = "spaces";
const USERS = "users";
const INVITES = "invites";

export async function findUserIdByEmail(email: string): Promise<string | undefined> {
  const normalized = email.trim().toLowerCase();
  const q = query(collection(firestore, USERS), where("email", "==", normalized));
  const snap = await getDocs(q);
  return snap.docs[0]?.id;
}

export async function createSpace(name: string, email: string): Promise<Space> {
  const userId = getUserId();
  const space: Omit<Space, "id"> = {
    name,
    ownerId: userId,
    members: [userId],
    memberEmails: [email],
  };
  const ref = await addDoc(collection(firestore, SPACES), space);
  return { id: ref.id, ...space };
}

export function subscribeToSpaces(
  spaceIds: string[],
  onUpdate: (spaces: Space[], resolvedSpaceIds: ReadonlySet<string>) => void
) {
  const unique = [...new Set(spaceIds)];
  if (!unique.length) {
    onUpdate([], new Set());
    return () => undefined;
  }
  const spaceMap = new Map<string, Space>();
  const resolvedSpaceIds = new Set<string>();
  const emit = () => onUpdate([...spaceMap.values()], new Set(resolvedSpaceIds));
  const unsubscribes = unique.map((id) =>
    onSnapshot(
      doc(firestore, SPACES, id),
      (snap) => {
        resolvedSpaceIds.add(id);
        if (snap.exists()) {
          spaceMap.set(id, { id, ...snap.data() } as Space);
        } else {
          spaceMap.delete(id);
        }
        emit();
      },
      () => {
        resolvedSpaceIds.add(id);
        spaceMap.delete(id);
        emit();
      }
    )
  );
  return () => {
    for (const u of unsubscribes) u();
  };
}

export async function updateSpaceName(spaceId: string, name: string) {
  await updateDoc(doc(firestore, SPACES, spaceId), { name });
}

export async function removeEmailFromSpace(spaceId: string, email: string) {
  await updateDoc(doc(firestore, SPACES, spaceId), {
    memberEmails: arrayRemove(email, email.trim().toLowerCase()),
    readonlyMemberEmails: arrayRemove(email, email.trim().toLowerCase()),
  });
}

export async function addMemberEmailToSpace(spaceId: string, email: string, role: SpaceRole) {
  // The email marking is set by the owner at invite time, and Firestore
  // rules do not let the invited user change it when joining. That is what
  // stops a readonly invitee from promoting themselves on accept. An
  // existing member invited as editor keeps their readonly user-id marking
  // (and badge) until they accept.
  await updateDoc(doc(firestore, SPACES, spaceId), {
    memberEmails: arrayUnion(email),
    readonlyMemberEmails: role === "readonly" ? arrayUnion(email) : arrayRemove(email),
  });
}

export async function addMemberIdToSpace(spaceId: string, userId: string, role: SpaceRole) {
  await updateDoc(
    doc(firestore, SPACES, spaceId),
    role === "readonly"
      ? {
          members: arrayUnion(userId),
          readonlyMembers: arrayUnion(userId),
        }
      : {
          members: arrayUnion(userId),
          // Accepting an editor invite lifts a previous readonly role. The
          // email marking was already removed by the owner at invite time.
          readonlyMembers: arrayRemove(userId),
        }
  );
}

const toArrayOp = (op: ReadonlyListOp) => ("union" in op ? arrayUnion(...op.union) : arrayRemove(...op.remove));

/**
 * Owner toggling a member between full access and readonly, without
 * removing and re-inviting them. Updates the space's readonly lists and
 * any pending invite's role in one batch, so a not-yet-accepted invitee
 * also gets the new role when they accept.
 */
export async function setMemberReadonly(
  spaceId: string,
  email: string,
  userId: string | undefined,
  readonly: boolean,
  ownerEmail: string
) {
  const ops = readonlyToggleOps(email, userId, readonly);
  // Constrain by fromEmail so the invite read rules (sender or recipient)
  // can prove every result is readable; the owner sent the invite.
  const pendingInvites = await getDocs(
    query(
      collection(firestore, INVITES),
      where("spaceId", "==", spaceId),
      where("fromEmail", "==", ownerEmail.trim().toLowerCase()),
      where("toEmail", "==", email.trim().toLowerCase()),
      where("status", "==", "pending")
    )
  );
  const batch = writeBatch(firestore);
  batch.update(doc(firestore, SPACES, spaceId), {
    readonlyMemberEmails: toArrayOp(ops.emails),
    ...(ops.members ? { readonlyMembers: toArrayOp(ops.members) } : {}),
  });
  for (const invite of pendingInvites.docs) {
    batch.update(invite.ref, { role: readonly ? "readonly" : "editor" });
  }
  await batch.commit();
}

export async function deleteSpace(spaceId: string) {
  const listsSnap = await getDocs(collection(firestore, SPACES, spaceId, "packingLists"));
  const midMove = listsSnap.docs.some(
    (listDoc) => pendingMoveDestination(listDoc.data()) || incomingMoveSource(listDoc.data())
  );
  if (midMove) {
    // Deleting either end of an interrupted move would strand the other
    // end's marker with nowhere to resume to.
    throw new PendingMoveError("Finish the interrupted move in this space before deleting it");
  }
  await deleteDoc(doc(firestore, SPACES, spaceId));
}

export async function moveListToSpace(sourceSpaceId: string, targetSpaceId: string, listId: string): Promise<void> {
  const userId = getUserId();
  const profile = await getUserProfile(userId);
  const userEmail = profile?.email?.trim().toLowerCase() ?? "";
  if (userEmail) {
    await ensureUserMemberId(sourceSpaceId, userId, userEmail);
    await ensureUserMemberId(targetSpaceId, userId, userEmail);
  }
  // Moving deletes from the source and writes to the target, so it needs
  // edit access in both spaces.
  const [sourceSpaceSnap, targetSpaceSnap] = await Promise.all([
    getDoc(doc(firestore, SPACES, sourceSpaceId)),
    getDoc(doc(firestore, SPACES, targetSpaceId)),
  ]);
  const sourceSpace = sourceSpaceSnap.data() as Space | undefined;
  const targetSpace = targetSpaceSnap.data() as Space | undefined;
  if (isReadonlyInSpace(sourceSpace, userId, userEmail) || isReadonlyInSpace(targetSpace, userId, userEmail)) {
    throw new Error("Cannot move a list from or to a space where you can only read");
  }

  const listSnap = await getDoc(doc(firestore, SPACES, sourceSpaceId, "packingLists", listId));
  if (!listSnap.exists()) return;
  const listData = listSnap.data();
  const pendingMove = pendingMoveDestination(listData);
  if (pendingMove && pendingMove.spaceId !== targetSpaceId) {
    // Part of the list may already be in the recorded destination;
    // moving the remainder elsewhere would split items and log across
    // two spaces. Finish that move first, then move on from there.
    throw new PendingMoveError(
      "Finish the interrupted move to its original destination before moving this list elsewhere"
    );
  }
  if (incomingMoveSource(listData)) {
    // This list is the half-populated destination of an interrupted move;
    // moving it on now would split it from the remainder still to arrive.
    throw new PendingMoveError("Finish the interrupted move into this list before moving it on");
  }
  const targetListDoc = doc(firestore, SPACES, targetSpaceId, "packingLists", listId);
  const targetListSnap = await getDoc(targetListDoc);

  const [itemsSnap, changesSnap] = await Promise.all([
    getDocs(query(collection(firestore, SPACES, sourceSpaceId, "packItems"), where("packingList", "==", listId))),
    // The change log (Liständringar) belongs to the list and moves with it;
    // leaving it behind made the moved list look like it had no history.
    getDocs(query(collection(firestore, SPACES, sourceSpaceId, "changes"), where("packingList", "==", listId))),
  ]);
  const items: { id: string; category?: string; members?: { id: string }[] }[] = itemsSnap.docs.map((itemDoc) => ({
    ...(itemDoc.data() as { category?: string; members?: { id: string }[] }),
    id: itemDoc.id,
  }));
  const changes = changesSnap.docs.map((changeDoc) => ({ id: changeDoc.id, data: changeDoc.data() }));
  // Categories referenced only by log entries are mapped too, so no entry
  // ends up pointing at a category missing in the target space.
  const categoryIds = categoryIdsForMove(items, changes);
  const memberIds = [
    ...new Set(
      items.flatMap((item) => ((item.members as { id: string }[] | undefined) ?? []).map((member) => member.id))
    ),
  ];

  const [sourceCategoriesSnap, sourceMembersSnap, targetCategoriesSnap, targetMembersSnap] = await Promise.all([
    getDocs(collection(firestore, SPACES, sourceSpaceId, "categories")),
    getDocs(collection(firestore, SPACES, sourceSpaceId, "members")),
    getDocs(collection(firestore, SPACES, targetSpaceId, "categories")),
    getDocs(collection(firestore, SPACES, targetSpaceId, "members")),
  ]);

  const [sourceImagesSnap, targetImagesSnap] = await Promise.all([
    getDocs(collection(firestore, SPACES, sourceSpaceId, "images")),
    getDocs(collection(firestore, SPACES, targetSpaceId, "images")),
  ]);

  const sourceCategories = sourceCategoriesSnap.docs
    .map((entry) => ({ ...entry.data(), id: entry.id }))
    .filter((entry) => categoryIds.includes(entry.id));
  const sourceMembers = sourceMembersSnap.docs
    .map((entry) => ({ ...entry.data(), id: entry.id }))
    .filter((entry) => memberIds.includes(entry.id));
  const targetCategoryByName = buildEntityNameMap(
    targetCategoriesSnap.docs.map((entry) => ({
      ...entry.data(),
      id: entry.id,
    }))
  );
  const targetMemberByName = buildEntityNameMap(
    targetMembersSnap.docs.map((entry) => ({ ...entry.data(), id: entry.id }))
  );

  const categoryIdMap = await ensureEntityMapping(sourceCategories, targetCategoryByName, targetSpaceId, "categories");
  const memberIdMap = await ensureEntityMapping(sourceMembers, targetMemberByName, targetSpaceId, "members");

  const sourceImages = sourceImagesSnap.docs.map((entry) => ({
    ...entry.data(),
    id: entry.id,
  })) as {
    id: string;
    type: string;
    typeId: string;
    url: string;
  }[];
  const targetImageKeys = new Set(
    targetImagesSnap.docs
      .map((entry) => entry.data() as { type?: string; typeId?: string })
      .filter((image) => typeof image.type === "string" && typeof image.typeId === "string")
      .map((image) => `${image.type}:${image.typeId}`)
  );

  // Resuming an interrupted move reuses its recorded destination, even
  // though that list now exists in the target space; a fresh move mints a
  // new id only on a genuine collision.
  const resumedListId = resumeTargetListId(listData, targetSpaceId);
  const targetListRef = resumedListId
    ? doc(firestore, SPACES, targetSpaceId, "packingLists", resumedListId)
    : targetListSnap.exists()
      ? doc(collection(firestore, SPACES, targetSpaceId, "packingLists"))
      : targetListDoc;
  const targetListId = targetListRef.id;
  const sourceListRef = doc(firestore, SPACES, sourceSpaceId, "packingLists", listId);

  // One write group per document pair, chunked by commitBulkWrites into
  // batches of at most 500 writes: a big list with a long change log would
  // otherwise blow Firestore's batch limit and fail the whole move. See
  // orderMoveWriteGroups for the ordering/failure semantics.
  const imageWrites: BulkWrite[][] = [];
  for (const image of sourceImages) {
    const mappedTypeId =
      image.type === "categories"
        ? categoryIdMap.get(image.typeId)
        : image.type === "members"
          ? memberIdMap.get(image.typeId)
          : undefined;
    if (!mappedTypeId) continue;
    const key = `${image.type}:${mappedTypeId}`;
    if (targetImageKeys.has(key)) continue;
    const targetImageRef = doc(collection(firestore, SPACES, targetSpaceId, "images"));
    const imageData = { type: image.type, typeId: mappedTypeId, url: image.url };
    imageWrites.push([{ apply: (batch) => batch.set(targetImageRef, imageData) }]);
    targetImageKeys.add(key);
  }

  const itemWrites: BulkWrite[][] = itemsSnap.docs.map((itemDoc) => {
    const itemData = itemDoc.data();
    const mappedCategory = (itemData.category as string) ? (categoryIdMap.get(itemData.category as string) ?? "") : "";
    const mappedMembers = ((itemData.members as { id: string; checked: boolean }[] | undefined) ?? [])
      .map((member) => {
        const mappedId = memberIdMap.get(member.id);
        return mappedId ? { ...member, id: mappedId } : null;
      })
      .filter((member): member is { id: string; checked: boolean } => member !== null);
    const sourceItemRef = doc(firestore, SPACES, sourceSpaceId, "packItems", itemDoc.id);
    const targetItemRef = doc(firestore, SPACES, targetSpaceId, "packItems", itemDoc.id);
    const targetItemData = {
      ...itemData,
      category: mappedCategory,
      members: mappedMembers,
      packingList: targetListId,
    };
    return [
      { apply: (batch) => batch.set(targetItemRef, targetItemData) },
      { apply: (batch) => batch.delete(sourceItemRef) },
    ];
  });

  // The log moves, it is not copied: entries are deleted from the source so
  // they cannot resurface there or duplicate when the list moves back.
  const changeWrites: BulkWrite[][] = planMovedChanges(changes, targetListId, categoryIdMap).map((change) => {
    const sourceChangeRef = doc(firestore, SPACES, sourceSpaceId, "changes", change.id);
    const targetChangeRef = doc(firestore, SPACES, targetSpaceId, "changes", change.id);
    return [
      { apply: (batch) => batch.set(targetChangeRef, change.data) },
      { apply: (batch) => batch.delete(sourceChangeRef) },
    ];
  });

  // Destination creation and both move markers commit in one transaction
  // that re-checks the source marker, so two editors starting moves to
  // different destinations cannot both proceed: the loser is rejected
  // before transferring any data. If the transaction fails nothing was
  // recorded, so the list is not trapped by a move that never started.
  await runTransaction(firestore, async (transaction) => {
    const sourceSnap = await transaction.get(sourceListRef);
    if (!sourceSnap.exists()) throw new Error("Packing list no longer exists");
    const sourceData = sourceSnap.data();
    const pending = pendingMoveDestination(sourceData);
    if (pending && (pending.spaceId !== targetSpaceId || pending.listId !== targetListId)) {
      // Also covers two editors racing to the same space with different
      // generated destination ids: only the recorded destination proceeds.
      throw new PendingMoveError(
        "Finish the interrupted move to its original destination before moving this list elsewhere"
      );
    }
    if (incomingMoveSource(sourceData)) {
      throw new PendingMoveError("Finish the interrupted move into this list before moving it on");
    }
    const targetSnap = await transaction.get(targetListRef);
    if (targetSnap.exists() && !resumedListId) {
      // Occupied after the collision check: abort rather than overwrite
      // an unrelated list; retrying the move mints a fresh destination id.
      throw new Error("Destination list id is already in use; retry the move");
    }
    if (targetSnap.exists() && resumedListId) {
      // Resume refreshes only the marker; destination metadata edited
      // since the interruption is kept.
      transaction.update(targetListRef, { pendingMoveFrom: { spaceId: sourceSpaceId, listId } });
    } else {
      transaction.set(targetListRef, {
        ...movedListData(sourceData),
        pendingMoveFrom: { spaceId: sourceSpaceId, listId },
      });
    }
    if (!pending) {
      transaction.update(sourceListRef, { pendingMove: { spaceId: targetSpaceId, listId: targetListId } });
    }
  });

  const groups = orderMoveWriteGroups({
    targetList: [],
    images: imageWrites,
    items: itemWrites,
    changes: changeWrites,
    // Source list deletion and clearing the destination marker are atomic:
    // the destination becomes movable exactly when the move is complete.
    sourceList: [
      { apply: (batch) => batch.delete(sourceListRef) },
      { apply: (batch) => batch.update(targetListRef, { pendingMoveFrom: deleteField() }) },
    ],
  });
  // Data phase, then cleanup: the marker writes never share a batch with
  // the source-list deletion they bookend.
  const commitGroups = (phase: BulkWrite[][]) =>
    commitBulkWrites(
      phase.map((writes) => ({ writes, completed: 1 })),
      () => undefined
    );
  await commitGroups(groups.slice(1, -1));
  await commitGroups([groups[groups.length - 1]]);
}

export async function ensureUserMemberId(spaceId: string, userId: string, normalizedEmail: string) {
  const spaceSnap = await getDoc(doc(firestore, SPACES, spaceId));
  if (!spaceSnap.exists()) return;
  const space = spaceSnap.data() as Space;
  const hasUserId = (space.members ?? []).includes(userId);
  if (hasUserId) return;
  const hasEmail = (space.memberEmails ?? []).some((value) => value.trim().toLowerCase() === normalizedEmail);
  if (!hasEmail) return;
  await updateDoc(doc(firestore, SPACES, spaceId), {
    members: arrayUnion(userId),
    ...(isReadonlyEmail(space, normalizedEmail) ? { readonlyMembers: arrayUnion(userId) } : {}),
  });
}

type SpaceEntity = { id: string; name?: string } & Record<string, unknown>;

function buildEntityNameMap(entities: SpaceEntity[]) {
  const byName = new Map<string, string>();
  for (const entity of entities) {
    const key = normalizeName(entity.name);
    if (key) byName.set(key, entity.id);
  }
  return byName;
}

async function ensureEntityMapping(
  sourceEntities: SpaceEntity[],
  targetByName: Map<string, string>,
  targetSpaceId: string,
  collectionName: "categories" | "members"
) {
  const idMap = new Map<string, string>();
  for (const source of sourceEntities) {
    const key = normalizeName(source.name);
    if (!key) continue;
    const existingId = targetByName.get(key);
    if (existingId) {
      idMap.set(source.id, existingId);
      continue;
    }
    const { id: _id, ...payload } = source;
    const created = await addDoc(collection(firestore, SPACES, targetSpaceId, collectionName), payload);
    targetByName.set(key, created.id);
    idMap.set(source.id, created.id);
  }
  return idMap;
}

function normalizeName(name: unknown) {
  return typeof name === "string" ? name.trim().toLowerCase() : "";
}

export async function getUserProfile(userId: string): Promise<UserProfile | undefined> {
  const snap = await getDoc(doc(firestore, USERS, userId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : undefined;
}

export type MemberData = {
  imagesByEmail: Record<string, string>;
  emailById: Record<string, string>;
};

export async function fetchMemberData(memberIds: string[]): Promise<MemberData> {
  const profiles = await Promise.all([...new Set(memberIds)].map(getUserProfile));
  const imagesByEmail: Record<string, string> = {};
  const emailById: Record<string, string> = {};
  for (const p of profiles) {
    if (!p?.email) continue;
    emailById[p.id] = p.email.toLowerCase();
    if (p.imageUrl) imagesByEmail[p.email.toLowerCase()] = p.imageUrl;
  }
  return { imagesByEmail, emailById };
}

export async function setUserProfile(userId: string, profile: Omit<UserProfile, "id">) {
  await setDoc(doc(firestore, USERS, userId), profile);
}

export async function addSpaceToProfile(userId: string, spaceId: string) {
  await updateDoc(doc(firestore, USERS, userId), {
    spaceIds: arrayUnion(spaceId),
  });
}

export async function removeSpaceFromProfile(userId: string, spaceId: string) {
  await updateDoc(doc(firestore, USERS, userId), {
    spaceIds: arrayRemove(spaceId),
  });
}

export async function updateProfileImageUrl(userId: string, imageUrl: string | null) {
  await updateDoc(doc(firestore, USERS, userId), {
    imageUrl: imageUrl ?? deleteField(),
  });
}

export async function updateProfileName(userId: string, firstName: string, lastName: string) {
  await updateDoc(doc(firestore, USERS, userId), {
    firstName: firstName || deleteField(),
    lastName: lastName || deleteField(),
  });
}

export async function updateProfileWrapItemText(userId: string, wrapItemText: boolean) {
  await updateDoc(doc(firestore, USERS, userId), {
    wrapItemText: wrapItemText || deleteField(),
  });
}

export async function updateProfileHideImagePlaceholder(userId: string, hideImagePlaceholder: boolean) {
  await updateDoc(doc(firestore, USERS, userId), {
    hideImagePlaceholder: hideImagePlaceholder || deleteField(),
  });
}

export async function updateProfileAddNewItemsOnTop(userId: string, addNewItemsOnTop: boolean) {
  await updateDoc(doc(firestore, USERS, userId), {
    addNewItemsOnTop: addNewItemsOnTop || deleteField(),
  });
}

export async function updateProfileCheckedItemsLast(userId: string, checkedItemsLast: boolean) {
  await updateDoc(doc(firestore, USERS, userId), {
    checkedItemsLast: checkedItemsLast || deleteField(),
  });
}

export async function updateProfileForceSingleColumn(userId: string, forceSingleColumn: boolean) {
  await updateDoc(doc(firestore, USERS, userId), {
    forceSingleColumn: forceSingleColumn || deleteField(),
  });
}

export async function markAccountForDeletion(userId: string) {
  await updateDoc(doc(firestore, USERS, userId), { pendingDeletion: true });
}

export async function reactivateAccount(userId: string) {
  await updateDoc(doc(firestore, USERS, userId), { pendingDeletion: deleteField() });
}

export function subscribeToUserProfile(userId: string, onUpdate: (profile: UserProfile | undefined) => void) {
  return onSnapshot(doc(firestore, USERS, userId), (snap) => {
    onUpdate(snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : undefined);
  });
}

export async function createInvite(invite: Omit<SpaceInvite, "id">): Promise<SpaceInvite> {
  const ref = await addDoc(collection(firestore, INVITES), invite);
  return { id: ref.id, ...invite };
}

export function subscribeToPendingInvites(email: string, onUpdate: (invites: SpaceInvite[]) => void) {
  const q = query(collection(firestore, INVITES), where("toEmail", "==", email), where("status", "==", "pending"));
  return onSnapshot(q, (snap) => {
    onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SpaceInvite));
  });
}

export async function updateInviteStatus(inviteId: string, status: "accepted" | "declined") {
  await updateDoc(doc(firestore, INVITES, inviteId), { status });
}
