import { type CSSProperties, type PropsWithChildren, useEffect, useId, useRef } from "react";
import { homeColors, homeRadius, homeSpacing } from "../home/theme.ts";
import "./dialogShell.css";

export { DialogActions, DialogSingleAction } from "./DialogActions.tsx";

type DialogShellProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  actions?: React.ReactNode;
  onShow?: () => void;
  className?: string;
}>;

const theme = {
  "--dialog-surface": homeColors.surface,
  "--dialog-text": homeColors.text,
  "--dialog-muted": homeColors.muted,
  "--dialog-primary": homeColors.primaryStrong,
  "--dialog-primary-soft": homeColors.primary,
  "--dialog-border": homeColors.border,
  "--dialog-danger": homeColors.danger,
  "--dialog-overlay": homeColors.overlayMuted,
  "--dialog-radius": `${homeRadius}px`,
  "--dialog-sm": `${homeSpacing.sm}px`,
  "--dialog-xs": `${homeSpacing.xs}px`,
  "--dialog-md": `${homeSpacing.md}px`,
  "--dialog-lg": `${homeSpacing.lg}px`,
} as CSSProperties;

export const DialogShell = ({ visible, title, onClose, children, actions, onShow, className }: DialogShellProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (visible && !dialog.open) {
      dialog.showModal();
      // showModal autofocuses the first focusable control, and script focus
      // counts as :focus-visible, so touch users got a focus frame around
      // e.g. the first member row on open. Focus the dialog itself instead;
      // keyboard users tab to the first control and get the ring then.
      // onShow can still move focus (text fields that want the keyboard).
      dialog.focus();
      onShow?.();
    } else if (!visible && dialog.open) dialog.close();
  }, [visible, onShow]);

  return (
    <dialog
      ref={dialogRef}
      className={className ? `web-dialog ${className}` : "web-dialog"}
      style={theme}
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="web-dialog-content">
        <div className="web-dialog-scroll">
          <h2 className="web-dialog-title" id={titleId}>
            {title}
          </h2>
          {children}
        </div>
        {actions}
      </div>
    </dialog>
  );
};
