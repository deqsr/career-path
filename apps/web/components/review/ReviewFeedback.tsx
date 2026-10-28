"use client";

import { useState } from "react";
import Link from "next/link";
import type { RetentionFeedback } from "@/lib/types";

type Decision = "met" | "partial" | "missed";

export function ReviewFeedback({ result, busy, onNext, onSelfCheck, onRecheck, onDispute, onReevaluate, onEffortChange }: {
  result: RetentionFeedback; busy: boolean; onNext: () => void;
  onSelfCheck: (decisions: { criterion_id: string; status: Decision }[]) => void;
  onRecheck: () => void;
  onDispute: (reason: string) => void;
  onReevaluate: () => void;
  onEffortChange: (value: "hard" | "good" | "easy") => void;
}) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [disputeReason, setDisputeReason] = useState("");
  const canSelfCheck = result.item_kind === "short_answer" && result.evaluation_status === "unavailable" && result.rubric.length > 0 &&
    result.rubric.every((criterion) => !!decisions[criterion.criterion_id]);
  const labels: Record<string, string> = {
    correct: "Правильно", partial: "Частково", incorrect: "Поки не вийшло",
    unavailable: "Перевірка недоступна", skipped: "Пропущено", disputed: "Оцінку оскаржено",
  };
  const selfChecked = result.evaluation_method === "self_check";
  const success = result.evaluation_status === "correct" && !selfChecked;
  const outcomeLabel = selfChecked ? {
    correct: "Самоперевірка: відповідає критеріям",
    partial: "Самоперевірка: частково",
    incorrect: "Самоперевірка: потрібне повторення",
  }[result.evaluation_status] ?? "Самоперевірка збережена" :
    labels[result.evaluation_status] ?? result.evaluation_status;
  return (
    <section className="space-y-6 rounded-[28px] border border-stone-200 bg-white p-5 shadow-[0_16px_48px_-28px_rgba(28,25,23,0.35)] sm:p-8" aria-live="polite">
      <div className={`rounded-2xl border p-4 sm:p-5 ${success ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
        <p className={`text-xs font-bold uppercase tracking-[0.14em] ${success ? "text-emerald-700" : "text-amber-700"}`}>Результат</p>
        <h2 className="mt-1 text-xl font-bold text-stone-950 sm:text-2xl">{outcomeLabel}</h2>
        {result.feedback && <p className="mt-2 text-sm text-stone-700 sm:text-base">{result.feedback}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
      {result.answer_payload && (
        <div className="min-w-0"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">Ваша відповідь</h3>
          <pre className="min-h-14 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-900">
            {"text" in result.answer_payload ? result.answer_payload.text :
              "stdout" in result.answer_payload ? result.answer_payload.stdout :
                "code" in result.answer_payload ? result.answer_payload.code :
                  "option_id" in result.answer_payload ? result.selected_option_text ?? "Обраний варіант недоступний" : "Немає виводу"}
          </pre>
        </div>
      )}
      {result.reference_answer && (
        <div className="min-w-0"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">Еталон</h3>
          <pre className="min-h-14 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-900">{result.reference_answer}</pre>
        </div>
      )}
      </div>
      {result.explanation && <p className="rounded-xl border-l-4 border-indigo-400 bg-indigo-50/60 p-4 text-sm leading-relaxed text-stone-700">{result.explanation}</p>}
      {result.effort_editable && <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:p-5">
        <p className="mb-3 text-sm font-semibold text-stone-800">Наскільки складно було пригадати?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Складність пригадування після відповіді">
          {([['hard', 'Складно'], ['good', 'Звично'], ['easy', 'Легко']] as const).map(([value, label]) =>
            <button key={value} type="button" onClick={() => onEffortChange(value)} disabled={busy}
              aria-pressed={result.effort === value}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${result.effort === value
                ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-stone-200 bg-white text-stone-700 hover:border-indigo-300"}`}>
              {label}
            </button>)}
        </div>
        <p className="mt-2 text-xs text-stone-600">Складність впливає на орієнтовний термін, але не змінює правильність відповіді.</p>
      </div>}
      {result.schedule_preview && <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm text-indigo-950">
        <p className="font-semibold">{result.schedule_preview.provisional ? "Орієнтовне наступне повторення" : "Наступне повторення"}</p>
        <time dateTime={result.schedule_preview.next_due_at} className="mt-1 block">
          {new Date(result.schedule_preview.next_due_at).toLocaleString("uk-UA", { dateStyle: "medium", timeStyle: "short" })}
        </time>
        {result.schedule_preview.provisional && <p className="mt-2 text-xs text-indigo-800">
          Термін збережеться після завершення сесії; повторна спроба або оскарження можуть його змінити.
        </p>}
        {result.xp_pending > 0 && <p className="mt-2 text-xs font-semibold text-indigo-800">
          Можливе нарахування +{result.xp_pending} XP після завершення сесії.
        </p>}
      </div>}
      {result.item_kind === "code" && result.evaluation_status === "unavailable" && (
        <button type="button" disabled={busy} onClick={onRecheck}
          className="rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
          Повторити перевірку збереженого коду
        </button>
      )}
      {result.can_dispute && (
        <div className="space-y-2 border-t border-stone-200 pt-4">
          <label htmlFor="dispute-reason" className="block text-sm font-semibold text-stone-800">Причина оскарження AI-оцінки</label>
          <textarea id="dispute-reason" value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)}
            maxLength={2000} rows={2} className="w-full rounded-lg border border-stone-300 bg-white p-2" />
          <button type="button" disabled={busy || disputeReason.trim().length < 5} onClick={() => onDispute(disputeReason.trim())}
            className="rounded-xl border border-amber-300 px-4 py-2 font-semibold text-amber-900 disabled:opacity-50">Оскаржити оцінку</button>
        </div>
      )}
      {result.item_kind === "short_answer" && ["disputed", "unavailable"].includes(result.evaluation_status) && (
        <button type="button" disabled={busy} onClick={onReevaluate}
          className="rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
          Повторити AI-перевірку збереженої відповіді
        </button>
      )}
      {result.item_kind === "short_answer" && result.evaluation_status === "unavailable" && result.rubric.length > 0 && (
        <fieldset className="space-y-3 border-t border-stone-200 pt-4">
          <legend className="font-semibold text-stone-800">Самоперевірка за критеріями</legend>
          {result.rubric.map((criterion) => (
            <div key={criterion.criterion_id} className="rounded-lg bg-white p-3">
              <p className="mb-2 text-sm text-stone-800">{criterion.description}</p>
              <div className="flex flex-wrap gap-3">
                {(["met", "partial", "missed"] as const).map((status) => (
                  <label key={status} className="flex items-center gap-1 text-sm text-stone-700">
                    <input type="radio" name={`criterion-${criterion.criterion_id}`} checked={decisions[criterion.criterion_id] === status}
                      onChange={() => setDecisions((current) => ({ ...current, [criterion.criterion_id]: status }))} />
                    {status === "met" ? "Виконав" : status === "partial" ? "Частково" : "Не виконав"}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button type="button" disabled={!canSelfCheck || busy}
            onClick={() => onSelfCheck(result.rubric.map((criterion) => ({ criterion_id: criterion.criterion_id, status: decisions[criterion.criterion_id] })))}
            className="rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
            Зберегти самоперевірку · без XP
          </button>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-4">
        <button type="button" onClick={onNext} disabled={busy}
          className="rounded-xl bg-stone-900 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Далі</button>
        {result.source_type === "lesson" && result.source_id && <Link
          href={`/lessons/${result.source_id}`} className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-stone-100">
          Повернутися до уроку
        </Link>}
      </div>
    </section>
  );
}
