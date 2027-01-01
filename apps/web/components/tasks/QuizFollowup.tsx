"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import type { RetentionQuiz } from "@/lib/types";

export function QuizFollowup({ result, onRetry, busy }: {
  result: RetentionQuiz;
  onRetry: () => void;
  busy: boolean;
}) {
  const { locale } = useTranslation();
  const copy = (uk: string, en: string) => locale === "en" ? en : uk;
  const missed = result.feedback?.filter(item => !item.correct) ?? [];
  const groups = new Map<string, { title: string; canOpen: boolean; missed: number; skipped: number }>();
  for (const item of missed) {
    const question = result.questions.find(q => q.item_id === item.item_id);
    const lessonId = question?.lesson_id;
    if (!lessonId) continue;
    const existing = groups.get(lessonId) ?? {
      title: question.lesson_title || copy("Тема уроку", "Lesson topic"),
      canOpen: question.learned === true || question.prerequisites_learned === true,
      missed: 0,
      skipped: 0,
    };
    existing.missed += 1;
    if (item.selected_option_id === null) existing.skipped += 1;
    groups.set(lessonId, existing);
  }

  return (
    <section className="min-w-0 space-y-3 [overflow-wrap:anywhere] rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 sm:p-4 text-left">
      <h4 className="font-bold text-indigo-950">{copy("Від результату до перевірки коду", "From quiz result to code review")}</h4>
      <p className="text-sm text-stone-700">
        {copy("Правильні відповіді в квізі не підтверджують уміння перевіряти реалізацію.", "Correct quiz answers do not demonstrate implementation review skills.")}
        {missed.length > 0 ? copy(" Почніть з тем, де помилилися або пропустили відповідь.", " Start with missed or skipped topics.") : copy(" Тепер застосуйте поняття у новому прикладі.", " Now apply the concepts to a new example.")}
      </p>
      {groups.size > 0 && <ul className="space-y-2">
        {Array.from(groups.entries()).map(([lessonId, group]) => (
          <li key={lessonId} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
            {group.canOpen ? <Link href={`/lessons/${encodeURIComponent(lessonId)}`} className="inline-flex min-h-11 max-w-full items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{group.title}</Link>
              : <p className="font-semibold">{group.title} · {copy("спочатку пройдіть передумови", "complete prerequisites first")}</p>}
            <p className="mt-1 text-xs text-stone-600">
              {copy(`Помилок: ${group.missed - group.skipped} · пропущено: ${group.skipped}`, `Incorrect: ${group.missed - group.skipped} · skipped: ${group.skipped}`)}
            </p>
          </li>
        ))}
      </ul>}
      <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
        <li>{copy("Поясніть правило власними словами, використовуючи пояснення до відповідного запитання.", "Explain the rule in your own words using the question explanation.")}</li>
        <li>{copy("Знайдіть у прикладі коду припущення, від якого залежить результат; передбачте результат для граничного випадку.", "Find an assumption in a code example and predict an edge-case result.")}</li>
        <li>{copy("Перевірте цей прогноз на окремому прикладі. Не вважайте відповідь ШІ доказом без перевірки.", "Verify the prediction on a separate example. AI output is not proof without verification.")}</li>
      </ol>
      {result.mode === "learning" && <div className="space-y-1">
        <button type="button" disabled={busy} onClick={onRetry}
          className="min-h-11 w-full max-w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
          {copy("Почати новий квіз із банку", "Start another quiz from the bank")}
        </button>
        <p className="text-xs text-stone-500">{copy("Порядок відповідей зміниться. Питання можуть повторитися; це не доказ перенесення знань.", "Answer order will change. Questions may repeat; this is not proof of knowledge transfer.")}</p>
      </div>}
    </section>
  );
}
