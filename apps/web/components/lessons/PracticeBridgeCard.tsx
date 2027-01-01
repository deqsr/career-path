"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import Link from "next/link";
import { Clock, ArrowRight, CheckCircle2, Sparkles, BookOpen, Code2, Lock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { RecommendedPracticeTask } from "@/lib/types";

interface PracticeBridgeCardProps {
  tasks: RecommendedPracticeTask[];
  isLessonCompleted: boolean;
  lessonTitle: string;
  lessonId?: string;
}

function PracticeBridgeCardComponent({
  tasks,
  isLessonCompleted,
  lessonTitle,
  lessonId,
}: PracticeBridgeCardProps) {
  const { locale } = useTranslation();
  const tr = React.useCallback((uk: string, en: string) => locale === "en" ? en : uk, [locale]);
  // Track completed lessons from localStorage
  const [completedLessonIds, setCompletedLessonIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    const completed: string[] = [];
    (tasks || []).forEach((t) => {
      (t.prerequisites || []).forEach((p) => {
        try {
          const saved = localStorage.getItem(`cp_lesson_progression_${p.lesson_id}`);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.isCompleted && !completed.includes(p.lesson_id)) {
              completed.push(p.lesson_id);
            }
          }
        } catch {
          // ignore
        }
      });
    });
    setCompletedLessonIds(completed);
  }, [tasks, isLessonCompleted]);

  // Evaluate task readiness honestly
  const evaluatedTasks = React.useMemo(() => {
    return (tasks || []).map((task) => {
      const prereqs = task.prerequisites || [];
      const evaluatedPrereqs = prereqs.map((p) => {
        const isCurrentLesson = lessonId ? p.lesson_id === lessonId : false;
        let isDone = false;
        let statusLabel = "";

        if (isCurrentLesson) {
          isDone = isLessonCompleted;
          statusLabel = isLessonCompleted
            ? tr("Урок завершено", "Lesson completed")
            : tr("Вивчається в цьому уроці (завершіть крок)", "Covered in this lesson (finish first)");
        } else {
          isDone = completedLessonIds.includes(p.lesson_id);
          statusLabel = isDone
            ? tr("Завершено раніше", "Previously completed")
            : tr(`Потрібно вивчити: ${p.lesson_title || p.topic}`, `Study required: ${p.lesson_title || p.topic}`);
        }

        return {
          ...p,
          isDone,
          isCurrentLesson,
          statusLabel,
        };
      });

      const completedCount = evaluatedPrereqs.filter((p) => p.isDone).length;
      const totalCount = evaluatedPrereqs.length;
      const isFullyUnlocked = isLessonCompleted && (totalCount > 0 ? completedCount === totalCount : true);
      const isTaskDone = Boolean(task.is_completed || task.status === "completed");

      return {
        ...task,
        evaluatedPrereqs,
        completedCount,
        totalCount,
        isFullyUnlocked,
        isTaskDone,
      };
    });
  }, [tasks, completedLessonIds, isLessonCompleted, lessonId, tr]);

  const allTasksFullyUnlocked = isLessonCompleted && evaluatedTasks.length > 0 && evaluatedTasks.every((t) => t.isFullyUnlocked);
  const doneTasksCount = evaluatedTasks.filter((t) => t.isTaskDone).length;

  if (!tasks || tasks.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-stone-950 text-white p-6 sm:p-8 rounded-2xl shadow-xl border border-indigo-800/40 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-amber-400 shrink-0">
            {allTasksFullyUnlocked ? (
              <Sparkles className="w-5 h-5 text-amber-400" />
            ) : (
              <BookOpen className="w-5 h-5 text-indigo-300" />
            )}
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              {allTasksFullyUnlocked
                ? tr("🎯 Урок завершено! Практика розблокована", "🎯 Lesson complete! Practice is unlocked")
                : tr("Практичні завдання цього уроку", "Practice tasks for this lesson")}
            </h3>
            <p className="text-xs sm:text-sm text-indigo-200 mt-0.5 leading-relaxed">
              {allTasksFullyUnlocked
                ? tr(`Урок «${lessonTitle}» завершено; переходьте до практики:`, `Lesson “${lessonTitle}” is complete; continue to practice:`)
                : isLessonCompleted
                ? tr("Для деяких завдань потрібні додаткові теми, що вивчаються у наступних уроках:", "Some tasks require additional topics covered in later lessons:")
                : tr("Завершіть вивчення всіх кроків поточного уроку (теорію та мікрозадачі), щоб закріпити навички на практиці:", "Complete the lesson steps (theory and exercises) to practise the skills:")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {doneTasksCount > 0 && (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 flex items-center gap-1.5 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {tr(`Виконано: ${doneTasksCount} з ${evaluatedTasks.length}`, `Completed: ${doneTasksCount} of ${evaluatedTasks.length}`)}
            </span>
          )}
          {allTasksFullyUnlocked ? (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {tr("100% готовність до практики", "Practice prerequisites met")}
            </span>
          ) : !isLessonCompleted ? (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 flex items-center gap-1.5 shrink-0">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              {tr("Вивчається в уроці", "Covered in lesson")}
            </span>
          ) : (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 shrink-0">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              {tr("Потрібні додаткові теми", "Additional topics required")}
            </span>
          )}
        </div>
      </div>

      {/* Tasks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {evaluatedTasks.map((task) => (
          <div
            key={task.id}
            className={`p-5 rounded-xl border transition-all flex flex-col justify-between space-y-4 ${
              task.isTaskDone
                ? "bg-emerald-950/25 border-emerald-500/40 hover:border-emerald-400/60 shadow-xs"
                : task.isFullyUnlocked
                ? "bg-white/5 border-emerald-500/30 hover:border-emerald-400/50"
                : "bg-white/[0.03] border-white/10 hover:border-white/20"
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {task.task_kind === "cognitive"
                    ? tr("🧠 Когнітивний розвиток", "🧠 Cognitive practice")
                    : task.task_kind === "code"
                    ? tr("Python Задача", "Python task")
                    : tr("Практикум", "Practice")}
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-indigo-300 flex items-center gap-1 font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    {tr(`~${task.estimated_minutes} хв`, `~${task.estimated_minutes} min`)}
                  </span>

                  {task.isTaskDone ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      {tr("Виконано ✓ (+50 XP)", "Completed ✓ (+50 XP)")}
                    </span>
                  ) : task.isFullyUnlocked ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      {tr("Розблоковано ✓", "Unlocked ✓")}
                    </span>
                  ) : !isLessonCompleted ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                      {tr("Очікує завершення уроку 🔒", "Awaiting lesson completion 🔒")}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {tr(`Заблоковано 🔒 (${task.completedCount}/${task.totalCount})`, `Locked 🔒 (${task.completedCount}/${task.totalCount})`)}
                    </span>
                  )}
                </div>
              </div>

              <h4 className="text-base font-bold text-white tracking-tight">
                {task.title}
              </h4>
              <p className="text-xs text-stone-300 line-clamp-2 leading-relaxed">
                {task.brief}
              </p>
            </div>

            {/* Honest Prerequisites / Required Skills */}
            {task.evaluatedPrereqs.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider flex items-center justify-between">
                  <span>{tr("Необхідні теми для задачі:", "Prerequisites for this task:")}</span>
                  <span className="text-stone-400 font-normal">
                    {tr(`${task.completedCount} з ${task.totalCount} завершено`, `${task.completedCount} of ${task.totalCount} completed`)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {task.evaluatedPrereqs.map((prereq, pIdx) => (
                    <div
                      key={pIdx}
                      className={`text-xs p-2 rounded-lg border flex flex-col gap-0.5 ${
                        prereq.isDone
                          ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-200"
                          : "bg-white/5 border-white/10 text-stone-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {prereq.isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                          <span className="break-words">{prereq.topic}</span>
                        </div>

                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            prereq.isDone
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {prereq.isDone ? tr("Завершено ✓", "Completed ✓") : tr("Потрібно 🔒", "Required 🔒")}
                        </span>
                      </div>

                      <div className="text-[11px] text-stone-300/90 pl-5 break-words leading-relaxed">
                        {prereq.what_to_know ? (
                          <span>💡 {prereq.what_to_know}</span>
                        ) : (
                          <span>{prereq.statusLabel}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Button */}
            <div className="pt-2">
              <Link href={`/tasks/${task.id}`}>
                <Button
                  size="sm"
                  className={`w-full font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                    task.isTaskDone
                      ? "bg-emerald-700/80 hover:bg-emerald-600 text-white shadow-sm border border-emerald-500/40"
                      : task.isFullyUnlocked
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                      : "bg-white/10 hover:bg-white/20 text-stone-200 border border-white/15"
                  }`}
                >
                  {task.isTaskDone ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{tr("Переглянути розв'язок / Повторити", "Review solution / practice")}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1 text-emerald-300" />
                    </>
                  ) : task.isFullyUnlocked ? (
                    <>
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{tr("Розпочати виконання", "Start task")}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </>
                  ) : !isLessonCompleted ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-indigo-300" />
                      <span>{tr("Відкриється після завершення уроку", "Unlocks after lesson completion")}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span>{tr("Переглянути задачу (потрібні інші теми)", "Preview task (other topics required)")}</span>
                    </>
                  )}
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const PracticeBridgeCard = React.memo(PracticeBridgeCardComponent);
