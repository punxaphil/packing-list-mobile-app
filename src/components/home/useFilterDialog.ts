import { useCallback, useState, useTransition } from "react";
import { NamedEntity } from "~/types/NamedEntity.ts";
import { PackItem } from "~/types/PackItem.ts";
import { homeCopy } from "./copy.ts";
import { WITHOUT_MEMBERS_ID } from "./filterUtils.ts";

export type StatusFilter = "all" | "packed" | "unpacked";

export type FilterDialogState = {
  visible: boolean;
  categories: NamedEntity[];
  selectedCategories: string[];
  members: NamedEntity[];
  selectedMembers: string[];
  statusFilter: StatusFilter;
  hasActiveFilter: boolean;
  open: () => void;
  close: () => void;
  onToggleCategory: (categoryId: string) => void;
  onToggleMember: (memberId: string) => void;
  onSetStatus: (status: StatusFilter) => void;
  onClear: () => void;
};

const CATEGORY_KEY = "filteredCategories";
const MEMBER_KEY = "filteredMembers";
const STATUS_KEY = "filteredStatus";

const getStorageKey = (baseKey: string, listId: string) => `${baseKey}:${listId}`;

const parseStringArray = (raw: string | null) => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
};

const parseStatus = (raw: string | null): StatusFilter => {
  if (raw === "packed" || raw === "unpacked") return raw;
  return "all";
};

const persistCategories = (listId: string, values: string[]) =>
  localStorage.setItem(getStorageKey(CATEGORY_KEY, listId), JSON.stringify(values));

const persistMembers = (listId: string, values: string[]) =>
  localStorage.setItem(getStorageKey(MEMBER_KEY, listId), JSON.stringify(values));

const persistStatus = (listId: string, status: StatusFilter) =>
  localStorage.setItem(getStorageKey(STATUS_KEY, listId), status);

type FilterSelection = {
  selectedCategories: string[];
  selectedMembers: string[];
  statusFilter: StatusFilter;
};

const EMPTY_SELECTION: FilterSelection = { selectedCategories: [], selectedMembers: [], statusFilter: "all" };

/**
 * Reads the persisted filter for a list synchronously. This must not happen
 * in an effect: ItemsSection only mounts once items have loaded, so an
 * effect would paint one unfiltered frame (every packed item visible)
 * before the stored filter applies.
 */
export const loadFilterSelection = (
  listId: string | undefined,
  storage: Pick<Storage, "getItem"> = localStorage
): FilterSelection => {
  if (!listId) return EMPTY_SELECTION;
  return {
    selectedCategories: parseStringArray(storage.getItem(getStorageKey(CATEGORY_KEY, listId))),
    selectedMembers: parseStringArray(storage.getItem(getStorageKey(MEMBER_KEY, listId))),
    statusFilter: parseStatus(storage.getItem(getStorageKey(STATUS_KEY, listId))),
  };
};

const WITHOUT_MEMBERS: NamedEntity = { id: WITHOUT_MEMBERS_ID, name: homeCopy.withoutMembers, rank: Infinity };

const getMembersInList = (members: NamedEntity[], items: PackItem[]) => {
  const memberIds = new Set(items.flatMap((i) => i.members.map((m) => m.id)));
  const filtered = members.filter((m) => memberIds.has(m.id)).sort((a, b) => b.rank - a.rank);
  if (filtered.length === 0) return [];
  const hasItemsWithoutMembers = items.some((item) => item.members.length === 0);
  return hasItemsWithoutMembers ? [WITHOUT_MEMBERS, ...filtered] : filtered;
};

export const useFilterDialog = (
  categories: NamedEntity[],
  members: NamedEntity[],
  items: PackItem[],
  listId?: string
): FilterDialogState => {
  const [visible, setVisible] = useState(false);
  const [selection, setSelection] = useState(() => ({ listId, ...loadFilterSelection(listId) }));
  const [, startTransition] = useTransition();
  const membersInList = getMembersInList(members, items);

  // Adjust during render when the list changes, so the new list's stored
  // filter applies before anything paints (no unfiltered flash).
  if (selection.listId !== listId) {
    setSelection({ listId, ...loadFilterSelection(listId) });
  }
  const { selectedCategories, selectedMembers, statusFilter } = selection;

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const onToggleCategory = useCallback(
    (categoryId: string) => {
      startTransition(() => {
        setSelection((current) => {
          const updated = current.selectedCategories.includes(categoryId)
            ? current.selectedCategories.filter((id) => id !== categoryId)
            : [...current.selectedCategories, categoryId];
          if (listId) void persistCategories(listId, updated);
          return { ...current, selectedCategories: updated };
        });
      });
    },
    [listId]
  );

  const onToggleMember = useCallback(
    (memberId: string) => {
      startTransition(() => {
        setSelection((current) => {
          const updated = current.selectedMembers.includes(memberId)
            ? current.selectedMembers.filter((id) => id !== memberId)
            : [...current.selectedMembers, memberId];
          if (listId) void persistMembers(listId, updated);
          return { ...current, selectedMembers: updated };
        });
      });
    },
    [listId]
  );

  const onSetStatus = useCallback(
    (status: StatusFilter) => {
      startTransition(() => {
        setSelection((current) => ({ ...current, statusFilter: status }));
        if (listId) void persistStatus(listId, status);
      });
    },
    [listId]
  );

  const onClear = useCallback(() => {
    startTransition(() => {
      setSelection((current) => ({ ...current, ...EMPTY_SELECTION }));
      if (!listId) return;
      void persistCategories(listId, []);
      void persistMembers(listId, []);
      void persistStatus(listId, "all");
    });
  }, [listId]);

  const hasActiveFilter = selectedCategories.length > 0 || selectedMembers.length > 0 || statusFilter !== "all";
  return {
    visible,
    categories,
    selectedCategories,
    members: membersInList,
    selectedMembers,
    statusFilter,
    hasActiveFilter,
    open,
    close,
    onToggleCategory,
    onToggleMember,
    onSetStatus,
    onClear,
  };
};
