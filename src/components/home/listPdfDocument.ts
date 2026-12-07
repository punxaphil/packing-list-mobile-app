import i18next from "i18next";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { sortEntities, UNCATEGORIZED } from "~/services/utils.ts";
import type { NamedEntity } from "~/types/NamedEntity.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { buildSections } from "./itemsSectionHelpers.ts";
import { buildItemCategoryColors } from "./listColors.ts";
import { PAGE_MARGIN, PDF_PAGE_SIZE } from "./listPdfCard.ts";
import { pdfTitle } from "./listPdfContent.ts";
import type { ListPdfImages } from "./listPdfImages.ts";
import { pdfCategory } from "./listPdfLayout.ts";
import { homeColors } from "./theme.ts";

function sectionsForPdf(items: PackItem[], categories: NamedEntity[]) {
  const categoryIds = new Set(categories.map(({ id }) => id));
  const ordered = items.map((item) =>
    categoryIds.has(item.category) ? item : { ...item, category: UNCATEGORIZED.id }
  );
  sortEntities(ordered);
  return buildSections(ordered, categories, false).filter((section) => section.items.length > 0);
}

export function buildListPdf(
  list: NamedEntity,
  items: PackItem[],
  categories: NamedEntity[],
  images: ListPdfImages = {}
): TDocumentDefinitions {
  const sections = sectionsForPdf(items, categories);
  const colors = buildItemCategoryColors(sections.map(({ category }) => category));
  return {
    info: { title: list.name },
    defaultStyle: { color: homeColors.text },
    pageSize: PDF_PAGE_SIZE,
    pageMargins: PAGE_MARGIN,
    content: [
      pdfTitle(list.name, images.list?.get(list.id), images.avatar),
      ...sections.map(({ category, items }) =>
        pdfCategory(category.name, items, colors[category.id], images.categories?.get(category.id), images.items)
      ),
      ...(items.length ? [] : [{ text: i18next.t("listShare.empty") }]),
    ],
  };
}
