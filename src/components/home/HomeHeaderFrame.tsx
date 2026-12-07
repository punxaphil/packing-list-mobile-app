import type { CSSProperties, ReactNode } from "react";
import { homeColors, homeSpacing } from "./theme.ts";
import "./homeHeader.css";

const headerTheme = {
  "--header-avatar": `${homeSpacing.lg * 2}px`,
  "--header-sm": `${homeSpacing.sm}px`,
  "--header-xs": `${homeSpacing.xs}px`,
  "--header-muted": homeColors.muted,
  "--header-text": homeColors.text,
  "--header-border": homeColors.border,
  "--header-primary": homeColors.primary,
  "--header-primary-text": homeColors.primaryForeground,
} as CSSProperties;

export const HomeHeaderFrame = ({
  left,
  children,
  right,
}: {
  left: ReactNode;
  children: ReactNode;
  right?: ReactNode;
}) => (
  <div className="home-header" style={headerTheme}>
    <div className="home-header-row">
      {left}
      <div className="home-header-title-stack">{children}</div>
      {right ?? <div className="home-header-avatar-slot" />}
    </div>
  </div>
);
