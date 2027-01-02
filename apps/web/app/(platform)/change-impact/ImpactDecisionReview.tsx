"use client";

import { useId, useState } from "react";
import type { ImpactDecision } from "./cases";

export function ImpactDecisionReview({ decision, english }: { decision: ImpactDecision; english: boolean }) {
  const t = (en: string, uk: string) => english ? en : uk;
  const [selection, setSelection] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const group = useId();
  const selected = decision.options.find(option => option.id === selection);
  const reference = decision.options.find(option => option.id === decision.correctId);
  const matches = selected?.id === decision.correctId;

  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 sm:p-4" aria-labelledby={group + "-title"}>
      <h3 id={group + "-title"} className="font-semibold text-stone-900">{t("Coordinator's next decision", "Наступне рішення координатора")}</h3>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-stone-800">{decision.prompt}</legend>
        {decision.options.map(option => <label key={option.id} className="flex min-h-11 min-w-0 items-start gap-2 rounded-lg border border-stone-200 bg-white p-3 text-sm">
          <input
            type="radio"
            name={group}
            className="mt-0.5 size-4 shrink-0 accent-indigo-700"
            checked={selection === option.id}
            onChange={() => { setSelection(option.id); setReviewed(false); }}
          />
          <span className="min-w-0 break-words">{option.label}</span>
        </label>)}
      </fieldset>
      <button type="button" disabled={!selected} onClick={() => setReviewed(true)} className="min-h-11 rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
        {t("Review my decision", "Перевірити моє рішення")}
      </button>
      {reviewed && selected && <div role="status" aria-atomic="true" className="space-y-2 rounded-lg border border-stone-200 bg-white p-3 text-sm text-stone-700">
        <p className="font-semibold text-stone-900">{matches ? t("Fits the stated constraints.", "Відповідає заданим умовам.") : t("Does not resolve the stated conflict.", "Не вирішує заданий конфлікт.")}</p>
        <p>{selected.why}</p>
        {!matches && reference && <p><strong>{t("Authored reference action:", "Навчальна еталонна дія:")}</strong> {reference.label}</p>}
        <p className="text-xs text-stone-600">{t("This is a fixed scenario explanation, not an AI review, test result, or approval to ship.", "Це фіксоване пояснення випадку, а не рев’ю AI, результат тесту чи дозвіл на реліз.")}</p>
      </div>}
    </section>
  );
}
