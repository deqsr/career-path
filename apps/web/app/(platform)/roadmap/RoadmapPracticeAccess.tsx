"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import type { Lesson, RoadmapNode, Task } from "@/lib/types";
import { useTranslation } from "@/lib/i18n";

function requiredLesson(node: RoadmapNode, task: Task): Lesson | undefined {
  // Match only the authoritative target_lesson_id returned for this task.
  // The roadmap does not expose lesson completion; do not guess a lesson.
  if (task.is_unlocked !== false || !task.target_lesson_id) return undefined;
  return node.lessons?.find(lesson => lesson.id === task.target_lesson_id);
}

type NextAction =
  | { kind: "task"; node: RoadmapNode; task: Task }
  | { kind: "lesson"; node: RoadmapNode; task: Task; lesson: Lesson }
  | { kind: "module"; node: RoadmapNode };

export function selectCurriculumAction(nodes: readonly RoadmapNode[]): NextAction | null {
  // Keep the returned course order. This is a navigation suggestion based
  // on unfinished practice, not a calibrated/evidence-based skill ranking.
  const node = nodes.find(candidate => candidate.unlocked &&
    candidate.tasks?.some(task => task.status !== "completed"));
  if (!node) return null;
  const unfinished = node.tasks.filter(task => task.status !== "completed");
  const available = unfinished.find(task => task.is_unlocked === true && task.status === "in_progress")
    ?? unfinished.find(task => task.is_unlocked === true);
  if (available) return { kind: "task", node, task: available };
  for (const task of unfinished) {
    const lesson = requiredLesson(node, task);
    if (lesson) return { kind: "lesson", node, task, lesson };
  }
  return { kind: "module", node };
}

export function CurriculumNextAction({ nodes, fresh }: { nodes: readonly RoadmapNode[]; fresh: boolean }) {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const action = fresh ? selectCurriculumAction(nodes) : null;
  return (
    <section aria-label={t("Next curriculum activity", "Наступна дія за програмою")}
      className="min-w-0 space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <h2 className="font-bold text-stone-900">{t("Next curriculum activity", "Наступна дія за програмою")}</h2>
      <p className="text-xs leading-relaxed text-stone-600">{t(
        "Navigation from the first unlocked module with unfinished practice and the task access returned by the current roadmap. This is not a skill assessment or an evidence-based revision recommendation.",
        "Навігація за першим відкритим модулем із незавершеними вправами та доступом до задач за поточною картою. Це не оцінка навичок і не рекомендація повторення за доказами.",
      )}</p>
      {!fresh ? <p role="status" className="text-sm text-amber-900">{t(
        "Refresh the roadmap to confirm current access before choosing the next activity.",
        "Оновіть карту, щоб підтвердити актуальний доступ перед вибором наступної дії.",
      )}</p> : !action ? <p className="text-sm text-stone-600">{t(
        "No unfinished practice task is currently listed in the unlocked modules. Use the knowledge checks above or open a module.",
        "У відкритих модулях зараз не показано незавершених вправ. Скористайтеся перевірками знань вище або відкрийте модуль.",
      )}</p> : <>
        <p className="text-xs font-medium text-indigo-700">{action.node.title}</p>
        {action.kind === "lesson" ? <>
          <p className="font-semibold text-stone-900 [overflow-wrap:anywhere]">{action.lesson.title}</p>
          <p className="text-sm text-stone-700">{t("Required lesson for:", "Необхідний урок для:")} <strong>{action.task.title}</strong></p>
          <Link href={`/lessons/${encodeURIComponent(action.lesson.id)}`} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500">
            {t("Study required lesson", "Опрацювати необхідний урок")} <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
          </Link>
        </> : action.kind === "task" ? <>
          <p className="font-semibold text-stone-900 [overflow-wrap:anywhere]">{action.task.title}</p>
          <p className="text-sm text-stone-600">{action.task.status === "in_progress" ? t("This available task is already in progress.", "Ця доступна задача вже в роботі.") : t("The roadmap reports this unfinished task as available.", "Карта позначає цю незавершену задачу як доступну.")}</p>
          <Link href={`/tasks/${encodeURIComponent(action.task.id)}`} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500">
            {action.task.status === "in_progress" ? t("Resume practice task", "Продовжити практичну задачу") : t("Open available task", "Відкрити доступну задачу")} <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
          </Link>
        </> : <>
          <p className="text-sm text-stone-700">{t("No next practice or exact prerequisite lesson is confirmed in the loaded roadmap.", "У завантаженій карті не підтверджено наступну вправу чи конкретний необхідний урок.")}</p>
          <Link href={`/modules/${encodeURIComponent(action.node.id)}`} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Check module requirements", "Перевірити вимоги модуля")}</Link>
        </>}
      </>}
    </section>
  );
}

export function PracticeTaskPreview({ node, task, position, fresh }: { node: RoadmapNode; task: Task; position: number; fresh: boolean }) {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const available = fresh && node.unlocked && task.is_unlocked === true;
  const locked = fresh && task.is_unlocked === false;
  const lesson = locked ? requiredLesson(node, task) : undefined;
  const title = <span className="flex min-w-0 items-start gap-2">
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-700">{position}</span>
    <span className="min-w-0 text-stone-900 font-medium [overflow-wrap:anywhere]">{task.title}</span>
  </span>;

  if (available) return (
    <Link href={`/tasks/${encodeURIComponent(task.id)}`}
      className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-2.5 text-xs focus-visible:ring-2 focus-visible:ring-indigo-500 hover:border-emerald-300">
      {title}
      <span className="rounded bg-emerald-50 px-2 py-1 text-emerald-800 font-medium">
        {task.status === "completed" ? t("Completed task", "Завершена задача") : task.status === "in_progress" ? t("In progress", "У роботі") : t("Available", "Доступно")}
      </span>
    </Link>
  );

  return (
    <div className="min-w-0 space-y-2 rounded-xl border border-stone-200 bg-white p-2.5 text-xs">
      {title}
      <p className="flex items-start gap-1 font-medium text-amber-900">
        {locked && <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />}
        {locked ? t("Locked by course requirements", "Заблоковано вимогами курсу") : t("Availability not confirmed", "Доступ не підтверджено")}
      </p>
      {lesson ? <Link href={`/lessons/${encodeURIComponent(lesson.id)}`} className="inline-flex min-h-11 max-w-full items-center font-semibold text-indigo-700 underline [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Study prerequisite: ", "Опрацювати передумову: ")}{lesson.title}</Link>
        : <Link href={`/modules/${encodeURIComponent(node.id)}`} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Check module requirements", "Перевірити вимоги модуля")}</Link>}
    </div>
  );
}
