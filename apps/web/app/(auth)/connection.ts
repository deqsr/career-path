"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is a local signal, not an authentication result.
export function isAuthOffline(): boolean {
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
export function useAuthOffline(): boolean {
  return useSyncExternalStore(subscribe, isAuthOffline, () => false);
}
