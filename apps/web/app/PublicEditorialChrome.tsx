"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { PublicLanguageChoice } from "./PublicLanguageChoice";
import styles from "./publicEditorial.module.css";

export function PublicEditorialHeader({ auth = false }: { auth?: boolean }) {
  const { locale } = useTranslation();
  const english = locale === "en";
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 sm:px-8">
        <Link href="/" aria-label={english ? "Career Path home" : "Головна Career Path"} className={`inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-sm ${styles.brand}`}>
          <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-[6px] text-sm font-semibold tracking-tight ${styles.mark}`}>CP</span>
          <span aria-hidden="true" className="whitespace-nowrap text-[1.125rem] font-semibold tracking-[-0.04em]">career/path</span>
        </Link>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
          <PublicLanguageChoice />
          {!auth && <nav aria-label={english ? "Account" : "Обліковий запис"} className="flex min-w-0 flex-wrap items-center gap-2 border-l border-border pl-2 sm:gap-3 sm:pl-4">
            <Link href="/login" className={`inline-flex min-h-11 items-center px-2 text-sm font-medium sm:px-3 ${styles.link}`}>{english ? "Sign in" : "Увійти"}</Link>
            <Link href="/register" className={`inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold sm:px-4 ${styles.primary}`}>{english ? "Register" : "Реєстрація"}</Link>
          </nav>}
        </div>
      </div>
    </header>
  );
}

export function PublicAuthContext() {
  const { locale } = useTranslation();
  const english = locale === "en";
  return (
    <aside className="hidden min-w-0 self-start pr-10 lg:block">
      <p className={styles.eyebrow}>{english ? "Python Backend · Open source · Alpha" : "Python Backend · Відкритий код · Alpha"}</p>
      <p className="mt-5 max-w-[550px] text-5xl font-semibold leading-[1.08] tracking-[-0.045em] [overflow-wrap:anywhere]">
        {english ? "AI writes code." : "AI пише код."}{" "}
        <span className={`block ${styles.accent}`}>{english ? "You decide whether it is safe to ship." : "Ти вирішуєш, чи можна його випускати."}</span>
      </p>
      <div className="mt-8 max-w-[430px] border-t border-border pt-5">
        <p className="text-[1.05rem] leading-relaxed text-text-secondary">{english ? "Learn to specify tasks for AI, read changes, spot errors and verify results — not just copy answers." : "Навчися ставити задачі AI, читати зміни, знаходити помилки та перевіряти результат — не просто копіювати відповіді."}</p>
        <p className="mt-4 text-sm text-text-muted">{english ? "AI setup is optional. You can read lessons and start practice now." : "Налаштування ШІ необов’язкове. Починайте читати уроки та практикуватися зараз."}</p>
      </div>
    </aside>
  );
}
