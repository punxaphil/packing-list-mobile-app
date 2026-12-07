import { useTranslation } from "react-i18next";
import { AppCheckbox } from "~/components/home/AppCheckbox.tsx";
import { CategoryHeader } from "~/components/home/CategoryHeader.tsx";
import { CategoryItemsFrame, CategorySectionFrame } from "~/components/home/CategorySectionFrame.tsx";
import { ItemRowDetails } from "~/components/home/ItemRowDetails.tsx";
import { ItemRowFrame } from "~/components/home/ItemRowFrame.tsx";
import { getItemColumnCount } from "~/components/home/itemsSectionHelpers.ts";
import { buildItemCategoryColors, getItemCheckboxColor } from "~/components/home/listColors.ts";
import { MultiCheckbox } from "~/components/home/MultiCheckbox.tsx";
import { computeMemberInitials, computeMemberNames } from "~/components/home/memberInitialsUtils.ts";
import { CHECKBOX_SIZE } from "~/components/home/theme.ts";
import { useViewportWidth } from "~/components/home/useViewportWidth.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { safeShareImage, toShareImage } from "./shareImage.ts";
import type { SharedList } from "./useSharedList.ts";

type Group = SharedList["groups"][number];
type GuestItem = Group["items"][number];
type ItemStatus = Pick<PackItem, "name" | "checked" | "url" | "members">;

const toItemStatus = ({ name, checked, url, members }: GuestItem): ItemStatus => ({
  name,
  checked,
  url: url ?? undefined,
  members: members.map(({ checked }, index) => ({ id: String(index), checked })),
});

export function SharedListItems({ groups }: { groups: Group[] }) {
  const { t } = useTranslation();
  const columnCount = getItemColumnCount(useViewportWidth(), false);
  const colors = buildItemCategoryColors(groups.map(({ id }) => ({ id: id ?? "" })));
  return groups.map((group) => (
    <SharedCategory
      key={group.id ?? ""}
      {...{ group, columnCount }}
      title={group.name ?? t("category.uncategorized")}
      color={colors[group.id ?? ""]}
    />
  ));
}

function SharedCategory({
  group,
  title,
  color,
  columnCount,
}: {
  group: Group;
  title: string;
  color: string;
  columnCount: number;
}) {
  const section = { category: { id: group.id ?? "" }, title, items: group.items.map(toItemStatus) };
  const checkboxColor = getItemCheckboxColor(color);
  return (
    <CategorySectionFrame color={color}>
      <CategoryHeader section={section} imageUrl={safeShareImage(group.image)} {...{ color, checkboxColor }} />
      <CategoryItemsFrame {...{ color, columnCount }}>
        {group.items.map((source, index) => (
          <SharedRow key={source.id} item={section.items[index]} {...{ source, columnCount, checkboxColor }} />
        ))}
      </CategoryItemsFrame>
    </CategorySectionFrame>
  );
}

function SharedRow({
  item,
  columnCount,
  checkboxColor,
  source,
}: {
  item: ItemStatus;
  columnCount: number;
  checkboxColor: string;
  source: GuestItem;
}) {
  const members = source.members.map(({ name }, index) => ({ id: String(index), name, rank: index }));
  const checkbox = { size: CHECKBOX_SIZE, checkedColor: checkboxColor };
  return (
    <ItemRowFrame columnCount={columnCount} hasMembers={members.length > 0} tinted={columnCount > 1}>
      {members.length ? (
        <MultiCheckbox item={item} {...checkbox} />
      ) : (
        <AppCheckbox checked={item.checked} label={item.name} {...checkbox} />
      )}
      <ItemRowDetails
        {...{ item, checkboxColor }}
        checked={item.checked}
        wrapItemText
        itemImage={toShareImage(source.image, source.id)}
        initialsMap={computeMemberInitials(members)}
        memberNames={computeMemberNames(members)}
        memberImages={[]}
      />
    </ItemRowFrame>
  );
}
