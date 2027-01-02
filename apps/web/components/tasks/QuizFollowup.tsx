"use client";

import Link from "next/link";
import type { RetentionQuiz } from "@/lib/types";

export function QuizFollowup({ result, onRetry, busy }: {
  result: RetentionQuiz;
  onRetry: () => void;
  busy: boolean;
}) {
  const missed = result.feedback?.filter(item => !item.correct) ?? [];
  const groups = new Map<string, { title: string; canOpen: boolean; missed: number; skipped: number }>();
  for (const item of missed) {
    const question = result.questions.find(q => q.item_id === item.item_id);
    const lessonId = question?.lesson_id;
    if (!lessonId) continue;
    const existing = groups.get(lessonId) ?? {
      title: question.lesson_title || "Тема уроку",
      canOpen: question.learned === true || question.prerequisites_learned === true,
      missed: 0,
      skipped: 0,
    };
    existing.missed += 1;
    if (item.selected_option_id === null) existing.skipped += 1;
    groups.set(lessonId, existing);
  }

  return (
    <section className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-left">
      <h4 className="font-bold text-indigo-950">Від результату до перевірки коду</h4>
      <p className="text-sm text-stone-700">
        Правильні відповіді в квізі не підтверджують уміння перевіряти реалізацію.
        {missed.length > 0 ? " Почніть з тем, де помилилися або пропустили відповідь." : " Тепер застосуйте поняття у новому прикладі."}
      </p>
      {groups.size > 0 && <ul className="space-y-2">
        {Array.from(groups.entries()).map(([lessonId, group]) => (
          <li key={lessonId} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
            {group.canOpen ? <Link href={`/lessons/${encodeURIComponent(lessonId)}`} className="font-semibold text-indigo-700 underline">{group.title}</Link>
              : <p className="font-semibold">{group.title} · спочатку пройдіть передумови</p>}
            <p className="mt-1 text-xs text-stone-600">
              Помилок: {group.missed - group.skipped} · пропущено: {group.skipped}
            </p>
          </li>
        ))}
      </ul>}
      <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
        <li>Поясніть правило власними словами, використовуючи пояснення до відповідного запитання.</li>
        <li>Знайдіть у прикладі коду припущення, від якого залежить результат; передбачте результат для граничного випадку.</li>
        <li>Перевірте цей прогноз на окремому прикладі. Не вважайте відповідь ШІ доказом без перевірки.</li>
      </ol>
      {result.mode === "learning" && <div className="space-y-1">
        <button type="button" disabled={busy} onClick={onRetry}
          className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50">
          Почати новий квіз із банку
        </button>
        <p className="text-xs text-stone-500">Порядок відповідей зміниться. Питання можуть повторитися; це не доказ перенесення знань.</p>
      </div>}
    </section>
  );
}
