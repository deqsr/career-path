"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { reconcileQuizDisplay } from "@/components/reconcileQuizDisplay";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import type { DiagnosticQuestion, RoadmapNode } from "@/lib/types";

type Props = { nodes: RoadmapNode[]; onClose: () => void; offline?: boolean; onSubmissionUnknown?: () => void };
type Result = Awaited<ReturnType<typeof api.submitDiagnostic>>;
const primary = "min-h-11 max-w-full rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2";
const secondary = "min-h-11 max-w-full rounded-lg border border-stone-300 px-4 py-2 text-stone-700 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500";

export function Diagnostic({ nodes, onClose, offline = false, onSubmissionUnknown }: Props) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const [bank, setBank] = useState<(DiagnosticQuestion & { quiz_text_locale?: string })[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [scope, setScope] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [unknownResult, setUnknownResult] = useState(false);
  const [loadPending, setLoadPending] = useState(true);
  const loadEpoch = useRef(0);
  const bankLoaded = useRef(false);
  const phaseHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const onOffline = () => { loadEpoch.current += 1; setLoadPending(false); if (!bankLoaded.current) setError(value => value || "load"); };
    window.addEventListener("offline", onOffline);
    return () => window.removeEventListener("offline", onOffline);
  }, []);

  useEffect(() => {
    if (navigator.onLine === false) { setError("load"); setLoadPending(false); return; }
    let active = true;
    const epoch = ++loadEpoch.current;
    const valid = () => active && epoch === loadEpoch.current;
    setLoadPending(true);
    api.diagnostic(locale).then(({ questions }) => { if (valid()) { bankLoaded.current = true; setBank(previous => reconcileQuizDisplay(previous ?? [], questions)); setError(""); } })
      .catch(() => { if (valid()) setError("load"); })
      .finally(() => { if (valid()) setLoadPending(false); });
    return () => { active = false; };
  }, [retry, locale]);

  // Keep whole module sets: the existing grading endpoint records a score per module.
  // Never infer mastery from a placement suggestion or bypass a prerequisite.
  const modules = nodes.filter(n => n.unlocked && bank?.some(q => q.node_id === n.id))
    .sort((a, b) => a.sequence - b.sequence);
  const choice = scope === "all" ? modules : modules.filter(n => n.id === scope);
  const questions = choice.flatMap(n => bank?.filter(q => q.node_id === n.id) ?? []);
  const current = questions[step];
  const ranked = modules.flatMap(node => {
    const recommendation = result?.recommendations.find(r => r.node_id === node.id);
    return recommendation ? [{ node, recommendation }] : [];
  });
  const target = ranked.find(r => r.recommendation.score < 80)
    ?? ranked.find(r => r.node.completed_tasks < r.node.task_count) ?? ranked[0];

  const phase = result ? "result" : unknownResult ? "unknown" : !bank ? (error ? "load-error" : "loading") : !modules.length ? "empty" : !scope ? "scope" : current?.id;
  useEffect(() => { phaseHeading.current?.focus(); }, [phase]);

  async function submit() {
    if (offline || navigator.onLine === false || unknownResult || submittingRef.current || !questions.length || questions.some(q => answers[q.id] === undefined)) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      setResult(await api.submitDiagnostic(questions.map(q => ({
        question_id: q.id, selected_index: answers[q.id],
      }))));
    } catch {
      setError("result"); setUnknownResult(true); onSubmissionUnknown?.();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={() => { if (!submittingRef.current) onClose(); }} title={english ? "Where to start?" : "З чого почати?"} className="w-[calc(100%_-_1rem)] min-w-0 max-h-[90dvh] p-3 sm:p-6">
      <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
        <h3 ref={phaseHeading} tabIndex={-1} className="font-semibold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {result ? (english ? "Diagnostic result" : "Результат діагностики") : unknownResult ? (english ? "Submission not confirmed" : "Надсилання не підтверджено") : !bank ? (english ? "Diagnostic questions" : "Діагностичні запитання") : !modules.length ? (english ? "No available questions" : "Немає доступних запитань") : !scope ? (english ? "Choose a module" : "Оберіть модуль") : (english ? `Question ${step + 1} of ${questions.length}` : `Запитання ${step + 1} з ${questions.length}`)}
        </h3>
        {submitting && <p role="status" className="text-sm text-stone-600">{english ? "Waiting for the submission outcome; keep this dialog open." : "Очікуємо результат надсилання; залиште вікно відкритим."}</p>}
        {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{english ? "Offline. Your answers stay in this open dialog; continue locally, submit only after reconnecting. If a previous submission is in flight its outcome is not yet known." : "Немає з’єднання. Відповіді залишаються у відкритому вікні; продовжуйте локально, надсилайте лише після відновлення зв’язку. Якщо запит уже надіслано, його результат ще невідомий."}</p>}
        {unknownResult && <p role="alert" className="text-sm text-amber-900">{english ? "Submission outcome is unknown; it may already have been saved. No automatic or repeated submission from this open roadmap. Your local answers remain available." : "Результат надсилання невідомий; можливо, його вже збережено. Автоматичного чи повторного надсилання з цієї відкритої карти не буде. Локальні відповіді залишаються доступними."}</p>}
        {error && <p role="alert" className="text-sm text-rose-700">{error === "load" ? (english ? "Could not load questions." : "Не вдалося завантажити запитання.") : (english ? "Could not obtain the result. Your answers remain on screen." : "Не вдалося отримати результат. Ваші відповіді залишилися на екрані.")}</p>}
        {!bank ? (error
          ? <button className={secondary} disabled={offline || loadPending} onClick={() => { if (navigator.onLine === false) return; setError(""); setRetry(r => r + 1); }}>{english ? "Try again" : "Спробувати ще раз"}</button>
          : <p role="status">{english ? "Loading questions…" : "Завантажуємо запитання…"}</p>
        ) : !modules.length ? (
          <p>{english ? "No diagnostic questions are available for unlocked modules yet. You can continue on the roadmap." : "Для доступних модулів ще немає діагностичних запитань. Ви можете продовжити за дорожньою картою."}</p>
        ) : result ? (
          <div className="min-w-0 space-y-4">
            <p role="status" className="sr-only">{english ? "Diagnostic result received." : "Результат діагностики отримано."}</p>
            {target && <>
              <h4 className="font-semibold">{english ? "Recommended module: " : "Рекомендований модуль: "}{target.node.title}</h4>
              <p>{target.recommendation.action}</p>
              <p className="text-sm text-stone-600">{english ? "In practice, review an AI-generated solution: predict the result, identify an edge case and explain the correction. This quiz has not verified that skill." : "У практиці перевірте рішення ШІ: передбачте результат, знайдіть крайовий випадок і поясніть виправлення. Сам квіз цього ще не перевірив."}</p>
              <Link className={primary + " inline-flex items-center"} href={`/modules/${encodeURIComponent(target.node.id)}`}>{english ? "Open module" : "Відкрити модуль"}</Link>
            </>}
            <p className="text-sm text-stone-600">{result.message}</p>
            <ul className="space-y-1 text-sm">{ranked.map(({ node, recommendation }) =>
              <li key={node.id}>{node.title}: {recommendation.score}% {english ? "correct answers in the quiz" : "правильних відповідей у квізі"}</li>
            )}</ul>
          </div>
        ) : !scope ? (
          <>
            <p>{english ? "Choose a module to check the fundamentals and get a next step. The quiz result is saved. It does not unlock locked modules or verify independent code-review ability." : "Оберіть модуль, щоб перевірити базові поняття й отримати наступний крок. Результат квізу збережеться. Він не відкриває закриті модулі й не підтверджує вміння самостійно перевіряти код."}</p>
            {english && <p className="text-xs text-stone-500">Authored questions and answer options are shown in the original course language.</p>}
            <div className="grid min-w-0 gap-2">{modules.map(n =>
              <button key={n.id} className={secondary + " min-w-0 text-left [overflow-wrap:anywhere]"} onClick={() => setScope(n.id)}>
                {n.title} · {english ? "questions: " : "запитань: "}{bank.filter(q => q.node_id === n.id).length}
              </button>
            )}</div>
            {modules.length > 1 && <button className={secondary} onClick={() => setScope("all")}>{english ? "Compare all unlocked modules" : "Порівняти всі доступні модулі"}</button>}
          </>
        ) : current && (
          <>
            <p className="text-sm text-stone-600">
              {choice.find(n => n.id === current.node_id)?.title}
            </p>
            <fieldset className="min-w-0 space-y-2" disabled={submitting || unknownResult} key={current.id}>
              <legend className="mb-2 max-w-full whitespace-pre-wrap [overflow-wrap:anywhere] font-semibold">{current.prompt} <small>{current.quiz_text_locale === "en" ? "English" : "Українська"}</small></legend>
              {current.options.map((option, index) =>
                <label key={index} className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-stone-200 p-3 focus-within:ring-2 focus-within:ring-indigo-500">
                  <input type="radio" className="mt-1 shrink-0" name={current.id} checked={answers[current.id] === index}
                    onChange={() => setAnswers(prev => ({ ...prev, [current.id]: index }))} />
                  <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{option}</span>
                </label>
              )}
            </fieldset>
            <div className="flex flex-wrap justify-between gap-2">
              <button className={secondary} disabled={submitting} onClick={() => {
                if (!unknownResult) setError("");
                if (step > 0) setStep(step - 1);
                else setScope(null);
              }}>{english ? "Back" : "Назад"}</button>
              <button className={primary} disabled={answers[current.id] === undefined || submitting || (step === questions.length - 1 && (offline || unknownResult))} onClick={() => {
                if (step < questions.length - 1) setStep(step + 1);
                else void submit();
              }}>{submitting ? (english ? "Checking…" : "Перевіряємо…") : step < questions.length - 1 ? (english ? "Next" : "Далі") : (english ? "See recommendation" : "Побачити рекомендацію")}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
