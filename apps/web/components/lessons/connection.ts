"use client";

import { useSyncExternalStore } from "react";

// A browser signal is not evidence that the server or runner is reachable.
export function isLessonOffline(): boolean {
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
export function useLessonOffline(): boolean {
  return useSyncExternalStore(subscribe, isLessonOffline, () => false);
}
