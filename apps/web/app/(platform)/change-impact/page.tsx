"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { cases, surfaceFeedback } from "./cases";
import { ImpactDecisionReview } from "./ImpactDecisionReview";

export default function ChangeImpactPage() {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  return <section aria-labelledby="change-impact-title" className="mx-auto max-w-4xl min-w-0 space-y-5">
    <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5">
      <h1 id="change-impact-title" className="text-3xl font-bold text-stone-900">{t("Read the impact of an AI change", "Зрозумій вплив змін AI")}</h1>
      <p className="mt-2 text-stone-700">{t("Before accepting a change, trace the data path. Choose which surfaces need review — not necessarily edits.", "Перед прийняттям змін простеж шлях даних. Обери поверхні, які потрібно перевірити — не обов’язково змінити.")}</p>
      <p className="mt-2 text-sm text-stone-600">{t("Fixed synthetic architectures. The explanations follow only the given constraints, not a scan of your code. No AI, code execution, score or approval.", "Фіксовані навчальні архітектури. Пояснення ґрунтуються лише на заданих умовах, а не на аналізі вашого коду. Без AI, запуску коду, балів чи схвалення.")}</p>
      <Link href="/ai-workbench" className="inline-flex min-h-11 items-center text-indigo-700 underline">{t("Back to AI workbench", "До майстерні AI")}</Link>
    </header>
    {cases[locale].map((scenario, index) => {
      const choices = selected[scenario.id] ?? [];
      return <section key={scenario.id} className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-6 space-y-4">
        <h2 className="text-xl font-bold">{index+1}. {scenario.title}</h2>
        <p className="text-sm text-stone-700"><strong>{t("Change request:", "Запит на зміну:")}</strong> {scenario.request}</p>
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
          <p className="font-semibold text-sm">{t("Stated data path", "Заданий шлях даних")}</p>
          <ol className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center">
            {scenario.flow.map((node, i) => <li key={i} className="flex min-w-0 items-center gap-2 text-sm">{i > 0 && <span aria-hidden="true" className="text-indigo-600">→</span>}<span className="rounded-lg border border-stone-200 bg-white p-2 [overflow-wrap:anywhere]">{node}</span></li>)}
          </ol>
          <p className="mt-3 text-sm text-stone-700"><strong>{t("Constraint:", "Умова:")}</strong> {scenario.constraint}</p>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-2 font-semibold">{t("What needs review or an invariant check?", "Що потребує огляду чи перевірки незмінної умови?")}</legend>
          {scenario.surfaces.map(surface => {
            const checked = choices.includes(surface.id);
            const feedback = surfaceFeedback(surface, checked);
            return <div key={surface.id} className="rounded-lg border border-stone-200">
              <label className="flex min-h-12 items-start gap-3 p-3 cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-600">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-indigo-700" checked={checked} onChange={e => { setSelected(previous => ({ ...previous, [scenario.id]: e.target.checked ? [...(previous[scenario.id] ?? []), surface.id] : (previous[scenario.id] ?? []).filter(id => id !== surface.id) })); setRevealed(previous => ({ ...previous, [scenario.id]: false })); }} />
                <span className="min-w-0"><strong className="block text-sm">{surface.label}</strong><span className="text-xs text-stone-600">{surface.detail}</span></span>
              </label>
              {revealed[scenario.id] && <p className="px-3 pb-3 text-sm text-stone-700">
                <strong>{feedback === "included" ? t("Relevant to review:", "Варто перевірити:") : feedback === "missed" ? t("Consider this missing check:", "Врахуйте пропущену перевірку:") : feedback === "unnecessary" ? t("No direct edit indicated:", "Пряма правка не випливає:") : t("Not directly affected:", "Без прямого впливу:")}</strong> {surface.why}
              </p>}
            </div>;
          })}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setRevealed(previous => ({ ...previous, [scenario.id]: true }))} className="min-h-11 rounded-lg bg-indigo-700 px-4 text-white font-semibold">{t("Compare with the stated architecture", "Зіставити із заданою архітектурою")}</button>
          <button type="button" onClick={() => { setSelected(previous => ({ ...previous, [scenario.id]: [] })); setRevealed(previous => ({ ...previous, [scenario.id]: false })); }} className="min-h-11 text-indigo-700 underline">{t("Reset choices", "Скинути вибір")}</button>
        </div>
        <p role="status" aria-atomic="true" className="text-sm text-stone-600">{revealed[scenario.id] ? t("Explanations are shown above. In real work, inspect the actual dependency graph and test evidence before deciding.", "Пояснення показано вище. У реальній роботі перевірте фактичні залежності й докази тестів перед рішенням.") : ""}</p>
        {revealed[scenario.id] && scenario.decision && <ImpactDecisionReview decision={scenario.decision} english={locale === "en"} />}
      </section>;
    })}
  </section>;
}
