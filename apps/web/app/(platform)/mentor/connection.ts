"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is a local signal, not a provider or server check.
export function isMentorOffline(): boolean {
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
export function useMentorOffline(): boolean {
  return useSyncExternalStore(subscribe, isMentorOffline, () => false);
}
