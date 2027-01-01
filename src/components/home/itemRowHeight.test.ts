import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// In multi-column view, items sharing a flex line must render as cards of
// equal height: a memberless item next to one with member chips stretches
// to the neighbour's height. Name and chips stay top-aligned so names line
// up, while the drag handle, checkbox and menu are centred on the card's
// full height. Single column must stay untouched, so every rule is scoped
// to the multi-column class that CategoryItemRow only adds when
// columnCount > 1.
const css = readFileSync(path.resolve(process.cwd(), "src/components/home/itemRowDetails.css"), "utf8");
const row = readFileSync(path.resolve(process.cwd(), "src/components/home/CategoryItemRow.tsx"), "utf8");

const ruleBody = (selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`${selector} not found in itemRowDetails.css`);
  return match[1];
};

it("only marks rows as multi-column above one column", () => {
  expect(row).toContain('props.columnCount > 1 ? " item-row-multi-column" : ""');
});

it("stretches the card to the shared flex line height", () => {
  expect(ruleBody(".item-row-multi-column")).toMatch(/display:\s*flex/);
  const main = ruleBody(".item-row-multi-column .item-row-main");
  expect(main).toMatch(/flex:\s*1/);
  expect(main).toMatch(/align-items:\s*flex-start/);
});

it("centres drag handle, checkbox and menu on the card height", () => {
  const controls = ruleBody(
    ".item-row-multi-column .item-row-main > .item-row-drag,\n.item-row-multi-column .item-row-disabled-handle,\n.item-row-multi-column .item-row-check-target,\n.item-row-multi-column .item-row-menu"
  );
  expect(controls).toMatch(/align-self:\s*center/);
  expect(controls).not.toMatch(/margin-top/);
  // Name/chips stay top-aligned so names line up between neighbours.
  expect(ruleBody(".item-row-multi-column .item-row-body")).toMatch(/align-items:\s*flex-start/);
});

it("keeps the base card rule free of stretching for single column", () => {
  const main = ruleBody(".item-row-main");
  expect(main).toMatch(/align-items:\s*center/);
  expect(main).not.toMatch(/height:\s*100%/);
});
