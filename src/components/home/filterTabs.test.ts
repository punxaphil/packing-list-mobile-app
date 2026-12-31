import { describe, expect, it } from "vitest";
import { defaultFilterTab, filterTabLabel } from "./filterTabs.ts";

describe("defaultFilterTab", () => {
  it("opens on categories when nothing is selected", () => {
    expect(defaultFilterTab([], [])).toBe("categories");
  });

  it("opens on categories when only categories are selected", () => {
    expect(defaultFilterTab(["c1"], [])).toBe("categories");
  });

  it("opens on members when only members are selected", () => {
    expect(defaultFilterTab([], ["m1"])).toBe("members");
  });

  it("opens on categories when both are selected", () => {
    expect(defaultFilterTab(["c1"], ["m1"])).toBe("categories");
  });
});

describe("filterTabLabel", () => {
  it("shows just the name when nothing is selected", () => {
    expect(filterTabLabel("Kategorier", 0)).toBe("Kategorier");
  });

  it("shows the selected count in parentheses", () => {
    expect(filterTabLabel("Medlemmar", 2)).toBe("Medlemmar (2)");
  });
});
