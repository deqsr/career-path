"use client";

import * as React from "react";

/** Titles only: draft text remains in the existing account-scoped editor. */
type DraftQuestion = { id: string; question: string };

export function DraftRecovery({ locale, count, questions, loading, offline, filtered, hasSearch, onOpen, onFindAll, onClearSearch }: {
  locale: "uk" | "en";
  count: number;
  questions: readonly DraftQuestion[];
  loading: boolean;
  offline: boolean;
  filtered: boolean;
  hasSearch: boolean;
  onOpen: (id: string) => void;
  onFindAll: () => void;
  onClearSearch: () => void;
}) {
  const headingId = React.useId();
  const [selectedId, setSelectedId] = React.useState("");
  if (!count) return null;
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const selected = questions.find(question => question.id === selectedId) ?? questions[0];
  const missing = Math.max(0, count - questions.length);

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3 border-t border-border pt-4">
      <div>
        <h2 id={headingId} className="text-base font-semibold tracking-tight text-text-primary">{t("Продовжіть свої чернетки", "Continue your drafts")}</h2>
        <p role="status" className="mt-1 text-sm tabular-nums text-text-secondary">
          {t("Чернетки відповідей:", "Draft answers:")} {count} · {questions.length} {t("у цих результатах", "in these results")}
        </p>
      </div>
      <p className="text-[13px] leading-relaxed text-text-secondary">{t(
        "Оберіть запитання, щоб повернутися до власної відповіді. Відкриття не запускає новий таймер, не відкриває еталон і не надсилає текст. Уже відкрита спроба зберігає свій стан.",
        "Choose a question to return to your own answer. Opening does not start a new timer, reveal the reference or send your text. An already open attempt retains its state.",
      )}</p>
      {selected && <div className="min-w-0 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="block min-w-0 flex-1 space-y-1 text-sm font-medium text-text-primary">
          <span>{t("Запитання з чернеткою", "Question with a draft")}</span>
          <select value={selected.id} onChange={event => setSelectedId(event.target.value)}
            className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus">
            {questions.map(question => <option key={question.id} value={question.id}>{question.question}</option>)}
          </select>
        </label>
        <button type="button" disabled={loading} onClick={() => onOpen(selected.id)}
          className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
          {t("Відкрити обрану чернетку", "Open selected draft")}
        </button>
      </div>}
      {missing > 0 && (
        <div className="space-y-2 rounded-md border-l-2 border-amber-500 bg-amber-50 p-3">
          <p className="text-sm text-amber-950">{t("Частину чернеток відфільтровано або їхні запитання не завантажені:", "Drafts filtered out or not currently loaded:")} {missing}. {t("Їхній текст не видалено.", "Their text has not been deleted.")}</p>
          {filtered && !offline && <button type="button" disabled={loading} onClick={onFindAll}
            className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold text-amber-950 focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
            {t("Знайти чернетки в усіх темах", "Find drafts across all topics")}
          </button>}
          {offline && hasSearch && <button type="button" onClick={onClearSearch}
            className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold text-amber-950 focus-visible:ring-2 focus-visible:ring-primary-focus">
            {t("Очистити пошук у завантажених запитаннях", "Clear search in loaded questions")}
          </button>}
          {offline && <p className="text-[13px] leading-relaxed text-amber-950">{t("Інші теми можна завантажити після відновлення зв’язку.", "Other topics can be loaded after reconnecting.")}</p>}
        </div>
      )}
    </section>
  );
}
