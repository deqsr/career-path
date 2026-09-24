"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, ArrowRight, CheckCircle2, Sparkles, BookOpen, Code2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { RecommendedPracticeTask } from "@/lib/types";

interface PracticeBridgeCardProps {
  tasks: RecommendedPracticeTask[];
  isLessonCompleted: boolean;
  lessonTitle: string;
}

function PracticeBridgeCardComponent({
  tasks,
  isLessonCompleted,
  lessonTitle,
}: PracticeBridgeCardProps) {
  if (!tasks || tasks.length === 0) return null;

  return (
    <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-stone-950 text-white p-6 sm:p-8 rounded-2xl shadow-lg border border-indigo-800/50 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-amber-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-bold tracking-tight">
              {isLessonCompleted
                ? "🎯 Теорію засвоєно! Час закріпити на практиці"
                : "Практика, яку ви розблокуєте після уроку"}
            </h3>
            <p className="text-xs sm:text-sm text-indigo-200">
              {isLessonCompleted
                ? `Для цих завдань у вас уже є вся необхідна теоретична база з уроку «${lessonTitle}»:`
                : `Успішно завершіть цей урок, щоб отримати 100% готовність до вирішення наступних задач:`}
            </p>
          </div>
        </div>

        {isLessonCompleted && (
          <Badge variant="success" className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
            Всі передумови виконано ✓
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="p-5 rounded-xl bg-white/5 border border-white/10 hover:border-indigo-400/40 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {task.task_kind === "code" ? "Python Задача" : "Практикум"}
                </span>
                <span className="text-xs text-indigo-300 flex items-center gap-1 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  ~{task.estimated_minutes} хв
                </span>
              </div>

              <h4 className="text-base font-bold text-white tracking-tight">
                {task.title}
              </h4>
              <p className="text-xs text-stone-300 line-clamp-2 leading-relaxed">
                {task.brief}
              </p>
            </div>

            {/* Prerequisites / Competencies */}
            {task.prerequisites && task.prerequisites.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-1.5">
                <div className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider">
                  Засвоєні навички для задачі:
                </div>
                <div className="space-y-1">
                  {task.prerequisites.map((prereq, pIdx) => (
                    <div
                      key={pIdx}
                      className="text-xs text-stone-200 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                      <span>{prereq.topic}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2">
              <Link href={`/tasks/${task.id}`}>
                <Button
                  size="sm"
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs border border-indigo-400/30 flex items-center justify-center gap-1.5"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Розпочати виконання
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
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
