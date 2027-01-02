"use client";

import { useSyncExternalStore } from "react";

// A browser connection signal does not establish provider availability.
export function isSettingsOffline(): boolean {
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
export function useSettingsOffline(): boolean {
  return useSyncExternalStore(subscribe, isSettingsOffline, () => false);
}
