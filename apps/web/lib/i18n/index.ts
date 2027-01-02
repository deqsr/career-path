"use client";

import * as React from "react";
import { messages, type Locale, type MessageKey } from "./messages";

const STORAGE_KEY = "career-path-locale";
const LOCALE_EVENT = "career-path-locale-change";
let sessionLocale: Locale | undefined;

function getLocale(): Locale {
  if (sessionLocale) return sessionLocale;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "uk" || stored === "en") return stored;
  } catch {
    // Language selection still works when storage is unavailable.
  }
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "uk";
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      sessionLocale = undefined;
      callback();
    }
  };
  window.addEventListener(LOCALE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(LOCALE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function setLocale(locale: Locale) {
  sessionLocale = locale;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Retain the choice for this session.
  }
  window.dispatchEvent(new Event(LOCALE_EVENT));
}

/** Shared UI locale, with Ukrainian as the server/fallback default. */
export function useTranslation() {
  const locale = React.useSyncExternalStore(subscribe, getLocale, () => "uk" as Locale);
  const t = React.useCallback((key: MessageKey) => messages[locale][key], [locale]);
  return { t, locale, setLocale };
}
