import { expect, test } from "@playwright/test";
import { shouldGuardNotesLink } from "../components/notes/noteNavigationGuard";

test("guard only ordinary same-tab route changes", () => {
  const current = "https://example.invalid/notes";
  const event = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  const link = { href: "/dashboard", target: "", download: false };
  expect(shouldGuardNotesLink(event, link, current)).toBe(true);
  for (const changed of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
    expect(shouldGuardNotesLink({ ...event, ...changed }, link, current)).toBe(false);
  }
  for (const changed of [{ target: "_blank" }, { target: "named" }, { download: true }, { href: "/notes?filter=x" }, { href: "https://other.invalid/page" }, { href: "/login" }, { href: "/logout" }, { href: "/auth/switch" }]) {
    expect(shouldGuardNotesLink(event, { ...link, ...changed }, current)).toBe(false);
  }
});
