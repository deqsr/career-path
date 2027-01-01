"use client";

import { useTranslation } from "@/lib/i18n";

export function LanguageSelector() {
  const { t, locale, setLocale } = useTranslation();
  return (
    <label className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-stone-700">
      {t("language.label")}
      <select
        className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-stone-900"
        value={locale}
        onChange={(event) => setLocale(event.target.value === "en" ? "en" : "uk")}
      >
        <option value="uk" lang="uk">Українська</option>
        <option value="en" lang="en">English</option>
      </select>
    </label>
  );
}
