import type { ContentTable, TableCell } from "pdfmake/interfaces";
import { parseItemUrl } from "~/services/itemUrl.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { BODY_TINT, CARD_GUTTER, cardEdge, edgeToEdge, px } from "./listPdfCard.ts";
import { CARD_GAP, itemLabel, rowLabel } from "./listPdfContent.ts";
import { homeSpacing } from "./theme.ts";

const ROW_INSET = px(homeSpacing.lg / 2);
const HEADING_PADDING = px(homeSpacing.sm);
const ITEM_PADDING = px(homeSpacing.sm / 2 + homeSpacing.xs / 2);

function categoryHeading(title: string, color: string, image?: string): ContentTable {
  const label = rowLabel({ text: title, bold: true, fontSize: px(18), margin: [0, 1, 0, 0] }, image);
  return {
    layout: edgeToEdge,
    table: {
      widths: ["*"],
      body: [
        [
          {
            stack: [label],
            fillColor: color,
            margin: [ROW_INSET, 0, ROW_INSET, HEADING_PADDING],
          },
        ],
      ],
    },
  };
}

function itemRow(item: PackItem, color: string, image?: string): ContentTable {
  const link = parseItemUrl(item.url) ?? undefined;
  const gutter = (): TableCell => ({ text: "", fillColor: color });
  const body: TableCell[][] = [
    [
      gutter(),
      {
        stack: [itemLabel(item.name, image, link)],
        fillColor: color,
        fillOpacity: BODY_TINT,
        margin: [ROW_INSET, ITEM_PADDING, ROW_INSET, ITEM_PADDING],
      },
      gutter(),
    ],
  ];
  return { layout: edgeToEdge, table: { widths: [CARD_GUTTER, "*", CARD_GUTTER], body } };
}

function cardRows(
  title: string,
  items: PackItem[],
  color: string,
  image?: string,
  itemImages?: ReadonlyMap<string, string>
): TableCell[][] {
  return [
    [{ stack: [cardEdge(color, "top"), categoryHeading(title, color, image), cardEdge(color, "top", true)] }],
    ...items.map((item, index) => [
      {
        stack: [
          itemRow(item, color, itemImages?.get(item.id)),
          ...(index === items.length - 1 ? [cardEdge(color, "bottom", true), cardEdge(color, "bottom")] : []),
        ],
      },
    ]),
  ];
}

export function pdfCategory(
  title: string,
  items: PackItem[],
  color: string,
  image?: string,
  itemImages?: ReadonlyMap<string, string>
): ContentTable {
  return {
    layout: edgeToEdge,
    margin: [0, 0, 0, CARD_GAP],
    table: {
      widths: ["*"],
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body: cardRows(title, items, color, image, itemImages),
    },
  };
}
