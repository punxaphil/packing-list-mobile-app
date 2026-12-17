import i18next from "i18next";
import { CATEGORY_COPY } from "../shared/entityStyles.ts";
import { listCopy } from "./listCopy.ts";
import type { ListActions } from "./listSectionState.ts";
import type { ActionSheetItem } from "./showActionSheet.ts";
import type { PackingListSummary } from "./types.ts";

type MenuOptions = {
  list: PackingListSummary;
  actions: ListActions;
  showDeleteConfirm: () => void;
  showUncheckConfirm: () => void;
  showRename: () => void;
  showShare: () => void;
  showImageMenuAction?: boolean;
  handleImageAction: () => void;
  hasImage: boolean;
  showMoveToSpace?: () => void;
  canEdit?: boolean;
};

export const buildListCardMenuItems = ({
  list,
  actions,
  showDeleteConfirm,
  showUncheckConfirm,
  showRename,
  showShare,
  showImageMenuAction,
  handleImageAction,
  hasImage,
  showMoveToSpace,
  canEdit = true,
}: MenuOptions) => {
  if (!canEdit) {
    // Readonly: sharing a PDF only reads the list, everything else writes.
    return [
      {
        text: i18next.t("listShare.title"),
        shortLabel: i18next.t("actionMenu.share"),
        icon: "share-variant-outline",
        onPress: showShare,
      },
      { text: listCopy.cancel, style: "cancel" as const },
    ];
  }
  const items: ActionSheetItem[] = [
    { text: listCopy.rename, icon: "pencil-outline", onPress: showRename },
    {
      text: i18next.t("listShare.title"),
      shortLabel: i18next.t("actionMenu.share"),
      icon: "share-variant-outline",
      onPress: showShare,
    },
    {
      text: listCopy.copy,
      shortLabel: i18next.t("actionMenu.copy"),
      icon: "content-copy",
      onPress: () => void actions.onCopy(list),
    },
  ];
  if (showImageMenuAction)
    items.push({
      text: hasImage ? CATEGORY_COPY.updateImage : CATEGORY_COPY.addImage,
      shortLabel: i18next.t("actionMenu.image"),
      icon: "image-outline",
      onPress: handleImageAction,
    });
  if (list.archived)
    items.push({
      text: listCopy.restore,
      icon: "archive-arrow-up-outline",
      onPress: () => void actions.onRestore(list),
    });
  else {
    items.push(
      list.pinned
        ? { text: listCopy.unpin, icon: "pin-off-outline", onPress: () => void actions.onUnpin(list) }
        : {
            text: listCopy.pinToTop,
            shortLabel: i18next.t("actionMenu.pin"),
            icon: "pin-outline",
            onPress: () => void actions.onPin(list),
          }
    );
    if (list.isTemplate)
      items.push({
        text: listCopy.unsetTemplate,
        shortLabel: i18next.t("actionMenu.notTemplate"),
        icon: "file-document-outline",
        onPress: () => void actions.onunsetTemplate(list),
      });
    else {
      items.push({
        text: listCopy.setAsTemplate,
        shortLabel: i18next.t("actionMenu.template"),
        icon: "file-star-outline",
        onPress: () => void actions.onSetTemplate(list),
      });
      items.push({ text: listCopy.archive, icon: "archive-outline", onPress: () => void actions.onArchive(list) });
      items.push({
        text: listCopy.uncheckAll,
        shortLabel: i18next.t("actionMenu.uncheck"),
        icon: "checkbox-multiple-blank-outline",
        onPress: showUncheckConfirm,
        disabled: !(list.packedCount ?? 0),
      });
    }
  }
  if (showMoveToSpace)
    items.push({
      text: listCopy.moveToSpace,
      shortLabel: i18next.t("actionMenu.move"),
      icon: "swap-horizontal",
      onPress: showMoveToSpace,
    });
  return [
    ...items,
    { text: listCopy.delete, icon: "trash-can-outline", style: "destructive" as const, onPress: showDeleteConfirm },
    { text: listCopy.cancel, style: "cancel" as const },
  ];
};
