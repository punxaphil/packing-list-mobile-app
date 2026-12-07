import type { ContentSvg, CustomTableLayout } from "pdfmake/interfaces";
import { categoryBodyWhiteOpacity, homeColors, homeRadius, homeSpacing } from "./theme.ts";

export const px = (size: number) => size * 0.75;
export const PAGE_MARGIN = px(homeSpacing.sm);
export const CARD_GUTTER = px(homeSpacing.sm);
export const BODY_TINT = 1 - categoryBodyWhiteOpacity;
export const PDF_PAGE_SIZE = { width: 595.28, height: 1120 };
const CARD_WIDTH = PDF_PAGE_SIZE.width - 2 * PAGE_MARGIN;
const EDGE_OVERLAP = px(1);

export const edgeToEdge: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

export function cardEdge(color: string, edge: "top" | "bottom", inset = false): ContentSvg {
  const gutter = inset ? CARD_GUTTER : 0;
  const radius = px(inset ? homeRadius / 2 : homeRadius);
  const height = radius + EDGE_OVERLAP;
  const right = CARD_WIDTH - gutter;
  const flip = edge === "top" ? "" : `transform="translate(0 ${height}) scale(1 -1)"`;
  const path = `M ${gutter} ${height} V ${radius} Q ${gutter} 0 ${gutter + radius} 0 H ${right - radius} Q ${right} 0 ${right} ${radius} V ${height} Z`;
  const layer = inset ? `<rect width="${CARD_WIDTH}" height="${height}" fill="${color}"/>` : "";
  const fill = inset ? `fill="${homeColors.surface}" fill-opacity="${categoryBodyWhiteOpacity}"` : `fill="${color}"`;
  return {
    margin: edge === "top" ? [0, 0, 0, -EDGE_OVERLAP] : [0, -EDGE_OVERLAP, 0, 0],
    svg: `<svg width="${CARD_WIDTH}" height="${height}">${layer}<path ${flip} d="${path}" ${fill}/></svg>`,
  };
}
