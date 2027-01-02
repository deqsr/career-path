"use client";

import { useEffect } from "react";
import { useTranslation } from "@/lib/i18n";

export function LocaleDocument() {
  const { locale } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
