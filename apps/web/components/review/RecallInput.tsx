"use client";

import { useTranslation } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";

import { PracticePanel } from "@/components/review/PracticePanel";
import type { ReviewAiConsent } from "@/components/review/aiConsent";
import type { RetentionAnswer, RetentionStep } from "@/lib/types";
import { currentDeparture, decideDeparture, type DepartureAction, type PendingDeparture } from "./departureGuard";

export function RecallInput({ sessionId, step, answer, onChange, onSubmit, onDontRemember, onSkip, busy, offline = false, aiModel, aiEndpoint, aiFallback, onSubmitAI }: {
  sessionId: string; step: RetentionStep; answer: RetentionAnswer | null;
  onChange: (value: RetentionAnswer | null) => void;
  aiModel?: string | null; aiEndpoint?: string | null; aiFallback?: string | null; onSubmitAI?: (preview: ReviewAiConsent) => void;
  onSubmit: () => void; onDontRemember: () => void; onSkip: () => void; busy: boolean; offline?: boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const text = (answer && "text" in answer ? answer.text : answer && "stdout" in answer ? answer.stdout : answer && "code" in answer ? answer.code : "") ?? "";
  const [aiPreview, setAiPreview] = useState<ReviewAiConsent | null>(null);
  const preview = aiPreview?.stepId === step.id ? aiPreview : null;
  const previewMatches = preview !== null && preview.text === text && preview.model === aiModel &&
    preview.endpoint === aiEndpoint && preview.fallback === (aiFallback ?? null);
  const valid = answer?.kind === "choice" ? !!answer.option_id :
    answer?.kind === "predict_output" && "no_output" in answer ? answer.no_output === true :
      text.trim().length > 0;
  const [pendingDeparture, setPendingDeparture] = useState<PendingDeparture | null>(null);
  const departure = currentDeparture(pendingDeparture, step.id);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const checkRef = useRef<HTMLButtonElement>(null);
  const returnToAnswer = useRef(false);

  useEffect(() => {
    if (departure) keepEditingRef.current?.focus();
    else if (returnToAnswer.current) {
      returnToAnswer.current = false;
      (document.getElementById(`answer-${step.id}`) ?? checkRef.current)?.focus();
    }
  }, [departure, step.id]);

  const transitionDeparture = (event: Parameters<typeof decideDeparture>[2]) => {
    const result = decideDeparture(pendingDeparture, { stepId: step.id, hasAnswer: valid, busy, offline }, event);
    if (result.pending !== pendingDeparture) setPendingDeparture(result.pending);
    if (result.dispatch === "skip") onSkip();
    else if (result.dispatch === "dont_remember") onDontRemember();
  };
  const changeAnswer = (value: RetentionAnswer | null) => {
    // An edit invalidates any previous decision to leave the answer.
    transitionDeparture({ kind: "clear" });
    onChange(value);
  };
  const requestDeparture = (action: DepartureAction) => transitionDeparture({ kind: "request", action });
  const cancelDeparture = () => {
    returnToAnswer.current = true;
    transitionDeparture({ kind: "clear" });
  };
  const confirmDeparture = () => transitionDeparture({ kind: "confirm" });

  return (
    <div className="min-w-0 space-y-4">
      {step.kind === "choice" ? (
        <fieldset className="min-w-0 space-y-2.5">
          <legend className="mb-3 text-sm font-bold text-stone-900">{t("Оберіть одну відповідь", "Choose one answer")}</legend>
          {(step.options ?? []).map((option) => (
            <label key={option.option_id} className={`flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-lg border p-3 sm:p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 transition ${answer?.kind === "choice" && answer.option_id === option.option_id
              ? "border-primary bg-primary-soft ring-1 ring-primary" : "border-control-border bg-surface-raised hover:bg-surface-alt"}`}>
              <input type="radio" name={`choice-${step.id}`} checked={answer?.kind === "choice" && answer.option_id === option.option_id}
                disabled={busy} onChange={() => changeAnswer({ kind: "choice", option_id: option.option_id })} className="mt-1 size-5 shrink-0 accent-indigo-600" />
              <span className="min-w-0 [overflow-wrap:anywhere] font-medium text-stone-800">{option.text}</span>
            </label>
          ))}
        </fieldset>
      ) : step.kind === "code" ? (
        <PracticePanel sessionId={sessionId} stepId={step.id} code={text}
          onCodeChange={(code) => changeAnswer({ kind: "code", code })} disabled={busy} offline={offline} />
      ) : (
        <div className="space-y-2">
          <label htmlFor={`answer-${step.id}`} className="block text-sm font-bold text-stone-900">
            {step.kind === "predict_output" ? t("Точний вивід", "Exact output") : t("Ваша відповідь", "Your answer")}
          </label>
          <textarea id={`answer-${step.id}`} value={text} rows={step.kind === "predict_output" ? 3 : 5} disabled={busy}
            placeholder={step.kind === "predict_output" ? t("Введіть саме те, що з’явиться у консолі", "Enter exactly what appears in the console") : t("Сформулюйте відповідь своїми словами", "Answer in your own words")}
            onChange={(event) => changeAnswer(step.kind === "predict_output"
              ? { kind: "predict_output", stdout: event.target.value }
              : { kind: "short_answer", text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && valid && !busy && !offline && !departure && !event.nativeEvent.isComposing) {
                event.preventDefault(); onSubmit();
              }
            }}
            className={`w-full min-w-0 max-w-full resize-y rounded-lg border border-control-border bg-surface-raised p-3 text-base text-text-primary placeholder:text-text-muted focus:border-primary-focus focus:outline-none focus:ring-2 focus:ring-primary-focus ${step.kind === "predict_output" ? "font-mono" : "font-sans"}`} />
          {step.kind === "predict_output" && (
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700">
              <input type="checkbox" className="size-5 shrink-0 accent-indigo-600" checked={answer?.kind === "predict_output" && "no_output" in answer && answer.no_output === true}
                disabled={busy} onChange={(event) => changeAnswer(event.target.checked ? { kind: "predict_output", no_output: true } : { kind: "predict_output", stdout: "" })} />
              {t("Нічого не буде надруковано", "Nothing will be printed")}
            </label>
          )}
        </div>
      )}
      <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <button ref={checkRef} type="button" disabled={!valid || busy || offline || !!departure} onClick={onSubmit}
          className="min-h-11 max-w-full rounded-lg bg-primary px-4 py-2.5 font-semibold text-white hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary-focus disabled:cursor-not-allowed disabled:opacity-50">{step.kind === "short_answer" ? t("Перевірити без AI", "Check without AI") : t("Перевірити відповідь", "Check answer")}</button>
        <button type="button" disabled={busy || offline || !!departure} onClick={() => requestDeparture("dont_remember")}
          className="min-h-11 max-w-full rounded-lg border border-control-border bg-surface-raised px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">{t("Поки не згадав", "Cannot recall yet")}</button>
        <button type="button" disabled={busy || offline || !!departure} onClick={() => requestDeparture("skip")}
          className="min-h-11 max-w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-text-secondary underline underline-offset-4 hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">{t("Пропустити", "Skip")}</button>
      </div>
      {departure && <section role="group" aria-labelledby={`depart-title-${step.id}`} aria-describedby={`depart-help-${step.id}`}
        className="min-w-0 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3 sm:p-4">
        <h3 id={`depart-title-${step.id}`} className="font-semibold text-amber-950">
          {departure === "skip" ? t("Пропустити цю відповідь?", "Skip this answer?") : t("Позначити, що не вдалося згадати?", "Record that you cannot recall?")}
        </h3>
        <p id={`depart-help-${step.id}`} className="text-sm text-amber-950">
          {departure === "skip"
            ? t("Після підтвердження це завдання буде пропущено, а введену відповідь не буде надіслано.", "Confirming will skip this task without submitting your current answer.")
            : t("Після підтвердження буде записано спробу без вашої відповіді й відкрито пояснення.", "Confirming will record an attempt without your current answer and open the explanation.")}
          {" "}{t("Продовжіть редагування, щоб залишити відповідь у цьому завданні.", "Keep editing to retain your answer on this task.")}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button ref={keepEditingRef} type="button" onClick={cancelDeparture}
            className="min-h-11 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
            {t("Продовжити редагування", "Keep editing")}
          </button>
          <button type="button" disabled={busy || offline} onClick={confirmDeparture}
            className="min-h-11 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-950 focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-50">
            {departure === "skip" ? t("Підтвердити пропуск", "Confirm skip") : t("Підтвердити, що не згадав", "Confirm cannot recall")}
          </button>
        </div>
      </section>}
      <p className="text-sm leading-relaxed text-text-secondary">
        {t("Якщо не згадали, оберіть відповідну дію; після пояснення спробуйте новий приклад.", "If you cannot recall, choose that action; try a new example after the explanation.")}{" "}
        {t("Самоперевірка та правильна відповідь після допомоги не є самостійним підтвердженням знань.", "Self-checks and correct answers after help do not establish independent knowledge.")}
      </p>
      {step.kind === "short_answer" && <section className="border-t border-border pt-4">
        <h3 className="font-semibold text-stone-900">{t("Необов’язкова AI-перевірка", "Optional AI check")}</h3>
        <p className="mt-1 text-sm text-stone-700">{t("Звичайна перевірка не надсилає відповідь моделі. Без AI може бути доступна самоперевірка замість оцінки.", "Regular checking does not send your answer to a model. Without AI, self-check may be available instead of a grade.")}</p>
        {!aiModel || !aiEndpoint || !onSubmitAI ? <p className="mt-2 text-xs text-stone-600">{t("Щоб обрати AI-перевірку, налаштуйте безпечне дійсне з’єднання в меню ментора.", "Configure a valid, safe connection in mentor settings to choose AI checking.")}</p> : <>
          <button type="button" disabled={!valid || busy || offline || !!departure} onClick={() => setAiPreview({
            stepId: step.id, text, model: aiModel, endpoint: aiEndpoint, fallback: aiFallback ?? null,
          })} className="mt-3 min-h-11 rounded-lg border border-indigo-300 px-3 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">
            {preview ? t("Оновити перегляд AI-запиту", "Refresh AI request preview") : t("Переглянути AI-запит", "Preview AI request")}
          </button>
          {preview && <div className="mt-3 space-y-2 rounded-lg border border-stone-200 bg-white p-3">
            <p className="text-sm font-semibold">{t("Буде надіслано лише після окремого підтвердження", "Sent only after separate confirmation")}</p>
            <p className="text-xs text-stone-600">{t("Буде використано налаштоване з’єднання з меню ментора; його реквізити тут не відображаються.", "Uses your configured mentor connection; its details are not displayed here.")}
              {preview.fallback && <> {t("Може бути використано одну резервну модель.", "One configured fallback may be used.")}</>}</p>
            <p className="text-xs font-semibold">{t("Текст вашої відповіді", "Your answer text")}</p>
            <pre className="max-h-52 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-stone-50 p-2 text-sm">{preview.text}</pre>
            <p className="text-xs text-stone-600">{t("Перед надсиланням сервер прибирає пробіли на початку й наприкінці відповіді.", "Before sending, the server trims whitespace from the beginning and end of the answer.")}</p>
            <p className="text-xs text-stone-600">{t("Сервер також передасть умову, еталон і критерії цього завдання. Якщо завдання з вашої нотатки, ці матеріали можуть містити її приватний зміст. Еталон приховано до спроби. Інші відповіді, сторонні нотатки й історія не надсилаються.", "The server also sends this item’s prompt, reference and grading criteria. If it comes from your note, those materials may contain private note-derived content. The reference stays hidden until the attempt. Other answers, unrelated notes and history are not sent.")}</p>
            {!previewMatches && <p role="status" className="text-sm text-amber-800">{t("Відповідь або з’єднання змінилися. Оновіть перегляд перед надсиланням.", "Your answer or connection changed. Refresh the preview before sending.")}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!previewMatches || !valid || busy || offline || !!departure} onClick={() => {
                if (!previewMatches) return;
                setAiPreview(null);
                onSubmitAI(preview);
              }} className="min-h-11 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">
                {t("Дозволити AI-перевірку цієї відповіді", "Consent and check this answer with AI")}
              </button>
              <button type="button" onClick={() => setAiPreview(null)} className="min-h-11 px-2 text-sm text-stone-700 underline">{t("Скасувати", "Cancel")}</button>
            </div>
          </div>}
        </>}
      </section>}
      <p className="text-xs text-stone-500">{step.kind === "short_answer" ? t("Ctrl+Enter — перевірити без AI. Еталон з’явиться після спроби.", "Ctrl+Enter checks without AI. The reference appears after the attempt.") : t("Ctrl+Enter — перевірити відповідь. Еталон з’явиться після спроби.", "Ctrl+Enter checks your answer. The reference appears after the attempt.")}</p>
    </div>
  );
}
