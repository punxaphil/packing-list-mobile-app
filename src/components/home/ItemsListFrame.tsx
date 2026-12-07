import type { CSSProperties, PropsWithChildren } from "react";
import { homeColors, homeSpacing } from "./theme.ts";
import "./itemsList.css";

const theme = {
  gap: homeSpacing.xs,
  paddingTop: homeSpacing.xs,
  "--items-muted": homeColors.muted,
  "--items-border": homeColors.border,
  "--items-surface": homeColors.surface,
  "--items-text": homeColors.text,
  "--items-notes-bg": homeColors.primaryLight,
  "--items-notes-text": homeColors.primaryForeground,
} as CSSProperties;

export const ItemsListFrame = ({ children }: PropsWithChildren) => (
  <div className="items-list" style={theme}>
    {children}
  </div>
);
