import type { CSSProperties, PropsWithChildren, Ref } from "react";
import { homeColors, homeSpacing } from "./theme.ts";
import "./itemRowDetails.css";

type RowFrameProps = PropsWithChildren<{
  columnCount: number;
  hasMembers: boolean;
  rowRef?: Ref<HTMLDivElement>;
  hidden?: boolean;
  dragging?: boolean;
  isCurrentMatch?: boolean;
  tinted?: boolean;
}>;

export const ItemRowFrame = ({
  columnCount,
  hasMembers,
  rowRef,
  hidden,
  dragging,
  isCurrentMatch,
  tinted,
  children,
}: RowFrameProps) => (
  <div
    ref={rowRef}
    className="item-row"
    style={{
      width: columnCount === 1 ? "100%" : columnCount === 2 ? "50%" : "33.333%",
      paddingInline: columnCount > 1 ? homeSpacing.xs / 2 : 0,
    }}
  >
    <div
      className={`item-row-main${hasMembers ? "" : " item-row-main-no-members"}${isCurrentMatch ? " item-row-match" : ""}`}
      style={
        {
          opacity: hidden ? 0 : dragging ? 0.5 : 1,
          backgroundColor: isCurrentMatch ? homeColors.highlight : tinted ? homeColors.categoryBody : undefined,
          "--item-highlight": homeColors.highlight,
        } as CSSProperties
      }
    >
      {children}
    </div>
  </div>
);
