import { afterEach, describe, expect, it, vi } from "vitest";
import { busyOperation } from "~/services/busyOperation.ts";
import type { WriteDb } from "~/services/database.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { showActionSheet } from "./showActionSheet.ts";
import { useBulkEdit } from "./useBulkEdit.ts";

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock("react", () => ({ useState: () => [false, vi.fn()] }));
vi.mock("./Toast.tsx", () => ({ useToast: () => ({ show: showToast }) }));
vi.mock("./showActionSheet.ts", () => ({ showActionSheet: vi.fn() }));

const item: PackItem = {
  id: "item",
  name: "Socks",
  checked: false,
  members: [{ id: "member", checked: true }],
  category: "category",
  packingList: "list",
  rank: 1,
};
const LARGE_LIST_ITEM_COUNT = 250;
const confirmAction = (index: number) => {
  vi.mocked(showActionSheet).mock.lastCall?.[1][index].onPress?.();
  vi.mocked(showActionSheet).mock.lastCall?.[1][0].onPress?.();
};

afterEach(() => vi.clearAllMocks());

describe("bulk edit input blocking", () => {
  it("blocks the whole member-removal workflow until the last write finishes", async () => {
    let finish = () => {};
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const removePackItemMembers = vi.fn(async (_items, report) => {
      await Promise.resolve();
      report(1);
      await pending;
      report(3);
    });
    const db = { removePackItemMembers } as unknown as WriteDb;
    const secondItem = { ...item, id: "second", members: [...item.members, { id: "another", checked: false }] };
    useBulkEdit([item, secondItem], db).open();
    expect(busyOperation.getSnapshot().busy).toBe(false);
    confirmAction(1);
    expect(busyOperation.getSnapshot().busy).toBe(true);
    expect(busyOperation.getSnapshot().details).toEqual({ message: "removingMembers", total: 3, completed: 0 });
    expect(removePackItemMembers).toHaveBeenCalledExactlyOnceWith([item, secondItem], expect.any(Function));
    await vi.waitFor(() => expect(busyOperation.getSnapshot().details?.completed).toBe(1));
    expect(busyOperation.getSnapshot().busy).toBe(true);
    expect(busyOperation.getSnapshot().details?.completed).toBe(1);
    finish();
    await vi.waitFor(() => expect(busyOperation.getSnapshot().busy).toBe(false));
  });

  it("releases input and retains error feedback when a bulk write fails", async () => {
    const removePackItemMembers = vi.fn().mockRejectedValue(new Error("offline"));
    useBulkEdit([item], { removePackItemMembers } as unknown as WriteDb).open();
    confirmAction(1);
    await vi.waitFor(() => expect(showToast).toHaveBeenCalledOnce());
    expect(busyOperation.getSnapshot()).toEqual({ busy: false, showLoader: false });
  });

  it("moves assignments between members through from/to/confirm steps", async () => {
    const movePackItemMembers = vi.fn(async (_items, _from, _to, report) => report(1));
    const members = [
      { id: "member", name: "Member", rank: 2 },
      { id: "target", name: "Target", rank: 1 },
      { id: "idle", name: "Idle", rank: 0 },
    ];
    useBulkEdit([item], { movePackItemMembers } as unknown as WriteDb, members).open();
    const tiles = vi.mocked(showActionSheet).mock.lastCall?.[1] ?? [];
    expect(tiles).toHaveLength(4);
    expect(tiles[2].disabled).toBe(false);
    tiles[2].onPress?.();
    const fromOptions = vi.mocked(showActionSheet).mock.lastCall?.[1] ?? [];
    // Only members with assignments are offered as source, plus cancel.
    expect(fromOptions).toHaveLength(2);
    fromOptions[0].onPress?.();
    const toOptions = vi.mocked(showActionSheet).mock.lastCall?.[1] ?? [];
    // Every other member is a target, including one without assignments.
    expect(toOptions.map((option) => option.text)).toEqual(["Target", "Idle", expect.any(String)]);
    toOptions[1].onPress?.();
    const confirmOptions = vi.mocked(showActionSheet).mock.lastCall?.[1] ?? [];
    expect(confirmOptions[0].style).toBe("default");
    confirmOptions[0].onPress?.();
    await vi.waitFor(() => expect(movePackItemMembers).toHaveBeenCalledOnce());
    expect(movePackItemMembers).toHaveBeenCalledWith([item], "member", "idle", expect.any(Function));
  });

  it("disables the move tile without assignments or with a single member", () => {
    const members = [{ id: "member", name: "Member", rank: 1 }];
    useBulkEdit([item], {} as WriteDb, members).open();
    expect(vi.mocked(showActionSheet).mock.lastCall?.[1][2].disabled).toBe(true);
    useBulkEdit([{ ...item, members: [] }], {} as WriteDb, [...members, { id: "x", name: "X", rank: 0 }]).open();
    expect(vi.mocked(showActionSheet).mock.lastCall?.[1][2].disabled).toBe(true);
  });

  it("blocks removal of 250 ticked items until the final deletion finishes", async () => {
    let finish = () => {};
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const items = Array.from({ length: LARGE_LIST_ITEM_COUNT }, (_, index) => ({ ...item, id: String(index) }));
    const deletePackItems = vi.fn(async (_items, report) => {
      await pending;
      report(LARGE_LIST_ITEM_COUNT);
    });
    useBulkEdit(items, { deletePackItems } as unknown as WriteDb).open();
    confirmAction(0);
    expect(busyOperation.getSnapshot().busy).toBe(true);
    expect(busyOperation.getSnapshot().showLoader).toBe(false);
    expect(busyOperation.getSnapshot().details?.total).toBe(LARGE_LIST_ITEM_COUNT);
    expect(deletePackItems).toHaveBeenCalledExactlyOnceWith(items, expect.any(Function));
    expect(busyOperation.getSnapshot().busy).toBe(true);
    expect(busyOperation.getSnapshot().details?.completed).toBe(0);
    await vi.waitFor(() => expect(busyOperation.getSnapshot().showLoader).toBe(true));
    finish();
    await vi.waitFor(() => expect(busyOperation.getSnapshot().busy).toBe(false));
  });
});
