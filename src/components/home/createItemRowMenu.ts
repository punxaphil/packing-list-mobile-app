import i18next from "i18next";
import { CATEGORY_COPY } from "../shared/entityStyles.ts";
import { homeCopy } from "./copy.ts";
import type { CategoryItemRowProps } from "./itemRowProps.ts";
import { assignMembersCopy, copyToListCopy } from "./listCopy.ts";
import { showActionSheet } from "./showActionSheet.ts";

export const createItemRowMenu = (props: CategoryItemRowProps, onOpenUrlEditor: () => void) => () =>
  showActionSheet(
    props.item.name,
    [
      { text: homeCopy.rename, icon: "pencil-outline", onPress: props.onOpenRename },
      {
        text: assignMembersCopy.title,
        shortLabel: i18next.t("actionMenu.members"),
        icon: "account-multiple-outline",
        onPress: props.onOpenAssignMembers,
      },
      {
        text: CATEGORY_COPY.changeCategory,
        shortLabel: i18next.t("actionMenu.category"),
        icon: "view-grid-outline",
        onPress: props.onOpenMoveCategory,
      },
      {
        text: props.itemImage ? CATEGORY_COPY.updateImage : CATEGORY_COPY.addImage,
        shortLabel: i18next.t("actionMenu.image"),
        icon: "image-outline",
        onPress: props.onOpenImagePicker,
      },
      {
        text: i18next.t(props.item.url ? "home.editItemUrl" : "home.addItemUrl"),
        shortLabel: i18next.t("actionMenu.url"),
        icon: "link-variant",
        onPress: onOpenUrlEditor,
      },
      ...(props.hasOtherLists
        ? [
            {
              text: copyToListCopy.title,
              shortLabel: i18next.t("actionMenu.copy"),
              icon: "content-copy",
              onPress: props.onOpenCopyToList,
            },
          ]
        : []),
      {
        text: homeCopy.deleteItem,
        shortLabel: i18next.t("actionMenu.remove"),
        icon: "trash-can-outline",
        style: "destructive",
        onPress: () => props.onDeleteItem(props.item.id),
      },
    ],
    { color: props.color, imageUrl: props.itemImage?.url }
  );
