"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, AlertTriangle, ArrowRight, Sparkles, Lock, GraduationCap } from "lucide-react";
import { TaskPrerequisite } from "@/lib/types";

interface TaskPrerequisitesCardProps {
  prerequisites: TaskPrerequisite[];
}

function TaskPrerequisitesCardComponent({ prerequisites }: TaskPrerequisitesCardProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  // Check which lessons have been marked complete in local storage or progression
  const [completedLessonIds, setCompletedLessonIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    const completed: string[] = [];
    (prerequisites || []).forEach((p) => {
      try {
        const saved = localStorage.getItem(`cp_lesson_progression_${p.lesson_id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.isCompleted) {
            completed.push(p.lesson_id);
          }
        }
      } catch {
        // ignore
      }
    });
    setCompletedLessonIds(completed);
  }, [prerequisites]);

  if (!prerequisites || prerequisites.length === 0) return null;

  const completedCount = prerequisites.filter((p) =>
    completedLessonIds.includes(p.lesson_id)
  ).length;

  const allCompleted = completedCount === prerequisites.length;

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-indigo-100 shadow-2xs space-y-4">
      {/* Header with Title and Global Readiness Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-indigo-600 shrink-0" />
          <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wider">
            {tr("Необхідна теоретична база для вирішення:", "Required theory:")}
          </h3>
        </div>

        {allCompleted ? (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 w-fit">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {tr("Передумови пройдено", "Prerequisites completed")}
          </span>
        ) : (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1 w-fit">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            {tr(`Завершено ${completedCount} з ${prerequisites.length} тем`, `Completed ${completedCount} of ${prerequisites.length} topics`)}
          </span>
        )}
      </div>

      {/* Warning Alert if some prerequisites are missing */}
      {!allCompleted && (
        <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block text-amber-900 mb-0.5">
              {tr("Увага: ви ще не завершили всі підготовчі уроки для цієї задачі!", "Not all prerequisite lessons are complete.")}
            </span>
            {tr("Ви можете спробувати написати розв'язок зараз, але якщо виникають труднощі — радимо спочатку пройти відповідний урок нижче.", "You can try the task now, but if you get stuck, start with the relevant lesson.")}
          </div>
        </div>
      )}

      {/* List of Prerequisites with clean vertical layout (No horizontal overflow!) */}
      <div className="space-y-3">
        {prerequisites.map((prereq, idx) => {
          const isLearned = completedLessonIds.includes(prereq.lesson_id);
          return (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border flex flex-col gap-2.5 text-xs sm:text-sm transition-all ${
                isLearned
                  ? "bg-emerald-50/40 border-emerald-200/80 text-emerald-950"
                  : "bg-stone-50/80 border-stone-200/90 text-stone-800"
              }`}
            >
              {/* Top row: Topic name & Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  {isLearned ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span className="font-bold text-stone-900 break-words leading-snug">
                    {prereq.topic}
                  </span>
                </div>

                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                    isLearned
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  }`}
                >
                  {isLearned ? tr("Завершено ✓", "Completed ✓") : tr("Потрібно вивчити 🔒", "Study required 🔒")}
                </span>
              </div>

              {/* What to know / Key requirements */}
              {prereq.what_to_know ? (
                <div className="pl-6 text-xs text-stone-600 leading-relaxed bg-white/70 p-2.5 rounded-lg border border-stone-100">
                  <span className="font-bold text-stone-800 mr-1">{tr("💡 Що потрібно знати:", "💡 What to know:")}</span>
                  <span className="text-stone-700">{prereq.what_to_know}</span>
                </div>
              ) : (
                <div className="pl-6 text-xs text-stone-500">
                  {isLearned
                    ? tr("✓ Ви вже успішно опрацювали теорію та мікрозадачі за цією темою.", "✓ Theory and exercises for this topic are marked complete.")
                    : tr("Рекомендуємо вивчити синтаксис та базові конструкції в теоретичному уроці.", "Review the syntax and core concepts in the lesson.")}
                </div>
              )}

              {/* Link to Lesson (Clean block that wraps naturally without breaking layout) */}
              {prereq.lesson_id && (
                <div className="pl-6 pt-1">
                  <Link
                    href={`/lessons/${prereq.lesson_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50/80 hover:bg-indigo-100/90 px-3 py-1.5 rounded-lg border border-indigo-200/70 transition-colors max-w-full"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{tr("Урок:", "Lesson:")} {prereq.lesson_title || tr("Перейти до уроку", "Open lesson")}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-500 shrink-0 ml-1" />
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {allCompleted && (
        <div className="pt-2 text-xs text-emerald-900 bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-200 flex items-center gap-2.5 leading-relaxed">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Чудово! Ви засвоїли всі необхідні концепції і маєте {tr("100% готовність", "Prerequisites completed")} до вирішення цієї практичної задачі.
          </span>
        </div>
      )}
    </div>
  );
}

export const TaskPrerequisitesCard = React.memo(TaskPrerequisitesCardComponent);
