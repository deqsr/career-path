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

export function installNoteNavigationGuard(isProtected: () => boolean, confirmLeave: () => boolean): () => void {
  const onClick = (event: MouseEvent) => {
    if (!isProtected() || !(event.target instanceof Element)) return;
    const anchor = event.target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (shouldGuardNotesLink(event, {
      href: anchor.href, target: anchor.target, download: anchor.hasAttribute("download"),
    }, window.location.href) && !confirmLeave()) event.preventDefault();
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!isProtected()) return;
    event.preventDefault();
    event.returnValue = "";
  };
  document.addEventListener("click", onClick, true);
  window.addEventListener("beforeunload", onBeforeUnload);
  return () => {
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("beforeunload", onBeforeUnload);
  };
}
