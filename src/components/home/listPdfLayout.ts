import type { Column, Content, ContentTable, CustomTableLayout, TableCell } from "pdfmake/interfaces";
import { parseItemUrl } from "~/services/itemUrl.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { CHECKBOX_SIZE, homeColors, homeRadius, homeSpacing } from "./theme.ts";

const px = (size: number) => size * 0.75;
const THUMBNAIL_SIZE = px(homeSpacing.lg);
const BOX_SIZE = px(CHECKBOX_SIZE);
const ROW_GAP = px(homeSpacing.sm);
const ROW_PADDING = px(homeSpacing.xs);
const BORDER_WIDTH = 0.75;
const CATEGORY_BODY_TINT = 0.35;
const checklistBox = (): Column => ({
  margin: [0, 2, 0, 0],
  width: BOX_SIZE,
  canvas: [
    {
      type: "rect",
      x: 0,
      y: 0,
      w: BOX_SIZE,
      h: BOX_SIZE,
      r: px(homeRadius / 3),
      lineWidth: BORDER_WIDTH,
      lineColor: homeColors.border,
      color: homeColors.surface,
    },
  ],
});

const thumbnail = (image: string, size: number): Content => ({ image, width: size, height: size });

export const pdfTitle = (name: string, image?: string): Content => ({
  columnGap: ROW_GAP,
  margin: [0, 0, 0, px(homeSpacing.md)],
  columns: [...(image ? [thumbnail(image, px(homeSpacing.lg * 2))] : []), { text: name, fontSize: 20, bold: true }],
});

function sectionHeader(title: string, color: string, image?: string): TableCell {
  return {
    fillColor: color,
    columnGap: ROW_GAP,
    border: [true, true, true, false],
    columns: [
      checklistBox(),
      ...(image ? [thumbnail(image, THUMBNAIL_SIZE)] : []),
      {
        text: title,
        fontSize: 14,
        bold: true,
      },
    ],
  };
}

function sectionItem(item: PackItem, color: string, last: boolean, image?: string): TableCell {
  const link = parseItemUrl(item.url);
  return {
    fillColor: color,
    fillOpacity: CATEGORY_BODY_TINT,
    border: [true, false, true, last],
    columnGap: ROW_GAP,
    columns: [
      checklistBox(),
      ...(image ? [thumbnail(image, THUMBNAIL_SIZE)] : []),
      { text: item.name, fontSize: 12, ...(link && { link, decoration: "underline" }) },
    ],
  };
}

const categoryLayout: CustomTableLayout = {
  hLineWidth: () => BORDER_WIDTH,
  vLineWidth: () => BORDER_WIDTH,
  hLineColor: () => homeColors.border,
  vLineColor: () => homeColors.border,
  paddingLeft: () => ROW_GAP,
  paddingRight: () => ROW_GAP,
  paddingTop: () => ROW_PADDING,
  paddingBottom: () => ROW_PADDING,
};

export function pdfCategory(
  title: string,
  items: PackItem[],
  color: string,
  image?: string,
  itemImages?: ReadonlyMap<string, string>
): ContentTable {
  const body = [
    [sectionHeader(title, color, image)],
    ...items.map((item, index) => [sectionItem(item, color, index === items.length - 1, itemImages?.get(item.id))]),
  ];
  return {
    margin: [0, 0, 0, ROW_GAP],
    layout: categoryLayout,
    table: { widths: ["*"], headerRows: 1, keepWithHeaderRows: 1, body },
  };
}
