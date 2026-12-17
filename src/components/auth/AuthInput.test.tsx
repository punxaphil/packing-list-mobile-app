import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import en from "~/i18n/locales/en.json";
import sv from "~/i18n/locales/sv.json";
import { AuthInput } from "./AuthInput.tsx";

const baseProps = {
  label: "Lösenord",
  value: "hemligt",
  onChange: () => undefined,
  onSubmit: () => undefined,
  disabled: false,
  autoComplete: "current-password",
};

it("renders the password hidden by default with a show-password toggle", () => {
  const html = renderToStaticMarkup(<AuthInput {...baseProps} type="password" />);
  expect(html).toContain('type="password"');
  expect(html).toContain('autoComplete="current-password"');
  expect(html).toContain("mdi-eye-outline");
  expect(html).toContain('aria-pressed="false"');
  const labelFor = html.match(/<label[^>]* for="([^"]+)"/)?.[1];
  expect(labelFor).toBeTruthy();
  expect(html).toMatch(new RegExp(`<input[^>]* id="${labelFor}"`));
});

it("renders no toggle for non-password fields", () => {
  const html = renderToStaticMarkup(<AuthInput {...baseProps} type="email" autoComplete="email" />);
  expect(html).not.toContain("auth-password-toggle");
});

it("has show/hide password labels in both languages", () => {
  expect(sv.auth.showPassword).toBeTruthy();
  expect(sv.auth.hidePassword).toBeTruthy();
  expect(en.auth.showPassword).toBeTruthy();
  expect(en.auth.hidePassword).toBeTruthy();
});
