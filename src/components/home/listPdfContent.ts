import type { Column, Content } from "pdfmake/interfaces";
import { px } from "./listPdfCard.ts";
import { CHECKBOX_SIZE, homeColors, homeRadius, homeSpacing } from "./theme.ts";

const THUMBNAIL_SIZE = px(homeSpacing.lg);
const LIST_IMAGE_SIZE = THUMBNAIL_SIZE * 2;
const BOX_SIZE = px(CHECKBOX_SIZE);
const BOX_INSET = (THUMBNAIL_SIZE - BOX_SIZE) / 2;
const ROW_GAP = px(homeSpacing.sm);
export const CARD_GAP = px(homeSpacing.xs);
const ITEM_LABEL_INSET = CARD_GAP / 2;
const TITLE_TOP_INSET = px(homeSpacing.md + homeSpacing.xs);
const LINK_SIZE = px(homeSpacing.md);

const checklistBox = (): Column => ({
  width: BOX_SIZE,
  margin: [0, BOX_INSET, 0, BOX_INSET],
  canvas: [
    {
      type: "rect",
      x: 0,
      y: 0,
      w: BOX_SIZE,
      h: BOX_SIZE,
      r: px(homeRadius / 3),
      lineWidth: px(1),
      lineColor: homeColors.border,
      color: homeColors.surface,
    },
  ],
});

const thumbnail = (image: string, size: number): Column => ({ image, width: size, height: size });
const spacer = (width: number): Column => ({ text: "", width });

export const pdfTitle = (name: string, image?: string, avatar?: string): Content => ({
  columnGap: ROW_GAP,
  margin: [0, 0, 0, ROW_GAP * 2],
  columns: [
    image ? thumbnail(image, LIST_IMAGE_SIZE) : spacer(LIST_IMAGE_SIZE),
    { text: name, alignment: "center", bold: true, fontSize: px(20), margin: [0, TITLE_TOP_INSET, 0, 0] },
    avatar ? thumbnail(avatar, LIST_IMAGE_SIZE) : spacer(LIST_IMAGE_SIZE),
  ],
});

const linkIcon = (link: string): Column => ({
  width: LINK_SIZE,
  margin: [0, ITEM_LABEL_INSET, 0, 0],
  svg: `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M10 8l3-3a4.2 4.2 0 0 1 6 6l-3 3m-2 2-3 3a4.2 4.2 0 0 1-6-6l3-3m1 5 6-6" fill="none" stroke="${homeColors.muted}" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  link,
});

export const rowLabel = (text: Column, image?: string, link?: string): Content => ({
  columnGap: ROW_GAP,
  columns: [
    checklistBox(),
    ...(image ? [thumbnail(image, THUMBNAIL_SIZE)] : []),
    text,
    ...(link ? [linkIcon(link)] : []),
  ],
});

export const itemLabel = (name: string, image?: string, link?: string): Content =>
  rowLabel({ text: name, fontSize: px(16), margin: [0, ITEM_LABEL_INSET, 0, 0], link }, image, link);
