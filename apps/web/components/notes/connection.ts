"use client";

import { useSyncExternalStore } from "react";

export function isNotesOffline(): boolean {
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
export function useNotesOffline(): boolean {
  return useSyncExternalStore(subscribe, isNotesOffline, () => false);
}
