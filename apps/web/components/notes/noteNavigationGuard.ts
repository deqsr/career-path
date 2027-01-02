"use client";

type ClickDetails = Pick<MouseEvent, "button" | "defaultPrevented" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">;
type LinkDetails = { href: string; target: string; download: boolean };

export function shouldGuardNotesLink(event: ClickDetails, link: LinkDetails, currentHref: string): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      link.download || (link.target && link.target.toLowerCase() !== "_self")) return false;
  try {
    const current = new URL(currentHref);
    const target = new URL(link.href, current);
    // Auth/sign-out navigation must remain free to clear private state.
    return target.origin === current.origin && target.pathname !== current.pathname &&
      !/^\/(?:login|logout|register|auth)(?:\/|$)/.test(target.pathname);
  } catch {
    return false;
  }
}

type UnloadTarget = {
  addEventListener(type: "beforeunload", handler: (event: BeforeUnloadEvent) => void): void;
  removeEventListener(type: "beforeunload", handler: (event: BeforeUnloadEvent) => void): void;
};

export function installNoteBeforeUnloadGuard(isProtected: () => boolean, target: UnloadTarget = window): () => void {
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    // Other dirty editors may already have requested the single native prompt.
    if (event.defaultPrevented || !isProtected()) return;
    event.preventDefault();
    event.returnValue = "";
  };
  target.addEventListener("beforeunload", onBeforeUnload);
  return () => target.removeEventListener("beforeunload", onBeforeUnload);
}

export function installNoteNavigationGuard(isProtected: () => boolean, confirmLeave: () => boolean): () => void {
  const onClick = (event: MouseEvent) => {
    if (!isProtected() || !(event.target instanceof Element)) return;
    const anchor = event.target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (shouldGuardNotesLink(event, {
      href: anchor.href, target: anchor.target, download: anchor.hasAttribute("download"),
    }, window.location.href) && !confirmLeave()) event.preventDefault();
  };
  document.addEventListener("click", onClick, true);
  const cleanupUnload = installNoteBeforeUnloadGuard(isProtected);
  return () => {
    document.removeEventListener("click", onClick, true);
    cleanupUnload();
  };
}
