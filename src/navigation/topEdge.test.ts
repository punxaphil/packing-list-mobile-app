import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// iOS 26 hides its scroll-edge blur in the installed PWA only when a fixed or
// sticky element with an opaque background covers the top centre. Every
// screen's top element must keep qualifying, or the header goes blurry again.
const topElements: { file: string; selector: string }[] = [
  { file: "src/components/home/homeHeader.css", selector: ".home-header" },
  { file: "src/components/profile/profileScreen.css", selector: ".profile-screen-header" },
  { file: "src/components/home/listChanges.css", selector: ".list-changes-header" },
  { file: "src/components/shared/appLoadingState.css", selector: ".app-loading-state" },
  { file: "src/components/auth/auth.css", selector: ".auth-page" },
];

const ruleBody = (file: string, selector: string): string => {
  const css = readFileSync(path.resolve(process.cwd(), file), "utf8");
  const match = css.match(new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`${selector} not found in ${file}`);
  return match[1];
};

it.each(topElements)("$selector in $file qualifies for the iOS top edge", ({ file, selector }) => {
  const body = ruleBody(file, selector);
  expect(body).toMatch(/position:\s*(sticky|fixed)/);
  expect(body).toMatch(/top:\s*0/);
  expect(body).not.toContain("backdrop-filter");
});

it.each(topElements.slice(0, 3))("$selector carries the safe-area inset and an opaque background", (element) => {
  const body = ruleBody(element.file, element.selector);
  expect(body).toContain("env(safe-area-inset-top)");
  expect(body).toMatch(/background:\s*var\(--[\w-]+\)/);
});
