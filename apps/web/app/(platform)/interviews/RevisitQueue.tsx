"use client";

import * as React from "react";

type Revisit = {
  id: string;
  question: string;
  rating: number;
  continuing: boolean;
  busy: boolean;
};

export function RevisitQueue({ locale, ratedCount, revisitCount, questions, filtered, offline, loading, onOpen, onFindAll }: {
  locale: "uk" | "en";
  ratedCount: number;
  revisitCount: number;
  questions: readonly Revisit[];
  filtered: boolean;
  offline: boolean;
  loading: boolean;
  onOpen: (id: string) => void;
  onFindAll: () => void;
}) {
  const headingId = React.useId();
  const [choiceId, setChoiceId] = React.useState("");
  if (!ratedCount) return null;
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const current = questions.find(q => q.id === choiceId) ?? questions[0];
  const missing = Math.max(0, revisitCount - questions.length);

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3 border-t border-border pt-4">
      <h2 id={headingId} className="text-base font-semibold tracking-tight text-text-primary">{tr("Повторіть за власними самооцінками", "Revisit from your own ratings")}</h2>
      <p className="text-[13px] leading-relaxed text-text-secondary">{tr(
        "Лише останні підтверджені записи самооцінки за цей візит. 0–1 — особисте нагадування повторити, не перевірена слабкість; вищі оцінки не підтверджують навичку. Початок повтору не змінює нагадування, доки ви не запишете нову самооцінку.",
        "Only the last acknowledged self-ratings from this visit. A 0–1 is your own reminder to revisit, not a verified weakness; higher ratings do not demonstrate mastery. Retrying does not remove the reminder until you record another self-rating.",
      )}</p>
      {revisitCount === 0 ? <p role="status" className="text-sm tabular-nums text-text-secondary">{tr("За цей візит немає самооцінок 0–1 для повторення.", "No 0–1 self-ratings to revisit in this visit.")}</p> : <>
        <p role="status" className="text-sm tabular-nums text-text-secondary">
          {tr("Для повторення:", "To revisit:")} {revisitCount} · {questions.length} {tr("у цих результатах", "in these results")} · {missing} {tr("поза цими результатами", "outside these results")}
        </p>
        {current && <div className="min-w-0 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 space-y-1 text-sm font-medium text-text-primary">
            <span>{tr("Оберіть запитання · остання самооцінка", "Choose question · last self-rating")}</span>
            <select value={current.id} onChange={event => setChoiceId(event.target.value)}
              className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus">
              {questions.map(q => <option value={q.id} key={q.id}>{q.rating}/3 · {q.question}</option>)}
            </select>
          </label>
          <button type="button" disabled={loading || current.busy} onClick={() => onOpen(current.id)}
            className="min-h-11 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
            {current.continuing ? tr("Продовжити поточну спробу", "Continue current attempt") : tr("Почати повтор · 2 хв", "Start retry · 2 min")}
          </button>
        </div>}
        {missing > 0 && <div className="space-y-2 rounded-md border-l-2 border-amber-500 bg-amber-50 p-3 text-sm text-amber-950">
          <p>{tr("Деякі запитання відфільтровано або не завантажено. Їхні нагадування не видалено.", "Some questions are filtered out or not loaded. Their reminders have not been removed.")}</p>
          {filtered && !offline && <button type="button" disabled={loading} onClick={onFindAll}
            className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
            {tr("Знайти оцінені запитання в усіх темах", "Find rated questions across topics")}
          </button>}
          {offline && <p className="text-[13px] leading-relaxed">{tr("Інші теми можна завантажити після відновлення зв’язку.", "Load other topics after reconnecting.")}</p>}
        </div>}
      </>}
    </section>
  );
}
