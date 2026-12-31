import { doc } from "firebase/firestore";
import { describe, expect, it, vi } from "vitest";
import { mocks } from "./bulkPackItemsTestSetup.ts";
import { type BulkWrite, commitBulkWrites } from "./commitBulkWrites.ts";
import { firestore } from "./firebase.ts";
import {
  categoryIdsForMove,
  incomingMoveSource,
  movedListData,
  orderMoveWriteGroups,
  pendingMoveDestination,
  planMovedChanges,
  resumeTargetListId,
} from "./moveListChanges.ts";

vi.mock("./firebase.ts", () => ({ firestore: {} }));
vi.mock("firebase/firestore", async () => (await import("./bulkPackItemsTestSetup.ts")).firestoreMock);

const change = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  data: {
    packingList: "list",
    userId: "user",
    userName: "Johan",
    action: "ticked",
    itemName: "Socks",
    categoryId: "clothes",
    createdAt: 123,
    ...overrides,
  },
});

describe("categoryIdsForMove", () => {
  it("includes categories used by items and categories only referenced by the log", () => {
    const items = [{ category: "clothes" }, { category: "" }, {}];
    const changes = [change("a"), change("b", { categoryId: "bathroom", fromCategoryId: "kitchen" })];
    expect(categoryIdsForMove(items, changes).sort()).toEqual(["bathroom", "clothes", "kitchen"]);
  });

  it("deduplicates and ignores empty or non-string references", () => {
    const items = [{ category: "clothes" }, { category: "clothes" }];
    const changes = [change("a", { categoryId: "", fromCategoryId: 42 })];
    expect(categoryIdsForMove(items, changes)).toEqual(["clothes"]);
  });

  it("is empty when neither items nor log reference a category", () => {
    expect(categoryIdsForMove([], [])).toEqual([]);
  });
});

describe("planMovedChanges", () => {
  const categoryIdMap = new Map([
    ["clothes", "target-clothes"],
    ["kitchen", "target-kitchen"],
  ]);

  it("keeps the document id and recorded fields, rewrites packingList and categories", () => {
    const planned = planMovedChanges([change("a", { fromCategoryId: "kitchen" })], "list", categoryIdMap);
    expect(planned).toEqual([
      {
        id: "a",
        data: {
          packingList: "list",
          userId: "user",
          userName: "Johan",
          action: "ticked",
          itemName: "Socks",
          categoryId: "target-clothes",
          fromCategoryId: "target-kitchen",
          createdAt: 123,
        },
      },
    ]);
  });

  it("rewrites packingList to the new id when the list id collided in the target space", () => {
    const planned = planMovedChanges([change("a")], "list-copy", categoryIdMap);
    expect(planned[0].data.packingList).toBe("list-copy");
  });

  it("maps a category deleted in the source space to uncategorized instead of a dangling id", () => {
    const planned = planMovedChanges(
      [change("a", { categoryId: "deleted", fromCategoryId: "also-deleted" })],
      "list",
      categoryIdMap
    );
    expect(planned[0].data.categoryId).toBe("");
    expect(planned[0].data.fromCategoryId).toBe("");
  });

  it("does not invent a fromCategoryId the entry never had", () => {
    const planned = planMovedChanges([change("a")], "list", categoryIdMap);
    expect("fromCategoryId" in planned[0].data).toBe(false);
  });

  it("plans nothing for an empty log", () => {
    expect(planMovedChanges([], "list", categoryIdMap)).toEqual([]);
  });
});

describe("resuming an interrupted move", () => {
  it("reuses the recorded destination for the same target space", () => {
    const listData = { name: "Hemsedal", pendingMove: { spaceId: "target", listId: "list-copy" } };
    expect(resumeTargetListId(listData, "target")).toBe("list-copy");
  });

  it("reports a recorded destination for a different space so the move there can be rejected", () => {
    const listData = { pendingMove: { spaceId: "other", listId: "x" } };
    expect(pendingMoveDestination(listData)).toEqual({ spaceId: "other", listId: "x" });
    expect(resumeTargetListId(listData, "target")).toBeUndefined();
  });

  it("ignores malformed recorded destinations", () => {
    expect(pendingMoveDestination({ pendingMove: { spaceId: "target" } })).toBeUndefined();
    expect(pendingMoveDestination({ name: "Hemsedal" })).toBeUndefined();
    expect(resumeTargetListId({ name: "Hemsedal" }, "target")).toBeUndefined();
  });

  it("strips the move bookkeeping from the list written to the target", () => {
    const listData = {
      name: "Hemsedal",
      pendingMove: { spaceId: "target", listId: "list-copy" },
      pendingMoveFrom: { spaceId: "source", listId: "list" },
    };
    expect(movedListData(listData)).toEqual({ name: "Hemsedal" });
  });

  it("reports an unfinished incoming move so the destination cannot move on", () => {
    expect(incomingMoveSource({ pendingMoveFrom: { spaceId: "source", listId: "list" } })).toEqual({
      spaceId: "source",
      listId: "list",
    });
    expect(incomingMoveSource({ name: "Hemsedal" })).toBeUndefined();
    expect(incomingMoveSource({ pendingMoveFrom: { spaceId: "source" } })).toBeUndefined();
  });
});

describe("move write ordering and chunking", () => {
  it("writes the target list first and deletes the source list last", () => {
    const groups = orderMoveWriteGroups({
      targetList: ["set-list"],
      images: [["set-image"]],
      items: [["set-item", "delete-item"]],
      changes: [["set-change", "delete-change"]],
      sourceList: ["delete-list"],
    });
    expect(groups.flat()).toEqual([
      "set-list",
      "set-image",
      "set-item",
      "delete-item",
      "set-change",
      "delete-change",
      "delete-list",
    ]);
  });

  it("chunks a large list with a long log into batches of at most 500 writes, pairs intact", async () => {
    const applied: string[] = [];
    const write = (label: string): BulkWrite => ({
      apply: (batch) => {
        applied.push(label);
        batch.set(doc(firestore, "writes", label), {});
      },
    });
    const pair = (kind: string, index: number) => [write(`set-${kind}-${index}`), write(`delete-${kind}-${index}`)];
    const groups = orderMoveWriteGroups({
      targetList: [write("set-list")],
      images: [],
      items: Array.from({ length: 300 }, (_, index) => pair("item", index)),
      changes: Array.from({ length: 300 }, (_, index) => pair("change", index)),
      sourceList: [write("delete-list")],
    });
    await commitBulkWrites(
      groups.map((writes) => ({ writes, completed: 1 })),
      () => undefined
    );
    const batchSizes = mocks.batches.map((batch) => batch.set.mock.calls.length);
    expect(batchSizes.length).toBeGreaterThan(1);
    expect(Math.max(...batchSizes)).toBeLessThanOrEqual(500);
    expect(batchSizes.reduce((sum, size) => sum + size, 0)).toBe(1 + 600 + 600 + 1);
    // Order is preserved across batches: target list first, source list
    // deleted last, and every source delete follows its target set.
    expect(applied[0]).toBe("set-list");
    expect(applied[applied.length - 1]).toBe("delete-list");
    for (const kind of ["item", "change"]) {
      for (let index = 0; index < 300; index++) {
        expect(applied.indexOf(`delete-${kind}-${index}`)).toBe(applied.indexOf(`set-${kind}-${index}`) + 1);
      }
    }
    // Each pair shares one atomic batch: no batch may contain a set whose
    // matching source delete landed in another batch.
    for (const batch of mocks.batches) {
      const labels = batch.set.mock.calls.map(([ref]) => String(ref).replace("writes/", ""));
      for (const label of labels) {
        if (label.startsWith("set-item-") || label.startsWith("set-change-")) {
          expect(labels).toContain(label.replace("set-", "delete-"));
        }
      }
    }
  });
});
