import { describe, expect, it } from "vitest";
import type { PackItem } from "~/types/PackItem.ts";
import { createListPdfFile } from "./createListPdfFile.ts";
import { buildItemCategoryColors } from "./listColors.ts";
import { buildListPdf } from "./listPdfDocument.ts";

const category = { id: "gear", name: "Utrustning", rank: 1 };
const list = { id: "hike", name: "Vandring / Åre", rank: 0, notes: "Private notes" };
const thumbnail =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=";
const item = (name: string, rank: number, url?: string): PackItem => ({
  id: name,
  name,
  rank,
  url,
  checked: true,
  category: category.id,
  packingList: list.id,
  members: [{ id: "private-assignee", checked: true }],
});

describe("packing list PDF", () => {
  it("includes ordered rows with empty boxes, and links only to safe web URLs", () => {
    const doc = buildListPdf(
      list,
      [item("Boots", 1, "javascript:void(0)"), item("Water", 2, "https://example.org/water")],
      [category],
      { items: new Map([["Water", thumbnail]]) }
    );
    expect(doc.content).toEqual([
      expect.objectContaining({ columns: [expect.objectContaining({ text: list.name })] }),
      expect.objectContaining({
        table: expect.objectContaining({
          headerRows: 1,
          body: [
            [expect.objectContaining({ fillColor: buildItemCategoryColors([category])[category.id] })],
            [
              expect.objectContaining({
                columns: [
                  expect.objectContaining({ canvas: [expect.objectContaining({ type: "rect" })] }),
                  expect.objectContaining({ image: thumbnail }),
                  expect.objectContaining({ text: "Water", link: "https://example.org/water" }),
                ],
              }),
            ],
            [expect.objectContaining({ columns: [expect.any(Object), { text: "Boots", fontSize: 12 }] })],
          ],
        }),
      }),
    ]);
  });

  it("generates a PDF file with a clickable item link and no private metadata", async () => {
    const file = await createListPdfFile(list, [item("Vattenflaska", 1, "https://example.org/water")], [category], {
      list: new Map([[list.id, thumbnail]]),
    });
    const pdf = await file.text();
    expect(file.name).toBe("Vandring - Åre.pdf");
    expect(file.type).toBe("application/pdf");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/URI (https://example.org/water)");
    expect(pdf).toContain("/Subtype /Image");
    expect(pdf).not.toContain("Private notes");
    expect(pdf).not.toContain("private-assignee");
  });

  it("keeps long checklists paginated and preserves links on later pages", async () => {
    const items = Array.from({ length: 90 }, (_, index) => item(`Item ${index}`, 90 - index));
    items.push(item("Last item", 0, "https://example.org/last"));
    const pdf = await (await createListPdfFile(list, items, [category])).text();
    expect(pdf.match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
    expect(pdf).toContain("/URI (https://example.org/last)");
  });
});
