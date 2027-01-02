"use client";

import { useId, useState } from "react";
import { useTranslation } from "@/lib/i18n";

const copy = {
  uk: {
    label: "Майстерня рев’ю · Python", title: "AI пропонує код. Ти вирішуєш, чи приймати його.",
    brief: "Вимога магазину: доставка коштує 60 ₴, а для замовлень від 500 ₴ включно — безкоштовна.",
    proposal: "Приклад зміни для рев’ю", question: "За якої суми покупець заплатить зайві 60 ₴?",
    caught: "Знайдено зайві 60 ₴.", matches: "Для цієї суми код відповідає вимозі.",
    actual: "Код нарахує", expected: "За вимогою", fix: "Умова пропускає рівність. Запропонуй",
    ask: "Перевір іншу межу.", demo: "Тренувальний приклад, без балів.",
  },
  en: {
    label: "Code review lab · Python", title: "AI proposes the code. You decide whether it ships.",
    brief: "Shop requirement: delivery costs ₴60. Orders of ₴500 or more get free delivery.",
    proposal: "Example change for review", question: "Which order is overcharged by ₴60?",
    caught: "You caught a ₴60 overcharge.", matches: "The code meets the requirement for this order.",
    actual: "Code charges", expected: "Expected", fix: "The condition misses equality. Suggest",
    ask: "Try a different boundary.", demo: "Practice example. No mastery points.",
  },
} as const;

const totals = [499, 500, 501] as const;
const proposedFee = (total: number) => (total > 500 ? 0 : 60);
const requiredFee = (total: number) => (total >= 500 ? 0 : 60);

export function ReviewSpotlight() {
  const { locale } = useTranslation();
  const t = copy[locale];
  const [selected, choose] = useState<number | null>(null);
  const choiceGroup = useId();
  const resultId = useId();
  const caught = selected !== null && proposedFee(selected) !== requiredFee(selected);
  return (
    <section aria-labelledby="review-spotlight-title" className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface-raised">
      <div className="grid min-w-0 gap-5 p-4 sm:p-6 lg:grid-cols-2 lg:gap-8">
        <div className="min-w-0">
          <p className="font-mono text-xs tracking-wide text-primary-ink">{t.label}</p>
          <h2 id="review-spotlight-title" className="mt-2 max-w-xl text-2xl font-semibold leading-tight">{t.title}</h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-text-secondary">{t.brief}</p>
        </div>
        <div className="min-w-0 border-l-0 lg:border-l lg:border-border lg:pl-6">
          <p className="text-xs font-medium text-text-secondary">{t.proposal}</p>
          <pre dir="ltr" className="mt-2 max-w-full overflow-x-auto rounded-md bg-stone-950 p-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-emerald-200 [overflow-wrap:anywhere]"><code>{"def shipping_fee(total):\n    return 0 if total > 500 else 60"}</code></pre>
          <fieldset className="mt-4 min-w-0">
            <legend className="float-left w-full max-w-full break-words pb-2 text-sm font-semibold">{t.question}</legend>
            <div className="clear-both grid grid-cols-3 gap-2">
              {totals.map(total => (
                <label key={total} className="relative min-w-0 cursor-pointer">
                  <input type="radio" name={choiceGroup} value={total} checked={selected === total} onChange={() => choose(total)}
                    className="peer sr-only" aria-describedby={resultId} />
                  <span className="flex min-h-11 items-center justify-center rounded-md border border-control-border px-1.5 text-center text-sm font-semibold text-text-primary hover:bg-surface-alt peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-focus">
                    {total} ₴
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div id={resultId} role="status" aria-live="polite" aria-atomic="true" className="mt-3 min-w-0 break-words text-sm leading-relaxed">
            {selected !== null ? <>
              <p className="font-semibold">{selected} ₴ · {caught ? t.caught : t.matches}</p>
              <p className="text-text-secondary">{t.actual}: {proposedFee(selected)} ₴ · {t.expected}: {requiredFee(selected)} ₴.</p>
              {caught ? <p>{t.fix} <code className="text-primary-ink">total &gt;= 500</code>.</p> : <p>{t.ask}</p>}
            </> : null}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-text-secondary">{t.demo}</p>
        </div>
      </div>
    </section>
  );
}
