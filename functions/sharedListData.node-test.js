import assert from "node:assert/strict";
import test from "node:test";
import { readSharedList, validShareKey } from "./sharedListData.js";

const key = { spaceId: "space", listId: "list", token: "a".repeat(64) };
const dbRoot = "spaces/space";
const snapshot = (path, data) => ({ id: path.split("/").at(-1), exists: data !== undefined, data: () => data });

function reference(path, filters = []) {
  const child = (name) => reference(`${path}/${name}`);
  return { path, filters, collection: child, doc: child, where: (...filter) => reference(path, [...filters, filter]) };
}

function fakeDb(docs) {
  const reads = [];
  const tx = {
    getAll: async (...refs) => refs.map(({ path }) => snapshot(path, docs[path])),
    get: async ({ path, filters }) => {
      reads.push([path, filters]);
      return {
        docs: Object.entries(docs)
          .filter(([id]) => id.startsWith(`${path}/`) && !id.slice(path.length + 1).includes("/"))
          .filter(([, data]) =>
            filters.every(([field, op, value]) => (op === "in" ? value.includes(data[field]) : data[field] === value))
          )
          .map(([id, data]) => snapshot(id, data)),
      };
    },
  };
  return { reads, collection: reference, runTransaction: async (read) => read(tx) };
}

function fixtures() {
  return {
    [dbRoot]: { members: ["private-user-id"] },
    [`${dbRoot}/packingLists/list`]: { name: "Hike", notes: "Bring water", dueAt: 100, internal: "private" },
    [`${dbRoot}/listShares/list`]: { token: key.token },
    [`${dbRoot}/packItems/boots`]: {
      name: "Boots",
      packingList: "list",
      category: "gear",
      checked: false,
      members: ["visitor"],
      url: "https://example.com/boots",
    },
    [`${dbRoot}/packItems/other`]: { name: "Private item", packingList: "another-list" },
    [`${dbRoot}/categories/gear`]: { name: "Gear" },
    [`${dbRoot}/members/visitor`]: { name: "Alex", email: "private@example.com" },
    [`${dbRoot}/images/itemPhoto`]: { type: "packItems", typeId: "boots", url: "emoji:boots" },
    [`${dbRoot}/images/categoryPhoto`]: { type: "categories", typeId: "gear", url: "emoji:gear" },
    [`${dbRoot}/images/listPhoto`]: { type: "packingLists", typeId: "list", url: "emoji:hike" },
    [`${dbRoot}/images/otherPhoto`]: { type: "packItems", typeId: "other", url: "private image" },
  };
}

test("malformed share keys are rejected", () => {
  assert.equal(validShareKey(key), true);
  assert.equal(validShareKey({ ...key, spaceId: "../space" }), false);
  assert.equal(validShareKey({ ...key, token: ["a".repeat(64)] }), false);
});

test("wrong tokens, revocation, deleted lists and deleted Spaces never read list contents", async () => {
  const wrongToken = fakeDb(fixtures());
  assert.equal(await readSharedList(wrongToken, { ...key, token: "b".repeat(64) }), null);
  assert.deepEqual(wrongToken.reads, []);
  for (const removed of [dbRoot, `${dbRoot}/listShares/list`, `${dbRoot}/packingLists/list`]) {
    const docs = fixtures();
    delete docs[removed];
    const db = fakeDb(docs);
    assert.equal(await readSharedList(db, key), null);
    assert.deepEqual(db.reads, []);
  }
});

test("guests see only list details and the current assigned packing status", async () => {
  const docs = fixtures();
  const db = fakeDb(docs);
  assert.deepEqual(await readSharedList(db, key), {
    name: "Hike",
    notes: "Bring water",
    dueAt: 100,
    image: "emoji:hike",
    groups: [
      {
        id: "gear",
        name: "Gear",
        image: "emoji:gear",
        items: [
          {
            id: "boots",
            name: "Boots",
            url: "https://example.com/boots",
            image: "emoji:boots",
            checked: false,
            members: [{ name: "Alex", checked: false }],
          },
        ],
      },
    ],
  });
  docs[`${dbRoot}/packItems/boots`].members = [{ id: "visitor", checked: true }];
  const latest = await readSharedList(db, key);
  assert.equal(latest.groups[0].items[0].checked, true);
});
