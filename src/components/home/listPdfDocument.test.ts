import { describe, expect, it } from "vitest";
import type { PackItem } from "~/types/PackItem.ts";
import { createListPdfFile } from "./createListPdfFile.ts";
import { buildListPdf } from "./listPdfDocument.ts";

const category = { id: "gear", name: "Utrustning", rank: 1 };
const list = { id: "hike", name: "Vandring / Åre", rank: 0, notes: "Private notes" };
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
      list.name,
      [item("Boots", 1, "javascript:void(0)"), item("Water", 2, "https://example.org/water")],
      [category]
    );
    expect(doc.content).toEqual([
      expect.objectContaining({ text: list.name }),
      expect.objectContaining({ text: category.name }),
      expect.objectContaining({
        columns: [
          expect.objectContaining({ canvas: [expect.objectContaining({ type: "rect" })] }),
          { text: "Water", link: "https://example.org/water", decoration: "underline" },
        ],
      }),
      expect.objectContaining({
        columns: [expect.objectContaining({ canvas: expect.any(Array) }), { text: "Boots" }],
      }),
    ]);
  });

  it("generates a PDF file with a clickable item link and no private metadata", async () => {
    const file = await createListPdfFile(list, [item("Vattenflaska", 1, "https://example.org/water")], [category]);
    const pdf = await file.text();
    expect(file.name).toBe("Vandring - Åre.pdf");
    expect(file.type).toBe("application/pdf");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/URI (https://example.org/water)");
    expect(pdf).not.toContain("Private notes");
    expect(pdf).not.toContain("private-assignee");
  });
});
