import type { ReactNode } from "react";
import { homeSpacing } from "~/components/home/theme.ts";

// No safe-area padding here: each screen's header is sticky, opaque and
// carries env(safe-area-inset-top) itself, which is what keeps iOS 26's
// scroll-edge blur off the header in the installed PWA (see homeHeader.css).
export const ScreenFrame = ({ children }: { children: ReactNode }) => (
  <div
    style={{
      display: "flex",
      flex: 1,
      flexDirection: "column",
      width: "100%",
      minHeight: 0,
      gap: homeSpacing.sm,
    }}
  >
    {children}
  </div>
);
