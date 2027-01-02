"use client";

import { useTranslation } from "@/lib/i18n";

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
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [disputeReason, setDisputeReason] = useState("");
  const canSelfCheck = result.item_kind === "short_answer" && result.evaluation_status === "unavailable" && result.rubric.length > 0 &&
    result.rubric.every((criterion) => !!decisions[criterion.criterion_id]);
  const labels: Record<string, string> = {
    correct: t("Правильно", "Correct"), partial: t("Частково", "Partial"), incorrect: t("Поки не вийшло", "Not correct yet"),
    unavailable: t("Перевірка недоступна", "Verification unavailable"), skipped: t("Пропущено", "Skipped"), disputed: t("Оцінку оскаржено", "Grade disputed"),
  };
  const selfChecked = result.evaluation_method === "self_check";
  const success = result.evaluation_status === "correct" && !selfChecked;
  const outcomeLabel = selfChecked ? {
    correct: t("Самоперевірка: відповідає критеріям", "Self-check: meets criteria"),
    partial: t("Самоперевірка: частково", "Self-check: partial"),
    incorrect: t("Самоперевірка: потрібне повторення", "Self-check: review needed"),
  }[result.evaluation_status] ?? t("Самоперевірка збережена", "Self-check saved") :
    labels[result.evaluation_status] ?? result.evaluation_status;
  return (
    <section className="min-w-0 space-y-6 [overflow-wrap:anywhere] rounded-[28px] border border-stone-200 bg-white p-3 shadow-[0_16px_48px_-28px_rgba(28,25,23,0.35)] sm:p-8">
      <div className={`rounded-2xl border p-4 sm:p-5 ${success ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
        <p className={`text-xs font-bold uppercase tracking-[0.14em] ${success ? "text-emerald-700" : "text-amber-700"}`}>{t("Результат", "Result")}</p>
        <h2 id="review-feedback-heading" tabIndex={-1} className="mt-1 text-xl font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 text-stone-950 sm:text-2xl">{outcomeLabel}</h2>
        <p className="sr-only" role="status" aria-atomic="true">{outcomeLabel}</p>
        {result.feedback && <p className="mt-2 text-sm text-stone-700 sm:text-base">{result.feedback}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
      {result.answer_payload && (
        <div className="min-w-0"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">{t("Ваша відповідь", "Your answer")}</h3>
          <pre tabIndex={0} className="min-h-14 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-900">
            {"text" in result.answer_payload ? result.answer_payload.text :
              "stdout" in result.answer_payload ? result.answer_payload.stdout :
                "code" in result.answer_payload ? result.answer_payload.code :
                  "option_id" in result.answer_payload ? result.selected_option_text ?? t("Обраний варіант недоступний", "Selected option unavailable") : t("Немає виводу", "No output")}
          </pre>
        </div>
      )}
      {result.reference_answer && (
        <div className="min-w-0"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">{t("Еталон", "Reference")}</h3>
          <pre tabIndex={0} className="min-h-14 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-900">{result.reference_answer}</pre>
        </div>
      )}
      </div>
      {result.explanation && <p className="rounded-xl border-l-4 border-indigo-400 bg-indigo-50/60 p-4 text-sm leading-relaxed text-stone-700">{result.explanation}</p>}
      {result.effort_editable && <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:p-5">
        <p className="mb-3 text-sm font-semibold text-stone-800">{t("Наскільки складно було пригадати?", "How hard was it to recall?")}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("Складність пригадування після відповіді", "Recall difficulty after answering")}>
          {([['hard', t("Складно", "Hard")], ['good', t("Звично", "Normal")], ['easy', t("Легко", "Easy")]] as const).map(([value, label]) =>
            <button key={value} type="button" onClick={() => onEffortChange(value)} disabled={busy}
              aria-pressed={result.effort === value}
              className={`min-h-11 rounded-full border px-4 py-1.5 focus-visible:ring-2 focus-visible:ring-indigo-500 text-sm font-semibold transition disabled:opacity-50 ${result.effort === value
                ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-stone-200 bg-white text-stone-700 hover:border-indigo-300"}`}>
              {label}
            </button>)}
        </div>
        <p className="mt-2 text-xs text-stone-600">{t("Складність впливає на орієнтовний термін, але не змінює правильність відповіді.", "Difficulty affects the estimated schedule, not answer correctness.")}</p>
      </div>}
      {result.schedule_preview && <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm text-indigo-950">
        <p className="font-semibold">{result.schedule_preview.provisional ? t("Орієнтовне наступне повторення", "Estimated next review") : t("Наступне повторення", "Next review")}</p>
        <time dateTime={result.schedule_preview.next_due_at} className="mt-1 block">
          {new Date(result.schedule_preview.next_due_at).toLocaleString("uk-UA", { dateStyle: "medium", timeStyle: "short" })}
        </time>
        {result.schedule_preview.provisional && <p className="mt-2 text-xs text-indigo-800">
          {t("Термін збережеться після завершення сесії; повторна спроба або оскарження можуть його змінити.", "The date is saved after finishing; retrying or disputing may change it.")}
        </p>}
        {result.xp_pending > 0 && <p className="mt-2 text-xs font-semibold text-indigo-800">
          {t("Можливе нарахування", "Potential award")} +{result.xp_pending} XP {t("після завершення сесії.", "after finishing the session.")}
        </p>}
      </div>}
      {result.item_kind === "code" && result.evaluation_status === "unavailable" && (
        <button type="button" disabled={busy} onClick={onRecheck}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
          {t("Повторити перевірку збереженого коду", "Recheck saved code")}
        </button>
      )}
      {result.can_dispute && (
        <div className="space-y-2 border-t border-stone-200 pt-4">
          <label htmlFor="dispute-reason" className="block text-sm font-semibold text-stone-800">{t("Причина оскарження AI-оцінки", "Reason for disputing the AI grade")}</label>
          <textarea id="dispute-reason" value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)}
            maxLength={2000} rows={2} className="w-full min-w-0 max-w-full resize-y rounded-lg border border-stone-300 bg-white p-2 focus-visible:ring-2 focus-visible:ring-indigo-500" />
          <button type="button" disabled={busy || disputeReason.trim().length < 5} onClick={() => onDispute(disputeReason.trim())}
            className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-amber-300 px-4 py-2 font-semibold text-amber-900 disabled:opacity-50">{t("Оскаржити оцінку", "Dispute grade")}</button>
        </div>
      )}
      {result.item_kind === "short_answer" && ["disputed", "unavailable"].includes(result.evaluation_status) && (
        <div className="space-y-2">
          <p className="text-xs text-stone-600">{t("Повторна AI-перевірка надішле збережену відповідь, умову, еталон і критерії цього завдання. Для завдання з нотатки ці матеріали можуть містити приватний зміст. Лише після натискання кнопки.", "Repeating the AI check sends the saved answer, prompt, reference and criteria for this item to your configured model. Note-derived items may contain private content. Only when you click the button.")}</p>
        <button type="button" disabled={busy} onClick={onReevaluate}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
          {t("Повторити AI-перевірку збереженої відповіді", "Repeat AI check of saved answer")}
        </button>
        </div>
      )}
      {result.item_kind === "short_answer" && result.evaluation_status === "unavailable" && result.rubric.length > 0 && (
        <fieldset className="min-w-0 space-y-3 border-t border-stone-200 pt-4">
          <legend className="font-semibold text-stone-800">{t("Самоперевірка за критеріями", "Self-check against criteria")}</legend>
          {result.rubric.map((criterion) => (
            <fieldset key={criterion.criterion_id} className="min-w-0 rounded-lg bg-white p-3">
              <legend className="mb-2 text-sm text-stone-800">{criterion.description}</legend>
              <div className="flex flex-wrap gap-3">
                {(["met", "partial", "missed"] as const).map((status) => (
                  <label key={status} className="flex min-h-11 items-center gap-1 text-sm text-stone-700">
                    <input type="radio" name={`criterion-${criterion.criterion_id}`} checked={decisions[criterion.criterion_id] === status}
                      onChange={() => setDecisions((current) => ({ ...current, [criterion.criterion_id]: status }))} className="size-5 shrink-0 accent-indigo-600" />
                    {status === "met" ? t("Виконав", "Met") : status === "partial" ? t("Частково", "Partial") : t("Не виконав", "Missed")}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="button" disabled={!canSelfCheck || busy}
            onClick={() => onSelfCheck(result.rubric.map((criterion) => ({ criterion_id: criterion.criterion_id, status: decisions[criterion.criterion_id] })))}
            className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
            {t("Зберегти самоперевірку · без XP", "Save self-check · no XP")}
          </button>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-4">
        <button type="button" onClick={onNext} disabled={busy}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl bg-stone-900 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{t("Далі", "Next")}</button>
        {result.source_type === "lesson" && result.source_id && <Link
          href={`/lessons/${result.source_id}`} className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-stone-100">
          {t("Повернутися до уроку", "Return to lesson")}
        </Link>}
      </div>
    </section>
  );
}
