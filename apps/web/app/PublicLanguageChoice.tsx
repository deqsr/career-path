"use client";

import { useTranslation } from "@/lib/i18n";

export function PublicLanguageChoice() {
  const { locale, setLocale } = useTranslation();
  return <fieldset className="flex min-w-0 flex-wrap items-center gap-1 text-sm" aria-label={locale === "en" ? "Page language" : "Мова сторінки"}>
    <legend className="sr-only">{locale === "en" ? "Page language" : "Мова сторінки"}</legend>
    <button type="button" lang="uk" aria-pressed={locale === "uk"} onClick={() => setLocale("uk")} className="min-h-11 rounded-md px-3 font-medium text-stone-700 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-900 focus-visible:ring-2 focus-visible:ring-indigo-600">Українська</button>
    <button type="button" lang="en" aria-pressed={locale === "en"} onClick={() => setLocale("en")} className="min-h-11 rounded-md px-3 font-medium text-stone-700 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-900 focus-visible:ring-2 focus-visible:ring-indigo-600">English</button>
  </fieldset>;
}
