import { timingSafeEqual } from "node:crypto";
import { assignments, imageRefs, memberId, projectList } from "./sharedListProjection.js";

const DOCUMENT_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SHARE_TOKEN = /^[a-f0-9]{64}$/;
const QUERY_LIMIT = 30;
const matches = (pattern, value) => typeof value === "string" && pattern.test(value);

export const validShareKey = (key) =>
  matches(DOCUMENT_ID, key?.spaceId) && matches(DOCUMENT_ID, key?.listId) && matches(SHARE_TOKEN, key?.token);

const matchesToken = (stored, provided) =>
  matches(SHARE_TOKEN, stored) && timingSafeEqual(Buffer.from(stored, "hex"), Buffer.from(provided, "hex"));

const ids = (values) => [...new Set(values.filter((value) => matches(DOCUMENT_ID, value)))];
const dataById = (snapshots) => new Map(snapshots.filter((snap) => snap.exists).map((snap) => [snap.id, snap.data()]));

async function readEntities(tx, space, collection, values) {
  const refs = ids(values).map((id) => space.collection(collection).doc(id));
  return refs.length ? dataById(await tx.getAll(...refs)) : new Map();
}

function readImageType(tx, space, type, values) {
  const typeIds = ids(values);
  const batches = Array.from({ length: Math.ceil(typeIds.length / QUERY_LIMIT) }, (_, index) =>
    typeIds.slice(index * QUERY_LIMIT, (index + 1) * QUERY_LIMIT)
  );
  return Promise.all(
    batches.map((batch) => tx.get(space.collection("images").where("type", "==", type).where("typeId", "in", batch)))
  );
}

async function readImages(tx, space, refs) {
  const results = await Promise.all(
    Object.entries(refs).map(([type, values]) => readImageType(tx, space, type, values))
  );
  return results.flat(2).flatMap((result) => result.docs.map((snap) => snap.data()));
}

async function readListContents(tx, space, listId, list) {
  const itemResults = await tx.get(space.collection("packItems").where("packingList", "==", listId));
  const items = Array.from(dataById(itemResults.docs).values());
  const refs = imageRefs(
    listId,
    items,
    itemResults.docs.map((snap) => snap.id)
  );
  const [categories, members, images] = await Promise.all([
    readEntities(tx, space, "categories", refs.categories),
    readEntities(tx, space, "members", items.flatMap(assignments).map(memberId)),
    readImages(tx, space, refs),
  ]);
  return projectList({ listId, list, items, itemIds: refs.packItems, categories, members, images });
}

export function readSharedList(db, { spaceId, listId, token }) {
  const space = db.collection("spaces").doc(spaceId);
  return db.runTransaction(
    async (tx) => {
      const [parent, share, list] = await tx.getAll(
        space,
        space.collection("listShares").doc(listId),
        space.collection("packingLists").doc(listId)
      );
      if (!parent.exists || !list.exists || !matchesToken(share.data()?.token, token)) return null;
      return readListContents(tx, space, listId, list.data());
    },
    { readOnly: true }
  );
}
