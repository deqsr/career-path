"use client";

import { useTranslation } from "@/lib/i18n";

import { PracticePanel } from "@/components/review/PracticePanel";
import type { RetentionAnswer, RetentionStep } from "@/lib/types";

export function RecallInput({ sessionId, step, answer, onChange, onSubmit, onDontRemember, onSkip, busy, offline = false }: {
  sessionId: string; step: RetentionStep; answer: RetentionAnswer | null;
  onChange: (value: RetentionAnswer | null) => void;
  onSubmit: () => void; onDontRemember: () => void; onSkip: () => void; busy: boolean; offline?: boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const text = (answer && "text" in answer ? answer.text : answer && "stdout" in answer ? answer.stdout : answer && "code" in answer ? answer.code : "") ?? "";
  const valid = answer?.kind === "choice" ? !!answer.option_id :
    answer?.kind === "predict_output" && "no_output" in answer ? answer.no_output === true :
      text.trim().length > 0;
  return (
    <div className="min-w-0 space-y-5">
      {step.kind === "choice" ? (
        <fieldset className="min-w-0 space-y-2.5">
          <legend className="mb-3 text-sm font-bold text-stone-900">{t("Оберіть одну відповідь", "Choose one answer")}</legend>
          {(step.options ?? []).map((option) => (
            <label key={option.option_id} className={`flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-2xl border p-3 sm:p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 transition ${answer?.kind === "choice" && answer.option_id === option.option_id
              ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100" : "border-stone-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"}`}>
              <input type="radio" name={`choice-${step.id}`} checked={answer?.kind === "choice" && answer.option_id === option.option_id}
                onChange={() => onChange({ kind: "choice", option_id: option.option_id })} className="mt-1 size-5 shrink-0 accent-indigo-600" />
              <span className="min-w-0 [overflow-wrap:anywhere] font-medium text-stone-800">{option.text}</span>
            </label>
          ))}
        </fieldset>
      ) : step.kind === "code" ? (
        <PracticePanel sessionId={sessionId} stepId={step.id} code={text}
          onCodeChange={(code) => onChange({ kind: "code", code })} disabled={busy} offline={offline} />
      ) : (
        <div className="space-y-3">
          <label htmlFor={`answer-${step.id}`} className="block text-sm font-bold text-stone-900">
            {step.kind === "predict_output" ? t("Точний вивід", "Exact output") : t("Ваша відповідь", "Your answer")}
          </label>
          <textarea id={`answer-${step.id}`} value={text} rows={step.kind === "predict_output" ? 3 : 5} disabled={busy}
            placeholder={step.kind === "predict_output" ? t("Введіть саме те, що з’явиться у консолі", "Enter exactly what appears in the console") : t("Сформулюйте відповідь своїми словами", "Answer in your own words")}
            onChange={(event) => onChange(step.kind === "predict_output"
              ? { kind: "predict_output", stdout: event.target.value }
              : { kind: "short_answer", text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && valid && !busy && !offline) {
                event.preventDefault(); onSubmit();
              }
            }}
            className={`w-full min-w-0 max-w-full resize-y rounded-2xl border border-stone-200 bg-stone-50/60 p-4 text-sm shadow-inner transition placeholder:text-stone-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100 ${step.kind === "predict_output" ? "font-mono" : "font-sans"}`} />
          {step.kind === "predict_output" && (
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700">
              <input type="checkbox" className="size-5 shrink-0 accent-indigo-600" checked={answer?.kind === "predict_output" && "no_output" in answer && answer.no_output === true}
                onChange={(event) => onChange(event.target.checked ? { kind: "predict_output", no_output: true } : { kind: "predict_output", stdout: "" })} />
              {t("Нічого не буде надруковано", "Nothing will be printed")}
            </label>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-5">
        <button type="button" disabled={!valid || busy || offline} onClick={onSubmit}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300">{t("Перевірити відповідь", "Check answer")}</button>
        <button type="button" disabled={busy || offline} onClick={onDontRemember}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50">{t("Поки не згадав", "Cannot recall yet")}</button>
        <button type="button" disabled={busy || offline} onClick={onSkip}
          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl border border-stone-200 bg-white px-4 py-3 font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50">{t("Пропустити", "Skip")}</button>
      </div>
      <p className="text-xs text-stone-500">{t("Ctrl+Enter — перевірити відповідь. Еталон з’явиться після спроби.", "Ctrl+Enter checks your answer. The reference appears after the attempt.")}</p>
    </div>
  );
}
