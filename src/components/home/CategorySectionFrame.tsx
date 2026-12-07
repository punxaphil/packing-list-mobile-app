import type { PropsWithChildren, Ref } from "react";
import { homeColors, homeRadius, homeSpacing } from "./theme.ts";

export const CategorySectionFrame = ({
  color,
  sectionRef,
  children,
}: PropsWithChildren<{ color: string; sectionRef?: Ref<HTMLDivElement> }>) => (
  <div
    ref={sectionRef}
    style={{
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: homeSpacing.xs,
      padding: homeSpacing.sm,
      border: `1px solid ${homeColors.border}`,
      borderRadius: homeRadius,
      backgroundColor: color,
    }}
  >
    {children}
  </div>
);

export const CategoryItemsFrame = ({
  columnCount,
  color,
  bodyRef,
  children,
}: PropsWithChildren<{ columnCount: number; color: string; bodyRef?: Ref<HTMLDivElement> }>) => (
  <div
    ref={bodyRef}
    style={{
      position: "relative",
      display: "flex",
      flexDirection: columnCount > 1 ? "row" : "column",
      flexWrap: columnCount > 1 ? "wrap" : "nowrap",
      rowGap: homeSpacing.xs,
      columnGap: 0,
      padding: homeSpacing.xs,
      borderRadius: homeRadius / 2,
      backgroundColor: columnCount > 1 ? color : homeColors.categoryBody,
    }}
  >
    {children}
  </div>
);
