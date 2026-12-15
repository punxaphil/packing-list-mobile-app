import { describe, expect, it } from "vitest";
import { loadFilterSelection } from "./useFilterDialog.ts";

const storageWith = (values: Record<string, string>) => ({
  getItem: (key: string) => values[key] ?? null,
});

describe("loadFilterSelection", () => {
  it("reads the stored filter for a list synchronously", () => {
    const storage = storageWith({
      "filteredCategories:list-1": JSON.stringify(["cat-1", "cat-2"]),
      "filteredMembers:list-1": JSON.stringify(["member-1"]),
      "filteredStatus:list-1": "unpacked",
    });
    expect(loadFilterSelection("list-1", storage)).toEqual({
      selectedCategories: ["cat-1", "cat-2"],
      selectedMembers: ["member-1"],
      statusFilter: "unpacked",
    });
  });

  it("defaults to no filter without a list or stored values", () => {
    const empty = { selectedCategories: [], selectedMembers: [], statusFilter: "all" };
    expect(loadFilterSelection(undefined, storageWith({}))).toEqual(empty);
    expect(loadFilterSelection("list-1", storageWith({}))).toEqual(empty);
  });

  it("ignores malformed stored values", () => {
    const storage = storageWith({
      "filteredCategories:list-1": "not json",
      "filteredMembers:list-1": JSON.stringify([42, "member-1"]),
      "filteredStatus:list-1": "bogus",
    });
    expect(loadFilterSelection("list-1", storage)).toEqual({
      selectedCategories: [],
      selectedMembers: ["member-1"],
      statusFilter: "all",
    });
  });
});
