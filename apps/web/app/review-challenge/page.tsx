"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { PublicLanguageChoice } from "../PublicLanguageChoice";
import { challenges, choiceFeedback } from "./cases";

export default function ReviewChallengePage() {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const [choices, setChoices] = useState<Record<string, number>>({});
  return <main className="min-h-screen bg-stone-50 p-4 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-2xl border border-indigo-200 bg-white p-5">
        <div className="flex flex-wrap justify-between items-center gap-2"><Link href="/" className="text-sm text-indigo-700 underline inline-flex min-h-11 items-center">{t("Back to Career Path", "До Career Path")}</Link><PublicLanguageChoice /></div>
        <h1 className="text-3xl font-bold text-stone-900">{t("AI says the tests passed. What would you check?", "AI каже, що тести пройшли. Що перевіриш?")}</h1>
        <p className="mt-3 text-stone-700">{t("Try three short examples of missing evidence. Choose a check before shipping.", "Спробуй три короткі приклади браку доказів. Обери перевірку перед випуском.")}</p>
        <p className="mt-2 text-sm text-stone-500">{t("Synthetic teaching examples only. No code execution, AI requests, score or knowledge assessment.", "Лише навчальні приклади. Без запуску коду, запитів до AI, балів чи оцінки знань.")}</p>
      </header>
      {challenges[locale].map((c, index) => {
        const choice = choices[c.id] ?? null;
        const feedback = choiceFeedback(c, choice);
        return <section key={c.id} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <h2 className="text-xl font-bold">{index + 1}. {c.title}</h2>
          <p className="text-sm text-stone-700"><strong>{t("Requirement:", "Вимога:")}</strong> {c.goal}</p>
          <p className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-800">{c.observation}</p>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold">{t("Which check closes the evidence gap?", "Яка перевірка заповнить прогалину в доказах?")}</legend>
            {c.choices.map((label, i) => <label key={i} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-stone-300 p-3 text-sm has-[:checked]:border-indigo-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-600">
              <input type="radio" name={c.id} checked={choice === i} onChange={() => setChoices(previous => ({ ...previous, [c.id]: i }))} className="size-5 shrink-0 accent-indigo-700" />
              <span>{label}</span>
            </label>)}
          </fieldset>
          <div role="status" aria-atomic="true" className="text-sm">
            {feedback !== "missing" && <div className={feedback === "better" ? "rounded-lg bg-emerald-50 p-3 text-emerald-900" : "rounded-lg bg-amber-50 p-3 text-amber-900"}>
              <strong>{feedback === "better" ? t("That addresses this gap.", "Це закриває цю прогалину.") : t("That leaves the key gap open.", "Ключова прогалина залишається.")}</strong> {c.explanation}
            </div>}
          </div>
        </section>;
      })}
      <section className="rounded-2xl bg-indigo-50 p-5 space-y-3">
        <p className="text-stone-800">{t("A green test is only a claim about what was tested. Learn to write requirements, read AI changes and document your own verification.", "Зелений тест свідчить лише про те, що перевірили. Навчися формулювати вимоги, читати зміни AI та фіксувати власні перевірки.")}</p>
        <Link href="/register" className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-4 text-white font-semibold">{t("Start learning", "Почати навчання")}</Link>
        <button type="button" onClick={() => setChoices({})} className="ml-3 min-h-11 text-indigo-700 underline">{t("Reset choices", "Скинути відповіді")}</button>
      </section>
    </div>
  </main>;
}
