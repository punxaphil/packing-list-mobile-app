import { describe, expect, it } from "vitest";
import type { PackItem } from "~/types/PackItem.ts";
import { categoryCopySource, planItemCopy, resetMemberChecks } from "./copyItems.ts";

const item = (name: string, category = "clothes", overrides: Partial<PackItem> = {}): PackItem => ({
  id: `${category}-${name}`,
  name,
  checked: false,
  members: [],
  category,
  packingList: "source",
  rank: 1,
  ...overrides,
});

describe("planItemCopy", () => {
  it("copies everything when the target list is empty", () => {
    const source = [item("Shirt"), item("Pants")];
    const plan = planItemCopy(source, []);
    expect(plan.toCopy).toEqual(source);
    expect(plan.skipped).toBe(0);
  });

  it("skips items that already exist in the same category, trimmed and case-insensitive", () => {
    const source = [item("Shirt"), item(" pants "), item("Socks")];
    const existing = [item("shirt"), item("Pants")];
    const plan = planItemCopy(source, existing);
    expect(plan.toCopy.map((entry) => entry.name)).toEqual(["Socks"]);
    expect(plan.skipped).toBe(2);
  });

  it("does not treat the same name in another category as a duplicate", () => {
    const plan = planItemCopy([item("Soap", "bathroom")], [item("Soap", "kitchen")]);
    expect(plan.toCopy).toHaveLength(1);
    expect(plan.skipped).toBe(0);
  });

  it("copies a duplicated source item only once", () => {
    const plan = planItemCopy([item("Shirt"), item("SHIRT")], []);
    expect(plan.toCopy).toHaveLength(1);
    expect(plan.skipped).toBe(1);
  });

  it("reports every item skipped when all already exist", () => {
    const source = [item("Shirt"), item("Pants")];
    const plan = planItemCopy(source, [item("Shirt"), item("Pants"), item("Hat")]);
    expect(plan.toCopy).toEqual([]);
    expect(plan.skipped).toBe(2);
  });

  it("handles an empty source category", () => {
    expect(planItemCopy([], [item("Shirt")])).toEqual({ toCopy: [], skipped: 0 });
  });
});

describe("resetMemberChecks", () => {
  it("keeps the assignments but clears every packed flag", () => {
    const members = [
      { id: "johan", checked: true },
      { id: "frida", checked: false },
    ];
    expect(resetMemberChecks(members)).toEqual([
      { id: "johan", checked: false },
      { id: "frida", checked: false },
    ]);
    expect(members[0].checked).toBe(true);
  });

  it("normalizes legacy assignment shapes from raw Firestore items", () => {
    const legacy = ["member-1", { memberId: "member-2", checked: true }, { checked: true }] as never[];
    expect(resetMemberChecks(legacy)).toEqual([
      { id: "member-1", checked: false },
      { id: "member-2", checked: false },
    ]);
  });
});

describe("categoryCopySource", () => {
  it("takes every item of the category from the unfiltered set", () => {
    const allItems = [item("Shirt"), item("Pants"), item("Soap", "bathroom"), item("Loose", "")];
    expect(categoryCopySource(allItems, "clothes").map((entry) => entry.name)).toEqual(["Shirt", "Pants"]);
  });

  it("supports the uncategorized section", () => {
    const allItems = [item("Shirt"), item("Loose", "")];
    expect(categoryCopySource(allItems, "").map((entry) => entry.name)).toEqual(["Loose"]);
  });
});
