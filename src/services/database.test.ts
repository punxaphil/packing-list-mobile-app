import { describe, expect, it, vi } from "vitest";
import { guardReadonlyWriteDb, READONLY_WRITE_ERROR } from "./database.ts";

vi.mock("./firebase.ts", () => ({ firestore: {}, getUserId: () => "user" }));

describe("guardReadonlyWriteDb", () => {
  const db = {
    getPackItemsForList: vi.fn(async () => ["item"]),
    getCategories: vi.fn(async () => []),
    addPackItem: vi.fn(async () => ({ id: "new" })),
    copyItemsToList: vi.fn(async () => ({ copied: 1, skipped: 0 })),
    updatePackItemUrl: vi.fn(async () => undefined),
    initBatch: vi.fn(() => ({})),
    addPackItemBatch: vi.fn(() => "id"),
  };

  it("lets reads through untouched", async () => {
    const guarded = guardReadonlyWriteDb(db);
    await expect(guarded.getPackItemsForList()).resolves.toEqual(["item"]);
    await expect(guarded.getCategories()).resolves.toEqual([]);
  });

  it("refuses async writes with a rejected promise and never calls through", async () => {
    const guarded = guardReadonlyWriteDb(db);
    await expect(guarded.addPackItem()).rejects.toThrow(READONLY_WRITE_ERROR);
    await expect(guarded.copyItemsToList()).rejects.toThrow(READONLY_WRITE_ERROR);
    await expect(guarded.updatePackItemUrl()).rejects.toThrow(READONLY_WRITE_ERROR);
    expect(db.addPackItem).not.toHaveBeenCalled();
    expect(db.copyItemsToList).not.toHaveBeenCalled();
    expect(db.updatePackItemUrl).not.toHaveBeenCalled();
  });

  it("refuses synchronous batch writes by throwing", () => {
    const guarded = guardReadonlyWriteDb(db);
    expect(() => guarded.initBatch()).toThrow(READONLY_WRITE_ERROR);
    expect(() => guarded.addPackItemBatch()).toThrow(READONLY_WRITE_ERROR);
    expect(db.initBatch).not.toHaveBeenCalled();
  });
});
