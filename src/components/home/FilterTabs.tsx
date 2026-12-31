import i18next from "i18next";
import { type KeyboardEvent, type PropsWithChildren, useId, useRef } from "react";
import { FILTER_TABS, type FilterTab, filterTabLabel } from "./filterTabs.ts";
import "./filterTabs.css";

type FilterTabsProps = PropsWithChildren<{
  tab: FilterTab;
  selectedCategories: number;
  selectedMembers: number;
  onChange: (tab: FilterTab) => void;
}>;

/**
 * Categories/Members as underline tabs, deliberately unlike the Status
 * segmented control above them: that one picks a filter value, these switch
 * which section is shown, so they must not read as the same kind of control.
 * The selected count rides as a badge; its slot is always reserved so the
 * label never shifts when a selection appears.
 */
export const FilterTabs = ({ tab, selectedCategories, selectedMembers, onChange, children }: FilterTabsProps) => {
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const counts: Record<FilterTab, number> = { categories: selectedCategories, members: selectedMembers };
  const names: Record<FilterTab, string> = {
    categories: i18next.t("filterSection.categories"),
    members: i18next.t("filterSection.members"),
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const index = FILTER_TABS.indexOf(tab);
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % FILTER_TABS.length
        : event.key === "ArrowLeft"
          ? (index - 1 + FILTER_TABS.length) % FILTER_TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? FILTER_TABS.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(FILTER_TABS[next]);
    tabRefs.current[next]?.focus();
  };

  return (
    <>
      <div
        className="filter-tabs"
        role="tablist"
        aria-label={i18next.t("filterSection.tabLabel")}
        onKeyDown={onKeyDown}
      >
        {FILTER_TABS.map((value, index) => (
          <button
            key={value}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${value}`}
            aria-selected={tab === value}
            aria-controls={`${baseId}-panel`}
            aria-label={filterTabLabel(names[value], counts[value])}
            tabIndex={tab === value ? 0 : -1}
            className="filter-tab"
            onClick={() => onChange(value)}
          >
            {names[value]}
            <span
              aria-hidden="true"
              className={`filter-tab-badge${counts[value] > 0 ? "" : " filter-tab-badge-empty"}`}
            >
              {Math.max(counts[value], 0)}
            </span>
          </button>
        ))}
      </div>
      <div className="filter-tab-panel" role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${tab}`}>
        {children}
      </div>
    </>
  );
};
