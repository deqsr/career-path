"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import type { DiagnosticQuestion, RoadmapNode } from "@/lib/types";

type Props = { nodes: RoadmapNode[]; onClose: () => void };
type Result = Awaited<ReturnType<typeof api.submitDiagnostic>>;
const primary = "rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-stone-300 px-4 py-2 text-stone-700";

export function Diagnostic({ nodes, onClose }: Props) {
  const [bank, setBank] = useState<DiagnosticQuestion[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [scope, setScope] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    api.diagnostic().then(({ questions }) => { if (active) setBank(questions); })
      .catch(() => { if (active) setError("Не вдалося завантажити запитання."); });
    return () => { active = false; };
  }, [retry]);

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

  async function submit() {
    if (submittingRef.current || !questions.length || questions.some(q => answers[q.id] === undefined)) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      setResult(await api.submitDiagnostic(questions.map(q => ({
        question_id: q.id, selected_index: answers[q.id],
      }))));
    } catch {
      setError("Не вдалося отримати результат. Ваші відповіді залишилися на екрані.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="З чого почати?">
      <div className="space-y-4">
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {!bank ? (error
          ? <button className={secondary} onClick={() => { setError(""); setRetry(r => r + 1); }}>Спробувати ще раз</button>
          : <p role="status">Завантажуємо запитання…</p>
        ) : !modules.length ? (
          <p>Для доступних модулів ще немає діагностичних запитань. Ви можете продовжити за дорожньою картою.</p>
        ) : result ? (
          <div className="space-y-4" role="status">
            {target && <>
              <h3 className="font-semibold">Рекомендований модуль: {target.node.title}</h3>
              <p>{target.recommendation.action}</p>
              <p className="text-sm text-stone-600">У практиці перевірте рішення ШІ: передбачте результат, знайдіть крайовий випадок і поясніть виправлення. Сам квіз цього ще не перевірив.</p>
              <Link className={primary + " inline-block"} href={`/modules/${encodeURIComponent(target.node.id)}`}>Відкрити модуль</Link>
            </>}
            <p className="text-sm text-stone-600">{result.message}</p>
            <ul className="space-y-1 text-sm">{ranked.map(({ node, recommendation }) =>
              <li key={node.id}>{node.title}: {recommendation.score}% правильних відповідей у квізі</li>
            )}</ul>
          </div>
        ) : !scope ? (
          <>
            <p>Оберіть модуль, щоб перевірити базові поняття й отримати наступний крок. Результат квізу збережеться. Він не відкриває закриті модулі й не підтверджує вміння самостійно перевіряти код.</p>
            <div className="grid gap-2">{modules.map(n =>
              <button key={n.id} className={secondary + " text-left"} onClick={() => setScope(n.id)}>
                {n.title} · запитань: {bank.filter(q => q.node_id === n.id).length}
              </button>
            )}</div>
            {modules.length > 1 && <button className={secondary} onClick={() => setScope("all")}>Порівняти всі доступні модулі</button>}
          </>
        ) : current && (
          <>
            <p className="text-sm text-stone-600" aria-live="polite">
              {choice.find(n => n.id === current.node_id)?.title} · Запитання {step + 1} з {questions.length}
            </p>
            <fieldset className="space-y-2" disabled={submitting} key={current.id}>
              <legend className="mb-2 font-semibold">{current.prompt}</legend>
              {current.options.map((option, index) =>
                <label key={index} className="flex cursor-pointer gap-3 rounded-lg border border-stone-200 p-3">
                  <input type="radio" name={current.id} checked={answers[current.id] === index}
                    onChange={() => setAnswers(prev => ({ ...prev, [current.id]: index }))} />
                  {option}
                </label>
              )}
            </fieldset>
            <div className="flex flex-wrap justify-between gap-2">
              <button className={secondary} disabled={submitting} onClick={() => {
                setError("");
                if (step > 0) setStep(step - 1);
                else setScope(null);
              }}>Назад</button>
              <button className={primary} disabled={answers[current.id] === undefined || submitting} onClick={() => {
                if (step < questions.length - 1) setStep(step + 1);
                else void submit();
              }}>{submitting ? "Перевіряємо…" : step < questions.length - 1 ? "Далі" : "Побачити рекомендацію"}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
