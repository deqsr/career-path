"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is not evidence of fresh learning state.
export function isCurrentOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}
function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}
export function useCurrentOffline(): boolean {
  return useSyncExternalStore(subscribe, isCurrentOffline, () => false);
}
