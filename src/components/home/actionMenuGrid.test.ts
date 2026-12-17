import { describe, expect, it } from "vitest";
import { actionGridColumns, gridLabel, isActionGrid } from "./actionMenuGrid.ts";

describe("isActionGrid", () => {
  it("is a grid when every action has an icon", () => {
    expect(isActionGrid([{ icon: "pencil-outline" }, { icon: "trash-can-outline", style: "destructive" }])).toBe(true);
  });

  it("ignores the cancel item, which gets the close icon", () => {
    expect(isActionGrid([{ icon: "pencil-outline" }, { style: "cancel" }])).toBe(true);
  });

  it("keeps the text list for confirmations and pickers without icons", () => {
    expect(isActionGrid([{ style: "destructive" }, { style: "cancel" }])).toBe(false);
    expect(isActionGrid([{ icon: "pencil-outline" }, {}])).toBe(false);
    expect(isActionGrid([])).toBe(false);
  });

  it("keeps the text list for space rows", () => {
    expect(isActionGrid([{ icon: "pencil-outline", space: { id: "1" } }])).toBe(false);
  });
});

describe("actionGridColumns", () => {
  it("lays out the item menu (7 actions) as 4+3 and the list menu (10) as 4+4+2", () => {
    expect(actionGridColumns(7)).toBe(4);
    expect(actionGridColumns(10)).toBe(4);
  });

  it("never exceeds 4 columns and keeps small menus unstretched", () => {
    expect(actionGridColumns(1)).toBe(1);
    expect(actionGridColumns(2)).toBe(2);
    expect(actionGridColumns(3)).toBe(3);
    expect(actionGridColumns(4)).toBe(4);
    expect(actionGridColumns(5)).toBe(3);
    expect(actionGridColumns(6)).toBe(3);
    expect(actionGridColumns(8)).toBe(4);
    expect(actionGridColumns(9)).toBe(3);
    expect(actionGridColumns(11)).toBe(4);
  });
});

describe("gridLabel", () => {
  it("prefers the short label under the icon", () => {
    expect(gridLabel({ text: "Tilldela medlemmar", shortLabel: "Medlemmar" })).toBe("Medlemmar");
  });

  it("falls back to the full text when no short label is set", () => {
    expect(gridLabel({ text: "Byt namn" })).toBe("Byt namn");
  });
});
