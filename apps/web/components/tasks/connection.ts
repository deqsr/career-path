"use client";

import { useSyncExternalStore } from "react";

// The browser's connection signal does not establish API or sandbox health.
export function isTaskOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}
function subscribe(callback: () => void) {
  window.addEventListener("offline", callback);
  window.addEventListener("online", callback);
  return () => {
    window.removeEventListener("offline", callback);
    window.removeEventListener("online", callback);
  };
}
export function useTaskOffline(): boolean {
  return useSyncExternalStore(subscribe, isTaskOffline, () => false);
}
