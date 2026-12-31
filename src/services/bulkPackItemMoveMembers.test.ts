import { describe, expect, it, vi } from "vitest";
import { createBulkPackItemOperations } from "./bulkPackItems.ts";
import { actor, item, mocks, readItems } from "./bulkPackItemsTestSetup.ts";

vi.mock("./firebase.ts", () => ({ firestore: {} }));
vi.mock("firebase/firestore", async () => (await import("./bulkPackItemsTestSetup.ts")).firestoreMock);

describe("batched assignment move between members", () => {
  it("moves assignments on fresh documents and logs assigned/unassigned per item", async () => {
    readItems([
      { ...item, id: "plain", members: [{ id: "member", checked: true }] },
      {
        ...item,
        id: "both",
        members: [
          { id: "member", checked: false },
          { id: "target", checked: true },
        ],
      },
      { ...item, id: "untouched", members: [{ id: "target", checked: false }] },
    ]);
    const report = vi.fn();
    await createBulkPackItemOperations("space", actor).movePackItemMembers(
      [
        { ...item, id: "plain" },
        { ...item, id: "both" },
        { ...item, id: "untouched" },
      ],
      "member",
      "target",
      report
    );
    expect(mocks.batches).toHaveLength(1);
    expect(mocks.batches[0].update.mock.calls).toEqual([
      ["spaces/space/packItems/plain", { members: [{ id: "target", checked: true }], checked: true }],
      ["spaces/space/packItems/both", { members: [{ id: "target", checked: true }], checked: true }],
    ]);
    expect(mocks.batches[0].set.mock.calls.map((call) => call[1].action)).toEqual(["assigned", "unassigned"]);
    expect(report).toHaveBeenLastCalledWith(3);
  });

  it("does not write when the list has been deleted", async () => {
    readItems([item]);
    mocks.getDoc.mockResolvedValue({ exists: () => false });
    await expect(
      createBulkPackItemOperations("space", actor).movePackItemMembers([item], "member", "target", vi.fn())
    ).rejects.toThrow("missing packing list");
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });

  it("aborts without writing when the destination member was deleted", async () => {
    readItems([item]);
    mocks.getDoc.mockImplementation(async (path: string) => ({
      exists: () => !path.endsWith("/members/target"),
    }));
    await expect(
      createBulkPackItemOperations("space", actor).movePackItemMembers([item], "member", "target", vi.fn())
    ).rejects.toThrow("Destination member no longer exists");
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });

  it("supports an absent change actor without emitting log writes", async () => {
    readItems([item]);
    await createBulkPackItemOperations("space").movePackItemMembers([item], "member", "target", vi.fn());
    expect(mocks.batches[0].update).toHaveBeenCalledTimes(1);
    expect(mocks.batches[0].set).not.toHaveBeenCalled();
  });

  it("handles an empty selection", async () => {
    readItems([]);
    const report = vi.fn();
    await createBulkPackItemOperations("space", actor).movePackItemMembers([], "member", "target", report);
    expect(mocks.writeBatch).not.toHaveBeenCalled();
  });
});
