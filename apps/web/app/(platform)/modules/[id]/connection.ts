"use client";

import { useSyncExternalStore } from "react";

// Local browser connectivity does not establish server readiness.
export function isModuleOffline(): boolean {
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
export function useModuleOffline(): boolean {
  return useSyncExternalStore(subscribe, isModuleOffline, () => false);
}
