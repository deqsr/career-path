"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import type { DailyPlan, RetentionMetrics } from "@/lib/types";

const copy = {
  uk: {
    label: "Майстерня рев’ю · Python", title: "AI пропонує код. Ти вирішуєш, чи приймати його.",
    brief: "Вимога магазину: доставка коштує 60 ₴, а для замовлень від 500 ₴ включно — безкоштовна.",
    proposal: "Приклад зміни для рев’ю", question: "За якої суми покупець заплатить зайві 60 ₴?",
    caught: "Знайдено зайві 60 ₴.", matches: "Для цієї суми код відповідає вимозі.",
    actual: "Код нарахує", expected: "За вимогою", fix: "Умова пропускає рівність. Запропонуй",
    ask: "Перевір іншу межу.", demo: "Тренувальний приклад, без балів.",
    planned: "Продовжити практику", review: "До повторення", roadmap: "Обрати практику",
    due: "На повторення:", independent: "Самостійно підтверджено:", none: "Підтверджених спроб ще немає.",
  },
  en: {
    label: "Code review lab · Python", title: "AI proposes the code. You decide whether it ships.",
    brief: "Shop requirement: delivery costs ₴60. Orders of ₴500 or more get free delivery.",
    proposal: "Example change for review", question: "Which order is overcharged by ₴60?",
    caught: "You caught a ₴60 overcharge.", matches: "The code meets the requirement for this order.",
    actual: "Code charges", expected: "Expected", fix: "The condition misses equality. Suggest",
    ask: "Try a different boundary.", demo: "Practice example. No mastery points.",
    planned: "Continue practice", review: "Start review", roadmap: "Choose a practice task",
    due: "Due for review:", independent: "Independently verified:", none: "No verified attempts yet.",
  },
} as const;

const totals = [499, 500, 501] as const;
const proposedFee = (total: number) => (total > 500 ? 0 : 60);
const requiredFee = (total: number) => (total >= 500 ? 0 : 60);

type Props = {
  plan: DailyPlan | null;
  metrics: RetentionMetrics | null;
  due: number | null | undefined;
  stale?: boolean;
};

export function ReviewSpotlight({ plan, metrics, due, stale = false }: Props) {
  const { locale } = useTranslation();
  const t = copy[locale];
  const [selected, choose] = useState<number | null>(null);
  const choiceGroup = useId();
  const resultId = useId();
  const caught = selected !== null && proposedFee(selected) !== requiredFee(selected);
  const firstTask = plan?.next_tasks[0];
  const reviewDue = due != null && due > 0;
  const href = reviewDue ? "/reviews" : firstTask ? `/tasks/${encodeURIComponent(firstTask.id)}` : "/roadmap";
  const nextLabel = reviewDue ? t.review : firstTask ? t.planned : t.roadmap;

  return (
    <section aria-labelledby="review-spotlight-title" className="min-w-0 overflow-hidden rounded-2xl bg-stone-950 text-white">
      <div className="grid min-w-0 gap-6 p-4 sm:p-7 lg:grid-cols-2 lg:gap-10 lg:p-9">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{t.label}</p>
          <h1 id="review-spotlight-title" className="mt-3 max-w-xl text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-stone-200">{t.brief}</p>
        </div>
        <div className="min-w-0 rounded-xl border border-stone-700 bg-stone-900 p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-300">{t.proposal}</p>
          <pre dir="ltr" className="mt-2 max-w-full whitespace-pre-wrap break-words text-sm leading-relaxed text-emerald-200 [overflow-wrap:anywhere]"><code>{"def shipping_fee(total):\n    return 0 if total > 500 else 60"}</code></pre>
          <fieldset className="mt-4 min-w-0 border-t border-stone-700 pt-3">
            <legend className="float-left w-full max-w-full break-words pb-2 text-sm font-semibold">{t.question}</legend>
            <div className="clear-both grid grid-cols-3 gap-2">
              {totals.map(total => (
                <label key={total} className="relative min-w-0 cursor-pointer">
                  <input type="radio" name={choiceGroup} value={total} checked={selected === total} onChange={() => choose(total)}
                    className="peer sr-only" aria-describedby={resultId} />
                  <span className="flex min-h-11 items-center justify-center rounded-lg border border-stone-500 bg-stone-800 px-1.5 text-center text-sm font-bold text-white hover:bg-stone-700 peer-checked:border-emerald-300 peer-checked:bg-emerald-300 peer-checked:text-stone-950 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white">
                    {total} ₴
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div id={resultId} role="status" aria-live="polite" aria-atomic="true" className="mt-3 min-w-0 break-words text-sm leading-relaxed">
            {selected !== null ? <>
              <p className="font-semibold">{selected} ₴ · {caught ? t.caught : t.matches}</p>
              <p className="text-stone-300">{t.actual}: {proposedFee(selected)} ₴ · {t.expected}: {requiredFee(selected)} ₴.</p>
              {caught ? <p>{t.fix} <code className="text-emerald-200">total &gt;= 500</code>.</p> : <p>{t.ask}</p>}
            </> : <p className="text-xs text-stone-400">{t.demo}</p>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-700 px-5 py-3 sm:px-7 lg:px-9">
        <span className="min-w-0 max-w-full break-words text-sm text-stone-300 [overflow-wrap:anywhere]">
          {reviewDue ? `${t.due} ${due}` : firstTask?.title ?? (metrics ? (metrics.sample_count ? `${t.independent} ${metrics.verified_independent}` : t.none) : t.demo)}
          {stale && (reviewDue || firstTask || metrics) && <span className="block text-xs text-amber-200">{locale === "en" ? "Previously loaded · freshness unconfirmed" : "Раніше завантажено · свіжість не підтверджено"}</span>}
        </span>
        <Link className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-2 text-sm font-semibold text-emerald-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2" href={href}>
          {nextLabel}<ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
