"use client";

import { useSyncExternalStore } from "react";

// Local connectivity is not evidence of API or provider readiness.
export function isProfileOffline(): boolean {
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
export function useProfileOffline(): boolean {
  return useSyncExternalStore(subscribe, isProfileOffline, () => false);
}
