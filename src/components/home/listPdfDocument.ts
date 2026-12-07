import i18next from "i18next";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { parseItemUrl } from "~/services/itemUrl.ts";
import { sortEntities, UNCATEGORIZED } from "~/services/utils.ts";
import type { NamedEntity } from "~/types/NamedEntity.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { buildSections } from "./itemsSectionHelpers.ts";

const CHECKBOX_SIZE = 9;

function checklistRow({ name, url }: PackItem): Content {
  const link = parseItemUrl(url);
  return {
    columnGap: 6,
    margin: [0, 0, 0, 4],
    columns: [
      { width: CHECKBOX_SIZE, canvas: [{ type: "rect", x: 0, y: 2, w: CHECKBOX_SIZE, h: CHECKBOX_SIZE }] },
      { text: name, ...(link && { link, decoration: "underline" }) },
    ],
  };
}

function sectionsForPdf(items: PackItem[], categories: NamedEntity[]) {
  const categoryIds = new Set(categories.map(({ id }) => id));
  const ordered = items.map((item) =>
    categoryIds.has(item.category) ? item : { ...item, category: UNCATEGORIZED.id }
  );
  sortEntities(ordered);
  return buildSections(ordered, categories, false).filter((section) => section.items.length > 0);
}

export function buildListPdf(name: string, items: PackItem[], categories: NamedEntity[]): TDocumentDefinitions {
  return {
    info: { title: name },
    pageSize: "A4",
    content: [
      { text: name, fontSize: 22, bold: true, margin: [0, 0, 0, 12] },
      ...sectionsForPdf(items, categories).flatMap(({ category, items }) => [
        { text: category.name, fontSize: 14, bold: true, margin: [0, 8, 0, 5] } satisfies Content,
        ...items.map(checklistRow),
      ]),
      ...(items.length ? [] : [{ text: i18next.t("listShare.empty") }]),
    ],
  };
}
