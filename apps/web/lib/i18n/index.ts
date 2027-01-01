"use client";

import * as React from "react";
import { messages, type Locale, type MessageKey } from "./messages";

/** Ukrainian is the default; English is picked from the browser language. */
export function useTranslation() {
  const [locale, setLocale] = React.useState<Locale>("uk");

  React.useEffect(() => {
    if (navigator.language.toLowerCase().startsWith("en")) setLocale("en");
  }, []);

  const t = React.useCallback((key: MessageKey) => messages[locale][key], [locale]);
  return { t, locale };
}
