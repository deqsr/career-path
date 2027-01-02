import { expect, test } from "@playwright/test";
import { shouldGuardNotesLink, installNoteBeforeUnloadGuard } from "../components/notes/noteNavigationGuard";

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

test("native unload guard only blocks active dirty work and cleans up", () => {
  const handlers = new Set<(event: BeforeUnloadEvent) => void>();
  const target = {
    addEventListener: (_type: "beforeunload", handler: (event: BeforeUnloadEvent) => void) => { handlers.add(handler); },
    removeEventListener: (_type: "beforeunload", handler: (event: BeforeUnloadEvent) => void) => { handlers.delete(handler); },
  };
  let dirty = false;
  let prevented = 0;
  const fire = () => {
    const event = { defaultPrevented: false, returnValue: "initial", preventDefault() { this.defaultPrevented = true; prevented++; } };
    for (const handler of handlers) handler(event as unknown as BeforeUnloadEvent);
    return event.defaultPrevented;
  };
  const first = installNoteBeforeUnloadGuard(() => dirty, target);
  expect(fire()).toBe(false);
  dirty = true;
  expect(fire()).toBe(true);
  const second = installNoteBeforeUnloadGuard(() => true, target);
  prevented = 0;
  expect(fire()).toBe(true);
  expect(prevented).toBe(1);
  second();
  dirty = false;
  expect(fire()).toBe(false);
  first();
  expect(handlers.size).toBe(0);
});
