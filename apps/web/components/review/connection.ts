"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is only a local signal, not an API health check.
export function isBrowserOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function subscribe(listener: () => void) {
  window.addEventListener("offline", listener);
  window.addEventListener("online", listener);
  return () => {
    window.removeEventListener("offline", listener);
    window.removeEventListener("online", listener);
  };
}

export function useReviewOffline(): boolean {
  return useSyncExternalStore(subscribe, isBrowserOffline, () => false);
}
