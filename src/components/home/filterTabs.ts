export type FilterTab = "categories" | "members";

export const FILTER_TABS: FilterTab[] = ["categories", "members"];

/**
 * Which tab the filter sheet opens on. Categories is the default (it was the
 * first section before tabs), unless only a member filter is active — then
 * open on Members so the active filter is visible right away.
 */
export const defaultFilterTab = (selectedCategories: string[], selectedMembers: string[]): FilterTab =>
  selectedMembers.length > 0 && selectedCategories.length === 0 ? "members" : "categories";

/** Tab label with the number of active selections, e.g. "Kategorier (2)". */
export const filterTabLabel = (name: string, selectedCount: number): string =>
  selectedCount > 0 ? `${name} (${selectedCount})` : name;
