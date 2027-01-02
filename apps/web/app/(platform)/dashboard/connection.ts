"use client";

import { useSyncExternalStore } from "react";

// Local browser connectivity does not establish server readiness.
export function isDashboardOffline(): boolean {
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
export function useDashboardOffline(): boolean {
  return useSyncExternalStore(subscribe, isDashboardOffline, () => false);
}
