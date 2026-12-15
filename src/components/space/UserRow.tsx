import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { getEmojiValue } from "~/services/mediaValue.ts";
import { ReadonlyIcon } from "../home/ReadonlyIcon.tsx";
import { spaceCopy } from "../home/spaceCopy.ts";
import { homeColors, homeSpacing } from "../home/theme.ts";
import { SPACE_MGMT_COPY } from "./spaceMgmtCopy.ts";
import "../home/inviteRoleToggle.css";

type UserRowProps = {
  email: string;
  isSelf: boolean;
  imageUrl?: string;
  onRemove?: () => void;
  canRemove: boolean;
  isReadonly?: boolean;
  /** Owner only: toggle this user between full access and readonly. */
  onToggleReadonly?: (readonly: boolean) => void;
};

export const UserRow = ({
  email,
  isSelf,
  imageUrl,
  onRemove,
  canRemove,
  isReadonly,
  onToggleReadonly,
}: UserRowProps) => {
  const { t } = useTranslation();
  const emoji = getEmojiValue(imageUrl);
  return (
    <div className="space-user-row" style={{ gap: homeSpacing.sm, paddingBlock: homeSpacing.xs }}>
      <div
        className="space-user-avatar"
        style={{ backgroundColor: homeColors.primary, color: homeColors.primaryForeground }}
        aria-hidden="true"
      >
        {emoji ? (
          <span className="space-user-emoji">{emoji}</span>
        ) : imageUrl ? (
          <img src={imageUrl} alt="" />
        ) : (
          <span>{email[0]?.toUpperCase() ?? "?"}</span>
        )}
      </div>
      <span className="space-user-email" title={email} style={{ color: homeColors.text }}>
        {email}
        {isSelf ? t("userList.youSuffix") : ""}
      </span>
      {onToggleReadonly && !isSelf ? (
        <span className="space-user-role-toggle">
          {isReadonly && <ReadonlyIcon />}
          <input
            className="role-switch"
            type="checkbox"
            role="switch"
            aria-checked={!!isReadonly}
            aria-label={`${spaceCopy.readOnlyAccess}: ${email}`}
            title={spaceCopy.readOnlyAccess}
            checked={!!isReadonly}
            onChange={(event) => onToggleReadonly(event.currentTarget.checked)}
            style={
              {
                "--role-switch-off": homeColors.border,
                "--role-switch-on": homeColors.primaryStrong,
                "--role-switch-thumb": homeColors.surface,
              } as CSSProperties
            }
          />
        </span>
      ) : (
        isReadonly && <ReadonlyIcon />
      )}
      {canRemove && !isSelf && (
        <button
          type="button"
          className="space-user-remove"
          aria-label={`${SPACE_MGMT_COPY.remove} ${email}`}
          style={{ color: homeColors.danger }}
          onClick={onRemove}
        >
          {SPACE_MGMT_COPY.remove}
        </button>
      )}
    </div>
  );
};
