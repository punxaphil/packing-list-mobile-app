import "@mdi/font/css/materialdesignicons.css";
import { homeColors } from "./theme.ts";
import "./inviteRoleToggle.css";

type RoleIconToggleProps = {
  readonly: boolean;
  onToggle: () => void;
  ariaLabel: string;
};

/**
 * The rights icon is the toggle: a plain edit pencil means full access
 * (the standard), a pencil with a cross means read-only access.
 */
export const RoleIconToggle = ({ readonly, onToggle, ariaLabel }: RoleIconToggleProps) => (
  <button
    type="button"
    className="role-icon-toggle"
    aria-pressed={readonly}
    aria-label={ariaLabel}
    title={ariaLabel}
    style={{ color: homeColors.muted }}
    onClick={(event) => {
      event.stopPropagation();
      onToggle();
    }}
  >
    <span className={`mdi ${readonly ? "mdi-pencil-off-outline" : "mdi-pencil-outline"}`} aria-hidden="true" />
  </button>
);
