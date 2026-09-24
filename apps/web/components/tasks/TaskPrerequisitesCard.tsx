"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, AlertTriangle, ArrowRight, Sparkles } from "lucide-react";
import { TaskPrerequisite } from "@/lib/types";

interface TaskPrerequisitesCardProps {
  prerequisites: TaskPrerequisite[];
}

function TaskPrerequisitesCardComponent({ prerequisites }: TaskPrerequisitesCardProps) {
  if (!prerequisites || prerequisites.length === 0) return null;

  // Check which lessons have been marked complete in local storage or progression
  const [completedLessonIds, setCompletedLessonIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    // Collect completed lessons from localStorage progression keys
    const completed: string[] = [];
    prerequisites.forEach((p) => {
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

  const allCompleted = prerequisites.every((p) =>
    completedLessonIds.includes(p.lesson_id)
  );

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-indigo-100 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wider">
            Необхідна теоретична база для вирішення:
          </h3>
        </div>

        {allCompleted ? (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            100% готовність
          </span>
        ) : (
          <span className="text-xs font-medium text-stone-500">
            Рекомендації до практики
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {prerequisites.map((prereq, idx) => {
          const isLearned = completedLessonIds.includes(prereq.lesson_id);
          return (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm transition-all ${
                isLearned
                  ? "bg-emerald-50/50 border-emerald-200/80 text-emerald-950"
                  : "bg-amber-50/40 border-amber-200 text-stone-800"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {isLearned ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">{prereq.topic}</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {isLearned
                      ? "✓ Ви вже опрацювали цю тему в уроці"
                      : "Рекомендуємо спочатку вивчити теорію та вирішити мікрозадачі"}
                  </div>
                </div>
              </div>

              {prereq.lesson_id && (
                <Link
                  href={`/lessons/${prereq.lesson_id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors whitespace-nowrap self-end sm:self-auto"
                >
                  <span>{prereq.lesson_title || "Перейти до уроку"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {allCompleted && (
        <div className="pt-2 text-xs text-emerald-800 bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <span>
            Чудово! Ви засвоїли всі необхідні концепції і маєте повний інструментарій для розв&apos;язання цієї практичної задачі.
          </span>
        </div>
      )}
    </div>
  );
}

export const TaskPrerequisitesCard = React.memo(TaskPrerequisitesCardComponent);
