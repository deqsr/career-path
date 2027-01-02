"use client";

import { useSyncExternalStore } from "react";

// Browser connectivity is not evidence of practice availability.
export function isReinforcementOffline(): boolean {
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
export function useReinforcementOffline(): boolean {
  return useSyncExternalStore(subscribe, isReinforcementOffline, () => false);
}
