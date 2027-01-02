"use client";

import { useTranslation } from "@/lib/i18n";
import styles from "./publicEditorial.module.css";

export function PublicLanguageChoice() {
  const { locale, setLocale } = useTranslation();
  return <fieldset className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm" aria-label={locale === "en" ? "Page language" : "Мова сторінки"}>
    <legend className="sr-only">{locale === "en" ? "Page language" : "Мова сторінки"}</legend>
    <button type="button" lang="uk" aria-pressed={locale === "uk"} onClick={() => setLocale("uk")} className={`min-h-11 px-2 text-[0.8125rem] font-medium sm:px-3 ${styles.languageButton}`}>Українська</button>
    <button type="button" lang="en" aria-pressed={locale === "en"} onClick={() => setLocale("en")} className={`min-h-11 px-2 text-[0.8125rem] font-medium sm:px-3 ${styles.languageButton}`}>English</button>
  </fieldset>;
}
