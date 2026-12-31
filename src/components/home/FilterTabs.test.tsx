import i18next from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { initReactI18next } from "react-i18next";
import { beforeEach, expect, it } from "vitest";
import en from "~/i18n/locales/en.json";
import sv from "~/i18n/locales/sv.json";
import { FilterTabs } from "./FilterTabs.tsx";

beforeEach(async () => {
  await i18next.use(initReactI18next).init({
    resources: { en: { translation: en }, sv: { translation: sv } },
    lng: "sv",
  });
});

it("renders real tabs with the active one selected and counts as badges", () => {
  const markup = renderToStaticMarkup(
    <FilterTabs tab="members" selectedCategories={2} selectedMembers={1} onChange={() => undefined}>
      <p>lista</p>
    </FilterTabs>
  );
  expect(markup).toContain('role="tablist"');
  expect(markup).toContain('aria-label="Kategorier (2)"');
  expect(markup).toContain('aria-label="Medlemmar (1)"');
  expect(markup).toMatch(/aria-selected="false"[^>]*aria-label="Kategorier/);
  expect(markup).toMatch(/aria-selected="true"[^>]*aria-label="Medlemmar/);
  expect(markup).toContain('role="tabpanel"');
  expect(markup).toContain(">2</span>");
  expect(markup).toContain(">1</span>");
  // No segmented-control pill surface: tabs must not read as the Status picker.
  expect(markup).not.toContain("segmented-control");
});

it("reserves the badge slot when nothing is selected", () => {
  const markup = renderToStaticMarkup(
    <FilterTabs tab="categories" selectedCategories={0} selectedMembers={0} onChange={() => undefined}>
      <p>lista</p>
    </FilterTabs>
  );
  expect(markup.match(/filter-tab-badge-empty/g)).toHaveLength(2);
  expect(markup).toContain('aria-label="Kategorier"');
});
