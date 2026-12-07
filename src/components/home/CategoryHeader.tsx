import i18next from "i18next";
import type { CSSProperties } from "react";
import { getEmojiValue } from "~/services/mediaValue.ts";
import { getPackItemChecked } from "~/services/packItemState.ts";
import { CATEGORY_COPY } from "../shared/entityStyles.ts";
import { AppCheckbox } from "./AppCheckbox.tsx";
import { homeCopy } from "./copy.ts";
import type { SectionGroup } from "./itemsSectionHelpers.ts";
import { showActionSheet } from "./showActionSheet.ts";
import { CHECKBOX_SIZE, homeColors } from "./theme.ts";
import "./categoryHeader.css";

type CategoryHeaderProps = {
  section: {
    title: string;
    category: Pick<SectionGroup["category"], "id">;
    items: Pick<SectionGroup["items"][number], "members" | "checked">[];
  };
  color: string;
  checkboxColor: string;
  imageUrl?: string;
  isTemplateList?: boolean;
  pendingToggle?: boolean | null;
  actions?: CategoryHeaderActions;
};

type CategoryHeaderActions = {
  onAdd: () => void;
  onToggleCategory: (checked: boolean) => void;
  onSortAlpha: () => void;
  onMoveCategory: () => void;
  onDeleteItems: () => void;
  onRename: () => void;
};

export const CategoryHeader = ({
  section,
  color,
  checkboxColor,
  imageUrl,
  isTemplateList,
  pendingToggle = null,
  actions,
}: CategoryHeaderProps) => {
  const allChecked = section.items.every(getPackItemChecked);
  const indeterminate = !allChecked && section.items.some(getPackItemChecked);
  const displayChecked = pendingToggle ?? allChecked;
  const isUncategorized = section.category.id === "";
  const emoji = getEmojiValue(imageUrl);
  const openMenu = () => {
    if (!actions) return;
    showActionSheet(
      section.title,
      [
        ...(isUncategorized ? [] : [{ text: homeCopy.rename, onPress: actions.onRename }]),
        { text: homeCopy.categoryMenuAddItem, onPress: actions.onAdd },
        { text: CATEGORY_COPY.changeCategory, onPress: actions.onMoveCategory },
        { text: homeCopy.categoryMenuSortAlpha, onPress: actions.onSortAlpha },
        { text: homeCopy.categoryMenuDeleteItems, style: "destructive", onPress: actions.onDeleteItems },
      ],
      { color, imageUrl }
    );
  };
  return (
    <div
      className="category-header"
      style={{ "--category-text": homeColors.text, "--category-muted": homeColors.muted } as CSSProperties}
    >
      <AppCheckbox
        checked={displayChecked}
        indeterminate={indeterminate && pendingToggle === null}
        label={section.title}
        onToggle={actions && (() => actions.onToggleCategory(!displayChecked))}
        disabled={isTemplateList || pendingToggle !== null}
        size={CHECKBOX_SIZE}
        checkedColor={checkboxColor}
      />
      {emoji ? (
        <span className="category-header-image">{emoji}</span>
      ) : (
        imageUrl && <img className="category-header-image" src={imageUrl} alt="" />
      )}
      {isUncategorized || !actions ? (
        <span className="category-header-title">{section.title}</span>
      ) : (
        <button type="button" className="category-header-title" onClick={actions.onRename}>
          {section.title}
        </button>
      )}
      {actions && (
        <button
          type="button"
          className="category-header-menu"
          onClick={openMenu}
          aria-label={i18next.t("category.menu")}
          title={i18next.t("category.menu")}
        >
          <span className="mdi mdi-dots-vertical" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
