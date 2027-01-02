"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity does not confirm API readiness.
export function isInterviewOffline(): boolean {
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
export function useInterviewOffline(): boolean {
  return useSyncExternalStore(subscribe, isInterviewOffline, () => false);
}
