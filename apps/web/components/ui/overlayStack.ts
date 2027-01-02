"use client";

type Overlay = {
  root: HTMLElement;
  panel: HTMLElement;
  onEscape: () => void;
  initialFocus?: () => HTMLElement | null;
};

type Entry = Overlay & { opener: HTMLElement | null };
const overlays: Entry[] = [];
const changedInert = new Map<HTMLElement, boolean>();
let previousOverflow: string | null = null;

const top = () => overlays.at(-1);

function restoreIsolation() {
  for (const [element, inert] of changedInert) element.inert = inert;
  changedInert.clear();
}

function isolateTop() {
  restoreIsolation();
  const current = top();
  if (!current) return;
  // Isolate sibling branches up to the body, not the active overlay's ancestors.
  for (let branch: HTMLElement | null = current.root; branch?.parentElement; branch = branch.parentElement) {
    const parent: HTMLElement = branch.parentElement;
    for (const sibling of Array.from(parent.children)) {
      if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
      changedInert.set(sibling, sibling.inert);
      sibling.inert = true;
    }
    if (parent === document.body) break;
  }
}

function canFocus(element: HTMLElement | null | undefined): element is HTMLElement {
  return !!element?.isConnected && !element.closest("[inert]") && !element.matches(":disabled") && element.getClientRects().length > 0;
}

function focusables(panel: HTMLElement) {
  const elements = Array.from(panel.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [contenteditable="true"], [tabindex]'
  )).filter(element => element.tabIndex >= 0 && canFocus(element));
  const radios = elements.filter((element): element is HTMLInputElement => element instanceof HTMLInputElement && element.type === "radio" && !!element.name);
  return elements.filter(element => {
    if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) return true;
    const group = radios.filter(radio => radio.name === element.name && radio.form === element.form);
    return element === (group.find(radio => radio.checked) ?? group[0]);
  });
}

function focusEntry(entry: Entry) {
  const preferred = entry.initialFocus?.();
  (canFocus(preferred) ? preferred : focusables(entry.panel)[0] ?? entry.panel).focus({ preventScroll: true });
}

function keydown(event: KeyboardEvent) {
  const entry = top();
  if (!entry || event.defaultPrevented) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    entry.onEscape();
    return;
  }
  if (event.key !== "Tab") return;
  const items = focusables(entry.panel);
  const active = document.activeElement;
  const index = items.indexOf(active as HTMLElement);
  if (!items.length) {
    event.preventDefault();
    entry.panel.focus({ preventScroll: true });
    return;
  }
  if (index >= 0) {
    if ((!event.shiftKey && index < items.length - 1) || (event.shiftKey && index > 0)) return;
    event.preventDefault();
    (event.shiftKey ? items.at(-1)! : items[0]).focus();
    return;
  }
  // A programmatically focused heading may be between controls.
  const inside = active instanceof HTMLElement && entry.panel.contains(active);
  const ordered = event.shiftKey ? [...items].reverse() : items;
  const target = inside ? ordered.find(element => Boolean(active.compareDocumentPosition(element) &
    (event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING))) : undefined;
  event.preventDefault();
  (target ?? ordered[0]).focus();
}

/** Register only an open overlay. The last owner gets Escape, focus and isolation. */
export function registerOverlay(overlay: Overlay): () => void {
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const entry: Entry = { ...overlay, opener };
  if (!overlays.length) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", keydown);
  }
  overlays.push(entry);
  isolateTop();
  focusEntry(entry);
  let registered = true;
  return () => {
    if (!registered) return;
    registered = false;
    const wasTop = top() === entry;
    const index = overlays.indexOf(entry);
    if (index >= 0) overlays.splice(index, 1);
    // A lower overlay may disappear while a nested overlay is still open.
    for (const remaining of overlays) {
      if (remaining.opener && entry.root.contains(remaining.opener)) remaining.opener = entry.opener;
    }
    isolateTop();
    if (!overlays.length) {
      document.removeEventListener("keydown", keydown);
      document.body.style.overflow = previousOverflow ?? "";
      previousOverflow = null;
    }
    if (!wasTop) return;
    const current = top();
    if (canFocus(entry.opener) && (!current || current.panel.contains(entry.opener))) entry.opener.focus({ preventScroll: true });
    else if (current) focusEntry(current);
  };
}
