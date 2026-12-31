import {
  addDoc,
  collection,
  DocumentData,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  QueryDocumentSnapshot,
  QuerySnapshot,
  query,
  runTransaction,
  updateDoc,
  WithFieldValue,
  WriteBatch,
  where,
  writeBatch,
} from "firebase/firestore";
import { ArrayError } from "~/types/ArrayError.ts";
import { DuplicateNameError } from "~/types/DuplicateNameError.ts";
import type { Image } from "~/types/Image.ts";
import { MemberPackItem } from "~/types/MemberPackItem.ts";
import { NamedEntity } from "~/types/NamedEntity.ts";
import { PackItem } from "~/types/PackItem.ts";
import { createBulkPackItemOperations } from "./bulkPackItems.ts";
import { type ChangeActor, logItemAdded, logItemDeleted, logItemImage, logItemUpdated } from "./changeLog.ts";
import { commitBulkWrites } from "./commitBulkWrites.ts";
import { CopyItemsError, type CopyItemsResult, planItemCopy, resetMemberChecks } from "./copyItems.ts";
import { firestore } from "./firebase.ts";
import { incomingMoveSource, movedListData, PendingMoveError, pendingMoveDestination } from "./moveListChanges.ts";
import { getPackItemChecked, normalizePackItem, withPackItemMembers } from "./packItemState.ts";
import { sortEntities } from "./utils.ts";

const SPACES_KEY = "spaces";
const CATEGORIES_KEY = "categories";
const MEMBERS_KEY = "members";
const PACK_ITEMS_KEY = "packItems";
const IMAGES_KEY = "images";
const PACKING_LISTS_KEY = "packingLists";
const FIRESTORE_IN_LIMIT = 30;

function fromQueryResult<K>(res: QuerySnapshot) {
  return res.docs.map((d: QueryDocumentSnapshot) => ({
    ...d.data(),
    id: d.id,
  })) as K[];
}

function spaceColl(spaceId: string, sub: string) {
  return collection(firestore, SPACES_KEY, spaceId, sub);
}

function spaceDoc(spaceId: string, sub: string, docId: string) {
  return doc(firestore, SPACES_KEY, spaceId, sub, docId);
}

async function add<K extends DocumentData>(spaceId: string, sub: string, data: WithFieldValue<K>) {
  const docRef = await addDoc(spaceColl(spaceId, sub), data);
  if (docRef) return docRef;
  throw new Error("Unable to add to database");
}

async function update<K extends DocumentData>(spaceId: string, sub: string, id: string, data: WithFieldValue<K>) {
  const { id: _, ...rest } = data as DocumentData;
  await updateDoc(doc(spaceColl(spaceId, sub), id), rest);
}

async function del(spaceId: string, sub: string, id: string) {
  await deleteDoc(spaceDoc(spaceId, sub, id));
}

async function updateInBatch<K extends DocumentData>(spaceId: string, sub: string, data: WithFieldValue<K>[]) {
  const batch = writeBatch(firestore);
  const coll = spaceColl(spaceId, sub);
  for (const d of data) {
    const { id: docId, ...rest } = d as DocumentData;
    batch.update(doc(coll, docId), rest);
  }
  await batch.commit();
}

function addBatch<K extends DocumentData>(spaceId: string, sub: string, batch: WriteBatch, data: WithFieldValue<K>) {
  const docRef = doc(spaceColl(spaceId, sub));
  batch.set(docRef, data);
  return docRef.id;
}

async function updateNamedEntities(spaceId: string, sub: string, entities: NamedEntity[] | NamedEntity) {
  if (Array.isArray(entities)) {
    await updateInBatch(spaceId, sub, entities);
  } else {
    await update(spaceId, sub, entities.id, entities);
  }
}

function throwNamedEntityArrayError(type: string, packItems: PackItem[], packingLists: NamedEntity[]) {
  throw new ArrayError([
    `${type} was not deleted. It's in use by the following pack items:`,
    ...packItems.slice(0, 5).map((t) => {
      const name = packingLists.find((pl) => pl.id === t.packingList)?.name;
      return t.name + (name ? ` (in ${name})` : "");
    }),
    packItems.length > 5 ? " and more..." : "",
  ]);
}

type DeleteSink = { delete: (ref: Parameters<WriteBatch["delete"]>[0]) => unknown };

async function deletePackItemsForList(spaceId: string, listId: string, batch: DeleteSink, onlyIfEmpty = false) {
  const q = query(spaceColl(spaceId, PACK_ITEMS_KEY), where("packingList", "==", listId));
  const items = fromQueryResult<PackItem>(await getDocs(q));
  if (onlyIfEmpty && items.length) throw new Error("List is no longer empty");
  for (const item of items) {
    batch.delete(spaceDoc(spaceId, PACK_ITEMS_KEY, item.id));
  }
}

async function deleteImagesForEntity(spaceId: string, id: string, types: string[], batch: DeleteSink) {
  const q = query(spaceColl(spaceId, IMAGES_KEY), where("typeId", "==", id));
  const images = fromQueryResult<{ id: string; type: string }>(await getDocs(q));
  const validTypes = new Set(types);
  for (const image of images) {
    if (!validTypes.has(image.type)) continue;
    batch.delete(spaceDoc(spaceId, IMAGES_KEY, image.id));
  }
}

async function assertUniqueEntityName(spaceId: string, collKey: string, name: string, excludeId?: string) {
  const existing = fromQueryResult<NamedEntity>(await getDocs(spaceColl(spaceId, collKey)));
  const lower = name.trim().toLowerCase();
  const dup = existing.find((e) => e.name.toLowerCase() === lower && e.id !== excludeId);
  if (dup) throw new DuplicateNameError(name);
}

async function assertUniqueItemName(
  spaceId: string,
  name: string,
  category: string,
  packingList: string,
  excludeId?: string
) {
  const q = query(
    spaceColl(spaceId, PACK_ITEMS_KEY),
    where("packingList", "==", packingList),
    where("category", "==", category)
  );
  const items = fromQueryResult<PackItem>(await getDocs(q));
  const lower = name.trim().toLowerCase();
  const dup = items.find((i) => i.name.toLowerCase() === lower && i.id !== excludeId);
  if (dup) throw new DuplicateNameError(name);
}

async function assertPackingListExists(spaceId: string, packingList: string) {
  if (!packingList) throw new Error("Pack item must belong to a packing list");
  const snapshot = await getDoc(spaceDoc(spaceId, PACKING_LISTS_KEY, packingList));
  if (!snapshot.exists()) throw new Error("Pack item references a missing packing list");
}

async function assertCopyTargetList(spaceId: string, packingList: string) {
  if (!packingList) throw new Error("Pack item must belong to a packing list");
  const snapshot = await getDoc(spaceDoc(spaceId, PACKING_LISTS_KEY, packingList));
  if (!snapshot.exists()) throw new Error("Pack item references a missing packing list");
  if (snapshot.data().archived) throw new Error("Cannot copy items to an archived list");
}

async function getPackItem(spaceId: string, id: string): Promise<PackItem | undefined> {
  const snapshot = await getDoc(spaceDoc(spaceId, PACK_ITEMS_KEY, id));
  return snapshot.exists() ? normalizePackItem({ ...snapshot.data(), id: snapshot.id } as PackItem) : undefined;
}

const PACK_ITEM_IMAGE_TYPES = new Set(["packItem", "packItems"]);

async function getImageRef(spaceId: string, imageId: string): Promise<{ type: string; typeId: string } | undefined> {
  const snapshot = await getDoc(spaceDoc(spaceId, IMAGES_KEY, imageId));
  return snapshot.exists() ? (snapshot.data() as { type: string; typeId: string }) : undefined;
}

async function logPackItemImageChange(spaceId: string, actor: ChangeActor | undefined, type: string, typeId: string) {
  if (!PACK_ITEM_IMAGE_TYPES.has(type)) return;
  await logItemImage(spaceId, actor, await getPackItem(spaceId, typeId));
}

export function createWriteDb(spaceId: string, actor?: ChangeActor, canEdit = true) {
  const db = {
    ...createBulkPackItemOperations(spaceId, actor),
    addPackItem: async (
      name: string,
      members: MemberPackItem[],
      category: string,
      packingList: string,
      rank: number,
      url?: string
    ): Promise<PackItem> => {
      await assertPackingListExists(spaceId, packingList);
      await assertUniqueItemName(spaceId, name, category, packingList);
      const fields = {
        name,
        members,
        checked: false,
        category,
        packingList,
        rank,
        ...(url ? { url } : {}),
      };
      const ref = await add(spaceId, PACK_ITEMS_KEY, fields);
      const item: PackItem = { id: ref.id, ...fields };
      await logItemAdded(spaceId, actor, item);
      return item;
    },
    updatePackItem: async (packItem: PackItem) => {
      await assertPackingListExists(spaceId, packItem.packingList);
      const before = await getPackItem(spaceId, packItem.id);
      const { url: _url, ...fields } = packItem;
      await update(spaceId, PACK_ITEMS_KEY, packItem.id, fields);
      await logItemUpdated(spaceId, actor, before, packItem);
    },
    updatePackItemUrl: (id: string, url: string | null) =>
      update(spaceId, PACK_ITEMS_KEY, id, { url: url ?? deleteField() }),
    deletePackItem: async (id: string) => {
      const before = await getPackItem(spaceId, id);
      const batch = writeBatch(firestore);
      batch.delete(spaceDoc(spaceId, PACK_ITEMS_KEY, id));
      await deleteImagesForEntity(spaceId, id, ["packItem", "packItems"], batch);
      await batch.commit();
      await logItemDeleted(spaceId, actor, before);
    },
    deletePackingList: async (id: string, onlyIfEmpty = false) => {
      const listSnap = await getDoc(spaceDoc(spaceId, PACKING_LISTS_KEY, id));
      if (listSnap.exists() && (pendingMoveDestination(listSnap.data()) || incomingMoveSource(listSnap.data()))) {
        // Deleting either end of an interrupted move would strand the
        // other end's marker and block it from ever moving again.
        throw new PendingMoveError("Finish the interrupted move of this list before deleting it");
      }
      // Collect child references first, then delete children and list in
      // one transaction that checks the move markers: a move starting
      // concurrently cannot slip its marker in between, and a refused
      // deletion leaves the list's contents untouched.
      const childRefs: Parameters<WriteBatch["delete"]>[0][] = [];
      const collect: DeleteSink = { delete: (ref) => childRefs.push(ref) };
      await deletePackItemsForList(spaceId, id, collect, onlyIfEmpty);
      await deleteImagesForEntity(spaceId, id, ["packingList", "packingLists"], collect);
      await runTransaction(firestore, async (transaction) => {
        const ref = spaceDoc(spaceId, PACKING_LISTS_KEY, id);
        const snap = await transaction.get(ref);
        if (!snap.exists()) return;
        if (pendingMoveDestination(snap.data()) || incomingMoveSource(snap.data())) {
          throw new PendingMoveError("Finish the interrupted move of this list before deleting it");
        }
        for (const childRef of childRefs) transaction.delete(childRef);
        transaction.delete(ref);
      });
    },
    addMember: async (name: string, rank = 0): Promise<NamedEntity> => {
      await assertUniqueEntityName(spaceId, MEMBERS_KEY, name);
      const ref = await add(spaceId, MEMBERS_KEY, { name, rank });
      return { id: ref.id, name, rank };
    },
    updateMembers: async (toUpdate: NamedEntity[] | NamedEntity) => {
      if (!Array.isArray(toUpdate)) {
        await assertUniqueEntityName(spaceId, MEMBERS_KEY, toUpdate.name, toUpdate.id);
      }
      await updateNamedEntities(spaceId, MEMBERS_KEY, toUpdate);
    },
    addCategory: async (name: string, rank = 0): Promise<NamedEntity> => {
      await assertUniqueEntityName(spaceId, CATEGORIES_KEY, name);
      const ref = await add(spaceId, CATEGORIES_KEY, { name, rank });
      return { id: ref.id, name, rank };
    },
    updateCategories: async (categories: NamedEntity[] | NamedEntity) => {
      if (!Array.isArray(categories)) {
        await assertUniqueEntityName(spaceId, CATEGORIES_KEY, categories.name, categories.id);
      }
      await updateNamedEntities(spaceId, CATEGORIES_KEY, categories);
    },
    updatePackingLists: async (packingLists: NamedEntity[] | NamedEntity) => {
      if (!Array.isArray(packingLists)) {
        await assertUniqueEntityName(spaceId, PACKING_LISTS_KEY, packingLists.name, packingLists.id);
      }
      // A stale snapshot must never write move bookkeeping back after a
      // finished move cleared it; that would block the list forever.
      const stripped = (Array.isArray(packingLists) ? packingLists : [packingLists]).map(
        (list) => ({ id: list.id, ...movedListData(list as unknown as Record<string, unknown>) }) as NamedEntity
      );
      await updateNamedEntities(spaceId, PACKING_LISTS_KEY, Array.isArray(packingLists) ? stripped : stripped[0]);
    },
    addImage: async (type: string, typeId: string, url: string): Promise<void> => {
      await add(spaceId, IMAGES_KEY, { type, typeId, url });
      await logPackItemImageChange(spaceId, actor, type, typeId);
    },
    async updateImage(imageId: string, fileUrl: string) {
      await update(spaceId, IMAGES_KEY, imageId, { url: fileUrl });
      const image = await getImageRef(spaceId, imageId);
      if (image) await logPackItemImageChange(spaceId, actor, image.type, image.typeId);
    },
    async deleteImage(imageId: string) {
      await del(spaceId, IMAGES_KEY, imageId);
    },
    initBatch: () => writeBatch(firestore),
    deletePackItemBatch(id: string, batch: WriteBatch) {
      batch.delete(spaceDoc(spaceId, PACK_ITEMS_KEY, id));
    },
    addCategoryBatch(category: string, batch: WriteBatch) {
      return addBatch(spaceId, CATEGORIES_KEY, batch, { name: category });
    },
    addMemberBatch(member: string, batch: WriteBatch) {
      return addBatch(spaceId, MEMBERS_KEY, batch, { name: member });
    },
    updatePackItemBatch<K extends DocumentData>(data: WithFieldValue<K>, batch: WriteBatch) {
      const { id, url: _url, ...rest } = data as DocumentData;
      batch.update(spaceDoc(spaceId, PACK_ITEMS_KEY, id), rest);
    },
    async updatePackItemsBatched(items: PackItem[]) {
      const batch = writeBatch(firestore);
      for (const item of items) {
        db.updatePackItemBatch(item, batch);
      }
      await batch.commit();
    },
    addPackItemBatch(
      batch: WriteBatch,
      name: string,
      members: MemberPackItem[],
      category: string,
      rank: number,
      packingList: string,
      url?: string
    ) {
      return addBatch(spaceId, PACK_ITEMS_KEY, batch, {
        name,
        members,
        checked: false,
        category,
        packingList,
        rank,
        ...(url ? { url } : {}),
      });
    },
    async deleteCategory(id: string, packingLists: NamedEntity[], deleteEvenIfUsed = false) {
      const q = query(spaceColl(spaceId, PACK_ITEMS_KEY), where("category", "==", id));
      const packItems: PackItem[] = fromQueryResult(await getDocs(q));
      if (packItems.length) {
        if (!deleteEvenIfUsed) throwNamedEntityArrayError("Category", packItems, packingLists);
        const batch = writeBatch(firestore);
        for (const packItem of packItems) {
          packItem.category = "";
          db.updatePackItemBatch(packItem, batch);
        }
        await batch.commit();
      }
      const batch = writeBatch(firestore);
      await deleteImagesForEntity(spaceId, id, ["category", "categories"], batch);
      batch.delete(spaceDoc(spaceId, CATEGORIES_KEY, id));
      await batch.commit();
    },
    async deleteMember(id: string, packingLists: NamedEntity[], deleteEvenIfUsed = false) {
      const member = await getDoc(spaceDoc(spaceId, MEMBERS_KEY, id));
      if (member.data()?.userId) throw new Error("Real users cannot be deleted");
      const q = query(spaceColl(spaceId, PACK_ITEMS_KEY), where("members", "!=", []));
      let packItems: PackItem[] = fromQueryResult(await getDocs(q));
      packItems = packItems.filter((t) => t.members.find((m) => m.id === id));
      if (packItems.length) {
        if (!deleteEvenIfUsed) throwNamedEntityArrayError("Member", packItems, packingLists);
        const batch = writeBatch(firestore);
        for (const packItem of packItems) {
          db.updatePackItemBatch(
            withPackItemMembers(
              packItem,
              packItem.members.filter((m) => m.id !== id)
            ),
            batch
          );
        }
        await batch.commit();
      }
      const batch = writeBatch(firestore);
      await deleteImagesForEntity(spaceId, id, ["member", "members"], batch);
      batch.delete(spaceDoc(spaceId, MEMBERS_KEY, id));
      await batch.commit();
    },
    async moveMemberAssignments(sourceId: string, targetId: string) {
      if (sourceId === targetId) return;
      const q = query(spaceColl(spaceId, PACK_ITEMS_KEY), where("members", "!=", []));
      const packItems = fromQueryResult<PackItem>(await getDocs(q));
      const updates = packItems.flatMap((item) => {
        const source = item.members.find((member) => member.id === sourceId);
        if (!source) return [];
        const hasTarget = item.members.some((member) => member.id === targetId);
        const members = hasTarget
          ? item.members.filter((member) => member.id !== sourceId)
          : item.members.map((member) => (member.id === sourceId ? { id: targetId, checked: source.checked } : member));
        return [withPackItemMembers(item, members)];
      });
      await db.updatePackItemsBatched(updates);
    },
    async getFirstPackingList(): Promise<NamedEntity | undefined> {
      const lists = fromQueryResult(await getDocs(spaceColl(spaceId, PACKING_LISTS_KEY))) as NamedEntity[];
      return lists.length ? lists[0] : undefined;
    },
    async addPackingList(name: string, rank: number) {
      await assertUniqueEntityName(spaceId, PACKING_LISTS_KEY, name);
      const ref = await add(spaceId, PACKING_LISTS_KEY, { name, rank });
      return ref.id;
    },
    async getPackingList(id: string) {
      const res = await getDoc(spaceDoc(spaceId, PACKING_LISTS_KEY, id));
      return res.exists() ? ({ ...res.data(), id: res.id } as NamedEntity) : undefined;
    },
    async getCategories() {
      return fromQueryResult<NamedEntity>(await getDocs(spaceColl(spaceId, CATEGORIES_KEY)));
    },
    async getImagesForEntities(entityIds: string[]) {
      const ids = [...new Set(entityIds.filter(Boolean))];
      const batches = Array.from({ length: Math.ceil(ids.length / FIRESTORE_IN_LIMIT) }, (_, index) =>
        ids.slice(index * FIRESTORE_IN_LIMIT, (index + 1) * FIRESTORE_IN_LIMIT)
      );
      const snapshots = await Promise.all(
        batches.map((batch) => getDocs(query(spaceColl(spaceId, IMAGES_KEY), where("typeId", "in", batch))))
      );
      return snapshots.flatMap(fromQueryResult<Image>);
    },
    async updatePackingList(packingList: NamedEntity) {
      await assertUniqueEntityName(spaceId, PACKING_LISTS_KEY, packingList.name, packingList.id);
      return update(spaceId, PACKING_LISTS_KEY, packingList.id, {
        id: packingList.id,
        ...movedListData(packingList as unknown as Record<string, unknown>),
      });
    },
    deletePackingListBatch(id: string, batch: WriteBatch) {
      batch.delete(spaceDoc(spaceId, PACKING_LISTS_KEY, id));
    },
    addPackingListBatch(name: string, batch: WriteBatch, rank: number) {
      return addBatch(spaceId, PACKING_LISTS_KEY, batch, { name, rank });
    },
    async getPackItemsForList(packingListId: string): Promise<PackItem[]> {
      const q = query(spaceColl(spaceId, PACK_ITEMS_KEY), where("packingList", "==", packingListId));
      return fromQueryResult(await getDocs(q)) as PackItem[];
    },
    /**
     * Copy items into another list in the same space, as one bulk operation.
     * Duplicates (same name in the same category in the target) are skipped,
     * category/member assignments/rank/url are kept, the new items start
     * unchecked (member packed flags reset too) and images are not copied —
     * the same semantics as copying a whole list. Archived targets refuse.
     * Writes are split under Firestore's 500-write batch limit; if a later
     * batch fails, CopyItemsError reports how many items already landed.
     * Like whole-list copying this writes no per-item change-log entries.
     */
    async copyItemsToList(items: PackItem[], targetListId: string): Promise<CopyItemsResult> {
      await assertCopyTargetList(spaceId, targetListId);
      const existing = await db.getPackItemsForList(targetListId);
      const { toCopy, skipped } = planItemCopy(items, existing);
      let copied = 0;
      try {
        await commitBulkWrites(
          toCopy.map((item) => ({
            writes: [
              {
                apply: (batch: WriteBatch) => {
                  db.addPackItemBatch(
                    batch,
                    item.name,
                    resetMemberChecks(item.members),
                    item.category,
                    item.rank,
                    targetListId,
                    item.url
                  );
                },
              },
            ],
            completed: 1,
          })),
          (completed) => {
            copied = completed;
          }
        );
      } catch (error) {
        throw new CopyItemsError(copied, error);
      }
      return { copied: toCopy.length, skipped };
    },
    async copyPackItemsToList(sourceListId: string, targetListId: string): Promise<void> {
      const items = await db.getPackItemsForList(sourceListId);
      if (items.length === 0) return;
      await db.copyItemsToList(items, targetListId);
    },
    async uncheckAllItems(packingListId: string): Promise<void> {
      const items = await db.getPackItemsForList(packingListId);
      const checkedItems = items.filter(getPackItemChecked);
      if (checkedItems.length === 0) return;
      const batch = writeBatch(firestore);
      for (const item of checkedItems) {
        batch.update(spaceDoc(spaceId, PACK_ITEMS_KEY, item.id), {
          checked: false,
          members: item.members.map((member) => ({
            ...member,
            checked: false,
          })),
        });
      }
      await batch.commit();
    },
    updateCategoryBatch<K extends DocumentData>(data: WithFieldValue<K>, batch: WriteBatch) {
      const { id, ...rest } = data as DocumentData;
      batch.update(spaceDoc(spaceId, CATEGORIES_KEY, id), rest);
    },
    getPackItemsForAllPackingLists: async () => {
      const q = query(spaceColl(spaceId, PACK_ITEMS_KEY));
      const allPackItems = fromQueryResult<PackItem>(await getDocs(q));
      sortEntities(allPackItems);
      return allPackItems;
    },
    updatePackingListInfo: async (id: string, notes: string, showNotes: boolean, dueAt: number | null) => {
      await update(spaceId, PACKING_LISTS_KEY, id, {
        notes,
        showNotes,
        dueAt: dueAt == null ? deleteField() : dueAt,
      });
    },
  };
  return canEdit ? db : guardReadonlyWriteDb(db);
}

export type WriteDb = ReturnType<typeof createWriteDb>;

// Read methods stay available in a readonly space (list PDF sharing and
// similar only read the source space). Everything else writes.
const READ_METHODS = new Set([
  "getFirstPackingList",
  "getPackingList",
  "getCategories",
  "getImagesForEntities",
  "getPackItemsForList",
  "getPackItemsForAllPackingLists",
]);

// Write methods that return synchronously (batch builders); the rest
// return promises, so their refusal is a rejected promise.
const SYNC_WRITE_METHODS = new Set([
  "initBatch",
  "deletePackItemBatch",
  "addCategoryBatch",
  "addMemberBatch",
  "updatePackItemBatch",
  "addPackItemBatch",
  "deletePackingListBatch",
  "addPackingListBatch",
  "updateCategoryBatch",
]);

export const READONLY_WRITE_ERROR = "This space is read-only for you; changes are not allowed";

/**
 * Safety net behind the UI: in a readonly space every writeDb write is
 * refused with a clear error instead of reaching Firestore. The UI hides
 * edit affordances, so reaching this means a missed button.
 */
export function guardReadonlyWriteDb<T extends Record<string, unknown>>(db: T): T {
  return new Proxy(db, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop !== "string" || typeof value !== "function" || READ_METHODS.has(prop)) return value;
      if (SYNC_WRITE_METHODS.has(prop)) {
        return () => {
          throw new Error(READONLY_WRITE_ERROR);
        };
      }
      return () => Promise.reject(new Error(READONLY_WRITE_ERROR));
    },
  });
}
