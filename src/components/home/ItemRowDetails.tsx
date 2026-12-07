import i18next from "i18next";
import type { CSSProperties } from "react";
import { parseItemUrl } from "~/services/itemUrl.ts";
import { getEmojiValue } from "~/services/mediaValue.ts";
import type { CategoryItemRowProps } from "./itemRowProps.ts";
import { MemberInitials } from "./MemberInitials.tsx";
import { homeColors } from "./theme.ts";
import "./itemRowDetails.css";

type DetailsProps = Pick<
  CategoryItemRowProps,
  "itemImage" | "initialsMap" | "memberNames" | "memberImages" | "checkboxColor"
> &
  Partial<Pick<CategoryItemRowProps, "onToggleMemberPacked" | "onOpenRename" | "onOpenImagePicker">> & {
    item: Pick<CategoryItemRowProps["item"], "name" | "url" | "members">;
    checked: boolean;
    wrapItemText: boolean;
  };

export const ItemRowDetails = ({
  item,
  itemImage,
  initialsMap,
  memberNames,
  memberImages,
  checkboxColor,
  onToggleMemberPacked,
  onOpenRename,
  onOpenImagePicker,
  checked,
  wrapItemText,
}: DetailsProps) => {
  const emoji = getEmojiValue(itemImage?.url);
  const url = parseItemUrl(item.url);
  const linkLabel = i18next.t("home.openItemUrl", { name: item.name });
  const ImageControl = onOpenImagePicker ? "button" : "span";
  const NameControl = onOpenRename ? "button" : "span";
  return (
    <div
      className="item-row-body"
      style={{ "--item-text": homeColors.text, "--item-muted": homeColors.muted } as CSSProperties}
    >
      {itemImage && (
        <ImageControl
          type={onOpenImagePicker ? "button" : undefined}
          className="item-row-image"
          onClick={onOpenImagePicker}
          aria-label={onOpenImagePicker ? i18next.t("home.viewItemImage", { name: item.name }) : undefined}
        >
          {emoji ?? <img src={itemImage.url} alt="" />}
        </ImageControl>
      )}
      <div className="item-row-content">
        <NameControl
          {...(onOpenRename && { type: "button" as const, onClick: onOpenRename })}
          className={`item-row-name${checked ? " item-row-name-checked" : ""}${wrapItemText ? " item-row-name-wrap" : ""}`}
        >
          {item.name}
        </NameControl>
        <MemberInitials
          item={item}
          initialsMap={initialsMap}
          memberNames={memberNames}
          memberImages={memberImages}
          checkedColor={checkboxColor}
          onToggle={onToggleMemberPacked}
        />
      </div>
      {url && (
        <a className="item-row-link" href={url} target="_blank" rel="noopener noreferrer" title={linkLabel}>
          <span className="mdi mdi-link-variant" aria-hidden="true" />
          <span className="item-row-link-label">{linkLabel}</span>
        </a>
      )}
    </div>
  );
};

import "@mdi/font/css/materialdesignicons.css";
