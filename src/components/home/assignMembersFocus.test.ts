import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// The member row highlight must follow keyboard focus only. :focus-within
// also matches after a tap or click, which left a thick black frame stuck
// around the tapped row in "Tilldela medlemmar" (Johan, 2026-12-31).
const css = readFileSync(path.resolve(process.cwd(), "src/components/home/assignMembersModal.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  ""
);

it("assign-members row highlight is keyboard-focus only, never touch/click", () => {
  expect(css).not.toContain(":focus-within");
  expect(css).toMatch(/\.assign-members-row:has\(\.app-checkbox:focus-visible\)\s*\{[^}]*outline:/);
});

// showModal autofocuses the first control and script focus counts as
// :focus-visible, so the frame also appeared on open, before any tap.
// DialogShell must take focus itself (onShow may still focus a text field).
it("DialogShell focuses the dialog on open, not the first control", () => {
  const shell = readFileSync(path.resolve(process.cwd(), "src/components/shared/DialogShell.tsx"), "utf8");
  expect(shell).toContain("tabIndex={-1}");
  expect(shell.indexOf("dialog.focus()")).toBeGreaterThan(shell.indexOf("dialog.showModal()"));
  expect(shell.indexOf("dialog.focus()")).toBeLessThan(shell.indexOf("onShow?.()"));
});
