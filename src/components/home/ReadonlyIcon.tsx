import "@mdi/font/css/materialdesignicons.css";
import { spaceCopy } from "./spaceCopy.ts";
import { useToast } from "./Toast.tsx";
import { homeColors } from "./theme.ts";
import "./readonlyIcon.css";

/**
 * Marker for a "Bara läsa" (readonly) user/space. Editors are the standard
 * and get no marker; readonly gets this edit-off icon instead of a text
 * label. Pressing it explains itself with a toast.
 */
export const ReadonlyIcon = () => {
  const { show: showToast } = useToast();
  return (
    <button
      type="button"
      className="readonly-icon"
      aria-label={spaceCopy.readOnlyAccess}
      title={spaceCopy.readOnlyAccess}
      style={{ color: homeColors.muted }}
      onClick={(event) => {
        event.stopPropagation();
        showToast(spaceCopy.readOnlyAccess);
      }}
    >
      <span className="mdi mdi-pencil-off-outline" aria-hidden="true" />
    </button>
  );
};
