"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is a local signal, not provider health.
export function isDrawerOffline(): boolean {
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
export function useDrawerOffline(): boolean {
  return useSyncExternalStore(subscribe, isDrawerOffline, () => false);
}
