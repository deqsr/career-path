"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import Link from "next/link";
import { Clock, ArrowRight, CheckCircle2, BookOpen, Code2, Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { isLessonOffline } from "./connection";
import { projectPracticeBridgeSnapshot, type PracticeBridgeSnapshot } from "./practiceBridgeSnapshot";
import { RecommendedPracticeTask } from "@/lib/types";

interface PracticeBridgeCardProps {
  tasks: RecommendedPracticeTask[];
  isLessonCompleted: boolean;
  moduleId: string;
  offline: boolean;
  sessionCurrent: () => boolean;
}

function PracticeBridgeCardComponent({
  tasks,
  isLessonCompleted,
  moduleId,
  offline,
  sessionCurrent,
}: PracticeBridgeCardProps) {
  const { locale } = useTranslation();
  const tr = React.useCallback((uk: string, en: string) => locale === "en" ? en : uk, [locale]);
  const [retry, setRetry] = React.useState(0);
  const taskIdsKey = JSON.stringify([...new Set(tasks.map(task => task.id))].sort());
  const lessonIdsKey = JSON.stringify([...new Set(tasks.flatMap(task => (task.prerequisites || []).map(p => p.lesson_id)))].sort());
  // The module response is the authoritative account-scoped task access and
  // lesson completion view. Its raw response is never retained in this card.
  const check = React.useMemo(() => ({
    moduleId, taskIds: JSON.parse(taskIdsKey) as string[], lessonIds: JSON.parse(lessonIdsKey) as string[],
    isLessonCompleted, offline, retry, sessionCurrent,
  }), [moduleId, taskIdsKey, lessonIdsKey, isLessonCompleted, offline, retry, sessionCurrent]);
  const [loaded, setLoaded] = React.useState<{ check: typeof check; snapshot: PracticeBridgeSnapshot | null } | null>(null);

  React.useEffect(() => {
    let active = true;
    const invalidate = () => {
      active = false;
      if (check.sessionCurrent()) setLoaded({ check, snapshot: null });
    };
    window.addEventListener("offline", invalidate);
    void Promise.resolve().then(async () => {
      if (!active || check.offline || isLessonOffline() || !check.sessionCurrent() || !check.taskIds.length) return;
      try {
        const response = await api.getModule(encodeURIComponent(check.moduleId));
        if (active && check.sessionCurrent() && !isLessonOffline()) {
          setLoaded({ check, snapshot: projectPracticeBridgeSnapshot(response, check.moduleId, check.taskIds, check.lessonIds) });
        }
      } catch {
        if (active && check.sessionCurrent() && !isLessonOffline()) setLoaded({ check, snapshot: null });
      }
    });
    return () => { active = false; window.removeEventListener("offline", invalidate); };
  }, [check]);

  const checked = loaded?.check === check ? loaded : null;
  const snapshot = !offline && !isLessonOffline() && sessionCurrent() ? checked?.snapshot : null;
  const evaluatedTasks = tasks.map(task => {
    const receipt = snapshot?.tasks.get(task.id);
    const evaluatedPrereqs = (task.prerequisites || []).map(p => ({
      ...p, completion: snapshot?.lessons.get(p.lesson_id),
    }));
    const completedCount = evaluatedPrereqs.filter(p => p.completion === true).length;
    const unknownCount = evaluatedPrereqs.filter(p => p.completion === undefined).length;
    return {
      ...task, evaluatedPrereqs, completedCount, unknownCount, totalCount: evaluatedPrereqs.length,
      access: receipt?.unlocked ?? null, isTaskDone: receipt?.status === "completed",
    };
  });
  const doneTasksCount = evaluatedTasks.filter(t => t.isTaskDone).length;

  if (!tasks.length || !sessionCurrent()) return null;

  return (
    <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-stone-950 text-white p-6 sm:p-8 rounded-2xl shadow-xl border border-indigo-800/40 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-amber-400 shrink-0">
            <BookOpen className="w-5 h-5 text-indigo-300" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              {tr("Практичні завдання цього уроку", "Practice tasks for this lesson")}
            </h3>
            <p className="text-xs sm:text-sm text-indigo-200 mt-0.5 leading-relaxed">
              {tr("Стан доступу до завдання й завершення пов’язаних уроків перевіряються окремо. Це не доказ знань.", "Task access and linked lesson completion are checked separately. Neither is proof of mastery.")}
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
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-indigo-200">
        <p role="status">
          {offline ? tr("Немає зв’язку; стан доступу й уроків не підтверджено.", "Offline; access and lesson status are unconfirmed.")
            : !checked ? tr("Перевіряємо поточний стан модуля…", "Checking current module status…")
              : snapshot ? tr("Стан на момент останньої перевірки модуля. Відсутні дані не підтверджено.", "Status from the latest module check. Missing entries are unconfirmed.")
                : tr("Не вдалося підтвердити стан модуля. Доступні попередні перегляди задач.", "Module status could not be confirmed. Task previews are available.")}
        </p>
        <Button type="button" variant="secondary" size="sm" disabled={offline || !checked} onClick={() => {
          if (checked && !isLessonOffline() && sessionCurrent()) setRetry(value => value + 1);
        }} className="h-auto min-h-11 max-w-full whitespace-normal py-2">
          {tr("Перевірити стан", "Recheck status")}
        </Button>
      </div>

      {/* Tasks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {evaluatedTasks.map((task) => (
          <div
            key={task.id}
            className={`p-5 rounded-xl border transition-all flex flex-col justify-between space-y-4 ${
              task.isTaskDone
                ? "bg-emerald-950/25 border-emerald-500/40 hover:border-emerald-400/60 shadow-xs"
                : task.access === true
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
                      {tr("Позначено виконаним ✓", "Marked complete ✓")}
                    </span>
                  ) : task.access === true ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      {tr("Розблоковано ✓", "Unlocked ✓")}
                    </span>
                  ) : task.access === false ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {tr("Доступ закрито", "Access locked")}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-stone-300 border border-white/15">
                      {tr("Доступ не підтверджено", "Access unconfirmed")}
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
                    {tr(`${task.completedCount} з ${task.totalCount} позначено завершеними`, `${task.completedCount} of ${task.totalCount} marked complete`)}
                    {task.unknownCount > 0 && tr(` · Не підтверджено: ${task.unknownCount}`, ` · Unconfirmed: ${task.unknownCount}`)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {task.evaluatedPrereqs.map((prereq, pIdx) => (
                    <div
                      key={pIdx}
                      className={`text-xs p-2 rounded-lg border flex flex-col gap-0.5 ${
                        prereq.completion === true
                          ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-200"
                          : "bg-white/5 border-white/10 text-stone-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {prereq.completion === true ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          )}
                          <span className="break-words">{prereq.topic}</span>
                        </div>

                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            prereq.completion === true
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {prereq.completion === true ? tr("Позначено завершеним ✓", "Marked complete ✓")
                            : prereq.completion === false ? tr("Не позначено завершеним", "Not marked complete")
                              : tr("Не підтверджено", "Unconfirmed")}
                        </span>
                      </div>

                      <div className="text-[11px] text-stone-300/90 pl-5 break-words leading-relaxed">
                        {prereq.what_to_know ? (
                          <span>💡 {prereq.what_to_know}</span>
                        ) : (
                          <span>{prereq.lesson_title || prereq.topic}</span>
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
                    task.isTaskDone && task.access === true
                      ? "bg-emerald-700/80 hover:bg-emerald-600 text-white shadow-sm border border-emerald-500/40"
                      : task.access === true
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                      : "bg-white/10 hover:bg-white/20 text-stone-200 border border-white/15"
                  }`}
                >
                  {task.isTaskDone && task.access === true ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{tr("Переглянути розв'язок / Повторити", "Review solution / practice")}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1 text-emerald-300" />
                    </>
                  ) : task.access === true ? (
                    <>
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{tr("Розпочати виконання", "Start task")}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </>
                  ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>{task.access === false ? tr("Переглянути задачу (доступ закрито)", "Preview task (access locked)") : tr("Переглянути задачу (доступ не підтверджено)", "Preview task (access unconfirmed)")}</span>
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
