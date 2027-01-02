"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { reviewedCurrentModuleText } from "./reviewedModuleText";
import { isCurrentOffline, useCurrentOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";
import { RoadmapNode, LearningTask, Lesson } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  Compass,
  ArrowRight,
  BookOpen,
  Code2,
  CheckCircle2,
  Clock,
  Brain,
  Sparkles,
  StickyNote,
  ChevronRight,
  Play,
  RotateCcw,
  Lock,
  Layers,
  ListFilter,
} from "lucide-react";
import { TaskKindBadge } from "@/components/tasks/TaskKindBadge";

function CurrentTaskKindBadge({ kind, english }: { kind?: string; english: boolean }) {
  if (!english) return <TaskKindBadge kind={kind} />;
  const label = kind === "thinking" ? "Reasoning"
    : kind === "cognitive" || kind === "abstract_thinking" ? "Cognitive practice"
    : kind === "system_design" || kind === "architecture" ? "System design"
    : kind === "creativity" || kind === "lateral" ? "Creativity" : "Code";
  return <Badge variant={kind === "thinking" ? "warning" : "neutral"}>{label}</Badge>;
}

export default function CurrentModulePage() {
  const { locale } = useTranslation();
  const offline = useCurrentOffline();
  const copy = (uk: string, en: string) => locale === "en" ? en : uk;
  const [node, setNode] = React.useState<RoadmapNode | null>(null);
  const [moduleDisplay, setModuleDisplay] = React.useState<{
    source: RoadmapNode; text: ReturnType<typeof reviewedCurrentModuleText>; failed: boolean;
  } | null>(null);
  const [activeModuleNumber, setActiveModuleNumber] = React.useState(1);
  const [moduleCount, setModuleCount] = React.useState(0);
  const [error, setError] = React.useState(false);
  const [needsRefresh, setNeedsRefresh] = React.useState(false);
  React.useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);
  const [retry, setRetry] = React.useState(0);
  const [noNextStep, setNoNextStep] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const retryFocus = React.useRef(false);
  React.useEffect(() => {
    if (isLoading || !retryFocus.current) return;
    retryFocus.current = false;
    if (document.activeElement === document.body) document.getElementById("current-page-title")?.focus();
  }, [isLoading]);
  const [taskFilter, setTaskFilter] = React.useState<"by_lesson" | "unlocked" | "thinking" | "all">("by_lesson");

  React.useEffect(() => {
    let cancelled = false;
    if (isCurrentOffline()) { setNeedsRefresh(true); setError(true); setIsLoading(false); return; }
    setIsLoading(true);
    setError(false);
    async function loadCurrent() {
      try {
        const { nodes: roadmapNodes } = await api.roadmap();
        if (!Array.isArray(roadmapNodes)) throw new Error("Learning path not confirmed");
        const ordered = [...roadmapNodes].sort((a, b) => a.sequence - b.sequence);
        if (cancelled) return;
        for (const [index, summary] of ordered.entries()) {
          if (!summary.unlocked) continue;
          if (isCurrentOffline()) throw new Error("Connection unavailable");
          const detail = await api.getModule(summary.id);
          if (cancelled) return;
          if (detail.id !== summary.id || !Array.isArray(detail.lessons) || !Array.isArray(detail.tasks)) throw new Error("Module detail not confirmed");
          const needsLesson = (detail.lessons ?? []).some(l => l.is_completed === false);
          const needsTask = (detail.tasks ?? []).some(t => t.status !== "completed");
          if (needsLesson || needsTask) {
            setNode(detail);
            setModuleCount(ordered.length);
            setNoNextStep(false);
            setNeedsRefresh(isCurrentOffline());
            setActiveModuleNumber(index + 1);
            return;
          }
        }
        if (!cancelled) {
          setNode(null);
          setModuleCount(ordered.length);
          setNoNextStep(true);
          setNeedsRefresh(isCurrentOffline());
        }
      } catch {
        if (!cancelled) { setError(true); setNeedsRefresh(true); }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadCurrent();
    return () => { cancelled = true; };
  }, [retry]);

  // Select the current module from canonical progress first. Locale changes
  // fetch only that module's optional display text, not the whole learning path.
  React.useEffect(() => {
    if (!node || locale !== "en" || isCurrentOffline()) return;
    let cancelled = false;
    setModuleDisplay(null);
    api.getModule(node.id, locale).then(detail => {
      if (!cancelled) setModuleDisplay({ source: node, text: reviewedCurrentModuleText(node, detail, locale), failed: false });
    }).catch(() => {
      if (!cancelled) setModuleDisplay({ source: node, text: null, failed: true });
    });
    return () => { cancelled = true; };
  }, [node, locale]);

  const refresh = () => {
    if (isCurrentOffline() || isLoading) return;
    retryFocus.current = true;
    setRetry(n => n + 1);
  };

  if (isLoading && !node && !noNextStep) {
    return (
      <div className="space-y-6 min-w-0 max-w-5xl mx-auto p-3 sm:p-6 motion-safe:animate-pulse">
        <p role="status" className="sr-only">{copy("Завантажуємо навчальний маршрут…", "Loading your learning path…")}</p>
        <div aria-hidden="true" className="h-8 max-w-full w-64 bg-stone-200 rounded"></div>
        <div className="h-44 bg-stone-200 rounded-2xl"></div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-96 bg-stone-200 rounded-2xl"></div>
          <div className="h-96 bg-stone-200 rounded-2xl"></div>
        </div>
      </div>
    );
  }

  if (!node) {
    return (
      <div className="text-center py-16 w-full min-w-0 max-w-xl mx-auto">
        <p id="current-page-title" tabIndex={-1} className="text-stone-600 mb-4 focus-visible:ring-2 focus-visible:ring-indigo-500" role={error ? "alert" : "status"}>
          {offline ? copy("Браузер повідомляє про відсутність з’єднання. Поточний маршрут не підтверджено.", "Your browser reports no connection. The current learning path is unconfirmed.")
            : isLoading ? copy("Оновлюємо навчальний маршрут…", "Refreshing the learning path…")
            : error || needsRefresh ? copy("Не вдалося підтвердити актуальний навчальний маршрут. Спробуйте ще раз.", "Could not confirm your current learning path. Try again.")
            : noNextStep && moduleCount > 0 ? copy("Серед доступних модулів немає незавершених уроків або завдань. Це не оцінка знань: перевірте дорожню карту або повторіть матеріал.", "No unfinished lessons or tasks in the available modules. That is not a mastery assessment; check the roadmap or review what you have learned.")
            : copy("Навчальні модулі поки недоступні.", "Learning modules are not available yet.")}
        </p>
        <div className="mb-3 flex flex-wrap justify-center gap-2">
          <Button type="button" disabled={offline || isLoading} onClick={refresh} className="h-auto min-h-11 max-w-full whitespace-normal py-2">{error || needsRefresh ? copy("Спробувати ще раз", "Try again") : copy("Оновити маршрут", "Refresh path")}</Button>
          {noNextStep && moduleCount > 0 && <Link href="/reviews" className="inline-flex min-h-11 max-w-full items-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500">{copy("До повторень", "Go to review")}</Link>}
        </div>
        <Link href="/roadmap" className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{copy("До дорожньої карти", "View roadmap")}</Link>
      </div>
    );
  }

  const activeDisplay = locale === "en" && moduleDisplay?.source === node ? moduleDisplay : null;
  const moduleText = activeDisplay?.text;
  const tasks = node.tasks || [];
  const lessons = node.lessons || [];
  const completedTasksCount = tasks.filter((t) => t.status === "completed").length;
  const unlockedTasks = tasks.filter((t) => t.is_unlocked);
  const thinkingTasks = tasks.filter((t) => (t.task_kind || t.kind) === "thinking");
  const progressPercent = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  // Next recommended action: prioritize first unlocked task that is not completed!
  const openIncomplete = tasks.filter(t => t.is_unlocked === true && t.status !== "completed");
  const nextUnlockedTask = openIncomplete.find(t => t.status === "in_progress") ?? openIncomplete[0];
  const nextUnfinishedLesson = lessons.find(l => l.is_completed === false);
  const filterCount = taskFilter === "by_lesson" ? tasks.filter(task => (task.task_kind || task.kind) === "thinking" || lessons.some(lesson => lesson.id === task.target_lesson_id)).length
    : taskFilter === "unlocked" ? unlockedTasks.length : taskFilter === "thinking" ? thinkingTasks.length : tasks.length;

  return (
    <div className="w-full min-w-0 max-w-5xl space-y-8 mx-auto">
      <div className="rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-700">
        {offline ? <p role="status" className="text-amber-900">{copy("Браузер повідомляє про відсутність з’єднання. Залишаємо раніше завантажені уроки й завдання; їхня актуальність не підтверджена.", "Your browser reports no connection. Previously loaded lessons and tasks remain visible; freshness is not confirmed.")}</p> :
          isLoading ? <p role="status">{copy("Оновлюємо маршрут; попередні дані залишаються доступними.", "Refreshing your path; previous data remains available.")}</p> :
          needsRefresh || error ? <p role="status" className="text-amber-900">{copy("Актуальність маршруту не підтверджено. Показано попередній завантажений стан; оновіть вручну.", "Path freshness is unconfirmed. Showing the previously loaded state; refresh manually.")}</p> :
          <p role="status">{copy("Навчальний маршрут отримано від сервера.", "Learning path received from the server.")}</p>}
        <Button type="button" variant="secondary" size="sm" disabled={offline || isLoading} onClick={refresh} className="mt-2">{copy("Оновити маршрут", "Refresh path")}</Button>
      </div>
      {/* Header & Quick Resume Hero */}
      <div className="bg-gradient-to-br from-white via-indigo-50/20 to-emerald-50/20 rounded-2xl border border-stone-200 p-4 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-xs font-semibold">
            <Compass className="w-3.5 h-3.5 text-indigo-600" />
            <span>{copy(`МОДУЛЬ ${activeModuleNumber} З ${moduleCount} • ПОТОЧНИЙ ЕТАП`, `MODULE ${activeModuleNumber} OF ${moduleCount} • CURRENT STAGE`)}</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500 font-medium">
            <Clock className="w-4 h-4 text-stone-400" />
            <span>{copy(`Орієнтовно: ~${node.estimated_hours} годин практики`, `Approx. ${node.estimated_hours} hours of practice`)}</span>
          </div>
        </div>

        <h1 id="current-page-title" tabIndex={-1} className="[overflow-wrap:anywhere] text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight mb-2 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {moduleText?.title ?? node.title}
        </h1>
        <p className="text-stone-600 [overflow-wrap:anywhere] text-sm sm:text-base max-w-3xl leading-relaxed mb-6">
          {moduleText?.summary ?? node.summary}
        </p>
        {locale === "en" && (
          <p role="status" className="mb-4 text-xs text-stone-600">
            {moduleText ? "Reviewed English module title and summary. Lesson and task titles below remain source text."
              : offline ? "Ukrainian module source shown offline."
              : !activeDisplay ? "Ukrainian source shown while checking English module text."
              : activeDisplay.failed ? "Could not load English module text; showing Ukrainian source. Refresh to retry."
              : "Reviewed English module text unavailable; showing Ukrainian source."}
          </p>
        )}

        <div className="space-y-2.5 mb-6 max-w-xl">
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-semibold text-stone-700">
            <span>{copy(`Виконано завдань (${completedTasksCount} з ${tasks.length})`, `Tasks completed (${completedTasksCount} of ${tasks.length})`)}</span>
            <span className="text-sm font-bold text-emerald-700">{progressPercent}%</span>
          </div>
          <div role="progressbar" aria-label={copy("Виконано завдань", "Tasks completed")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent} aria-valuetext={copy(`${completedTasksCount} з ${tasks.length}`, `${completedTasksCount} of ${tasks.length}`)} className="h-3 w-full bg-stone-200/90 rounded-full overflow-hidden p-0.5 border border-stone-200">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full motion-safe:transition-all duration-500 shadow-xs"
              style={{ width: `${Math.max(progressPercent, progressPercent > 0 ? 3 : 0)}%` }}
            />
          </div>
        </div>

        {/* Action Button: Jump directly to next action */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-stone-100">
          {nextUnlockedTask ? (
            <Link href={`/tasks/${nextUnlockedTask.id}`} className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:text-base">
              <Play className="w-4 h-4 shrink-0 fill-current" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{nextUnlockedTask.status === "in_progress" ? copy("Продовжити завдання", "Resume task") : copy("Виконати завдання", "Start task")}: «{nextUnlockedTask.title}»</span>
            </Link>
          ) : nextUnfinishedLesson ? (
            <Link href={`/lessons/${nextUnfinishedLesson.id}`} className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:text-base">
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{copy("Продовжити навчання:", "Continue learning:")} «{nextUnfinishedLesson.title}»</span>
            </Link>
          ) : (
            <Link href={`/modules/${encodeURIComponent(node.id)}`} className="inline-flex min-h-11 max-w-full items-center rounded-lg border border-indigo-300 bg-white px-4 py-3 text-sm font-semibold text-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500">
              {copy("Перевірити передумови незавершених завдань", "Check prerequisites for unfinished tasks")}
            </Link>
          )}

          <Link href={`/mentor?prompt=${encodeURIComponent(copy(`Я зараз на модулі "${node.title}". Допоможи спланувати сьогоднішнє заняття.`, `I am studying "${node.title}". Help me plan today’s learning session.`))}`} className="inline-flex min-h-11 max-w-full items-center rounded-md border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-indigo-500">
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
              {copy("План із наставником", "Plan with your mentor")}
            </Link>
        </div>
      </div>

      {/* Main Grid: Lessons & Tasks */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Lessons and Tasks List */}
        <div className="min-w-0 lg:col-span-2 space-y-8">
          {/* Lessons Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-stone-900">
                  {copy(`Теоретичні уроки (${lessons.length})`, `Theory lessons (${lessons.length})`)}
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {lessons.map((lesson, idx) => (
                <Link key={lesson.id} href={`/lessons/${lesson.id}`} className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                  <Card className="p-4 sm:p-5 border-stone-200 hover:border-indigo-300 hover:shadow-xs transition-all bg-white rounded-xl flex items-center justify-between">
                    <div className="min-w-0 flex-1 space-y-1 pr-2 sm:pr-4">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-stone-400">{copy(`УРОК ${idx + 1}`, `LESSON ${idx + 1}`)}</span>
                        <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-stone-900 group-hover:text-indigo-600 transition-colors">
                          {lesson.title}
                        </h3>
                        {lesson.is_completed && (
                          <Badge variant="success">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            {copy("Пройдено", "Completed")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 line-clamp-1">{lesson.outcome}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-indigo-600 font-medium hidden sm:inline">{copy("Читати", "Read")}</span>
                      <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-indigo-600 transition-colors" />
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>

          {/* Tasks Section */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-900">
                    {copy("Практичні завдання", "Practice tasks")}
                  </h2>
                  <p className="text-xs text-stone-500">
                    {copy(`Розблоковано ${unlockedTasks.length} з ${tasks.length} • Виконано ${completedTasksCount}`, `Unlocked ${unlockedTasks.length} of ${tasks.length} • Completed ${completedTasksCount}`)}
                  </p>
                </div>
              </div>

              {/* View Filters */}
              <div role="group" aria-label={copy("Фільтри завдань", "Task filters")} className="flex min-w-0 max-w-full flex-wrap items-center bg-stone-100 p-1 rounded-xl text-xs font-medium">
                <button
                  type="button"
                  aria-pressed={taskFilter === "by_lesson"} onClick={() => setTaskFilter("by_lesson")}
                  className={`min-h-11 max-w-full px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    taskFilter === "by_lesson"
                      ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{copy("По уроках", "By lesson")}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={taskFilter === "unlocked"} onClick={() => setTaskFilter("unlocked")}
                  className={`min-h-11 max-w-full px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    taskFilter === "unlocked"
                      ? "bg-white text-emerald-700 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{copy(`Розблоковані (${unlockedTasks.length})`, `Unlocked (${unlockedTasks.length})`)}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={taskFilter === "thinking"} onClick={() => setTaskFilter("thinking")}
                  className={`min-h-11 max-w-full px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    taskFilter === "thinking"
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs font-semibold"
                      : "text-amber-800 hover:text-amber-900 bg-amber-50/60"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{copy(`🧩 На подумати (${thinkingTasks.length})`, `🧩 Reasoning (${thinkingTasks.length})`)}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={taskFilter === "all"} onClick={() => setTaskFilter("all")}
                  className={`min-h-11 max-w-full px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    taskFilter === "all"
                      ? "bg-white text-stone-900 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>{copy(`Всі (${tasks.length})`, `All (${tasks.length})`)}</span>
                </button>
              </div>
            </div>

            <p role="status" aria-atomic="true" className="text-xs text-stone-600">{filterCount === 0 ? copy("Немає завдань для цього фільтра.", "No tasks for this filter.") : copy(`Показано завдань: ${filterCount}`, `Tasks shown: ${filterCount}`)}</p>
            {/* Filter: BY LESSON */}
            {taskFilter === "by_lesson" && (
              <div className="space-y-6">
                {lessons.map((lesson, lIdx) => {
                  const lessonTasks = tasks.filter((t) => t.target_lesson_id === lesson.id && (t.task_kind || t.kind) !== "thinking");
                  if (lessonTasks.length === 0) return null;
                  const isLessonDone = Boolean(lesson.is_completed);
                  const lessonTasksDone = lessonTasks.filter((t) => t.status === "completed").length;

                  return (
                    <div
                      key={lesson.id}
                      className={`min-w-0 rounded-2xl border p-3 sm:p-5 transition-all ${
                        isLessonDone
                          ? "bg-white border-stone-200/90 shadow-2xs"
                          : "bg-stone-50/70 border-stone-200/60"
                      }`}
                    >
                      {/* Lesson Group Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-stone-100">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-xs font-bold ${
                              isLessonDone
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-stone-200 text-stone-600"
                            }`}
                          >
                            {lIdx + 1}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/lessons/${lesson.id}`}
                                className="min-w-0 max-w-full font-semibold text-sm text-stone-900 hover:text-indigo-600 transition-colors flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-indigo-500"
                              >
                                <span className="min-w-0 [overflow-wrap:anywhere]">{lesson.title}</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                              </Link>
                            </div>
                            <span className="text-[11px] text-stone-500">
                              {copy(`Практика уроку: ${lessonTasksDone} з ${lessonTasks.length} виконано`, `Lesson practice: ${lessonTasksDone} of ${lessonTasks.length} complete`)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isLessonDone ? (
                            <Badge variant="success">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              {copy("Урок пройдено • Практика відкрита", "Lesson complete • Practice available")}
                            </Badge>
                          ) : (
                            <Link href={`/lessons/${lesson.id}`}>
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600" />
                                {copy("Пройдіть урок для розблокування →", "Complete the lesson to unlock →")}
                              </span>
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Tasks of this lesson */}
                      <div className="space-y-2.5">
                        {lessonTasks.map((task) => {
                          const isTaskCompleted = task.status === "completed";
                          const isUnlocked = task.is_unlocked ?? isLessonDone;

                          return (
                            <Link
                              key={task.id}
                              href={`/tasks/${task.id}`}
                              className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                            >
                              <div
                                className={`min-w-0 p-3.5 rounded-xl border transition-all flex flex-col items-start justify-between gap-3 sm:flex-row ${
                                  isTaskCompleted
                                    ? "bg-emerald-50/20 border-emerald-200 hover:border-emerald-300"
                                    : isUnlocked
                                    ? "bg-white border-stone-200 hover:border-indigo-300 hover:shadow-2xs"
                                    : "bg-stone-50/50 border-stone-200/50 opacity-70 hover:opacity-100"
                                }`}
                              >
                                <div className="min-w-0 w-full space-y-1 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4
                                      className={`min-w-0 [overflow-wrap:anywhere] text-sm font-semibold transition-colors ${
                                        isTaskCompleted
                                          ? "text-emerald-950 group-hover:text-emerald-700"
                                          : isUnlocked
                                          ? "text-stone-900 group-hover:text-indigo-600"
                                          : "text-stone-600"
                                      }`}
                                    >
                                      {task.title}
                                    </h4>
                                    {isTaskCompleted && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        {copy("Виконано (+50 XP)", "Completed (+50 XP)")}
                                      </span>
                                    )}
                                    {!isTaskCompleted && isUnlocked && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        {copy("Розблоковано ✓", "Unlocked ✓")}
                                      </span>
                                    )}
                                    {!isUnlocked && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200 flex items-center gap-1">
                                        <Lock className="w-3 h-3 text-stone-400" />
                                        {copy(`Потребує Урок ${lIdx + 1}`, `Requires Lesson ${lIdx + 1}`)}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-stone-500 line-clamp-1">
                                    {task.brief}
                                  </p>
                                </div>

                                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 pt-0.5 sm:shrink-0">
                                  <span className="text-xs text-stone-400 flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" />
                                    {copy(`~${task.estimated_minutes} хв`, `~${task.estimated_minutes} min`)}
                                  </span>
                                  <span className={`inline-flex items-center rounded-md border text-xs min-h-7 px-2.5 ${
                                      isTaskCompleted
                                        ? "text-emerald-800 border-emerald-200 bg-white"
                                        : isUnlocked
                                        ? "bg-indigo-600 text-white"
                                        : "text-stone-400"
                                    }`}
                                  >
                                    {isTaskCompleted ? copy("Повторити", "Review") : isUnlocked ? copy("Виконати", "Start") : copy("Переглянути", "Preview")}
                                  </span>
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Milestone Capstone Block */}
                {(() => {
                  const thinkingTasksList = tasks.filter((t) => (t.task_kind || t.kind) === "thinking");
                  if (thinkingTasksList.length === 0) return null;
                  const thinkingDone = thinkingTasksList.filter((t) => t.status === "completed").length;

                  return (
                    <div className="min-w-0 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-br from-amber-50/50 via-white to-orange-50/30 p-3 sm:p-6 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200/80">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="w-8 h-8 shrink-0 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                            🎯
                          </div>
                          <div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <h3 className="font-bold text-base text-stone-900">
                                {copy("Закріплення перших навичок", "Apply foundational skills")}
                              </h3>
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                                {copy(`${thinkingTasksList.length} комплексних завдань`, `${thinkingTasksList.length} integrated tasks`)}
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5">
                              {copy(`Комплексна практика базових конструкцій: змінні, рядки, розгалуження, цикли та списки без підказок у коді • Виконано ${thinkingDone} з ${thinkingTasksList.length}`, `Integrated practice of foundational concepts • Completed ${thinkingDone} of ${thinkingTasksList.length}`)}
                            </p>
                          </div>
                        </div>

                        <Badge variant="warning">
                          {copy("На подумати (+75 XP)", "Reasoning (+75 XP)")}
                        </Badge>
                      </div>

                      <div className="space-y-2.5">
                        {thinkingTasksList.map((task) => {
                          const isTaskCompleted = task.status === "completed";
                          const isUnlocked = task.is_unlocked ?? true;

                          return (
                            <Link key={task.id} href={`/tasks/${task.id}`} className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                              <div
                                className={`min-w-0 p-3.5 rounded-xl border transition-all flex flex-col items-start justify-between gap-3 sm:flex-row ${
                                  isTaskCompleted
                                    ? "bg-emerald-50/20 border-emerald-200 hover:border-emerald-300"
                                    : "bg-white border-amber-200/90 hover:border-amber-400 hover:shadow-2xs"
                                }`}
                              >
                                <div className="min-w-0 w-full space-y-1 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <CurrentTaskKindBadge kind={task.task_kind || task.kind} english={locale === "en"} />
                                    <h4
                                      className={`min-w-0 [overflow-wrap:anywhere] text-sm font-semibold transition-colors ${
                                        isTaskCompleted
                                          ? "text-emerald-950 group-hover:text-emerald-700"
                                          : "text-stone-900 group-hover:text-amber-800"
                                      }`}
                                    >
                                      {task.title}
                                    </h4>
                                    {isTaskCompleted && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        {copy("Виконано (+75 XP)", "Completed (+75 XP)")}
                                      </span>
                                    )}
                                    {!isTaskCompleted && isUnlocked && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        {copy("Розблоковано ✓", "Unlocked ✓")}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-stone-500 line-clamp-1">{task.brief}</p>
                                </div>

                                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 pt-0.5 sm:shrink-0">
                                  <span className="text-xs text-stone-400 flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" />
                                    {copy(`~${task.estimated_minutes} хв`, `~${task.estimated_minutes} min`)}
                                  </span>
                                  <span className={`inline-flex items-center rounded-md border text-xs min-h-7 px-2.5 ${
                                      isTaskCompleted
                                        ? "text-emerald-800 border-emerald-200 bg-white"
                                        : "bg-amber-600 text-white"
                                    }`}
                                  >
                                    {isTaskCompleted ? copy("Повторити", "Review") : copy("Виконати", "Start")}
                                  </span>
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Filter: UNLOCKED, THINKING, or ALL */}
            {taskFilter !== "by_lesson" && (
              <div className="space-y-3">
                {(taskFilter === "unlocked"
                  ? unlockedTasks
                  : taskFilter === "thinking"
                  ? thinkingTasks
                  : tasks
                ).map((task) => {
                  const isTaskCompleted = task.status === "completed";
                  const isUnlocked = task.is_unlocked ?? true;
                  const isThinking = (task.task_kind || task.kind) === "thinking";

                  return (
                    <Link key={task.id} href={`/tasks/${task.id}`} className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                      <Card
                        className={`min-w-0 p-3 sm:p-5 transition-all rounded-xl ${
                          isTaskCompleted
                            ? "border-emerald-200 bg-emerald-50/10 hover:border-emerald-300"
                            : isThinking
                            ? "border-amber-200/90 bg-amber-50/20 hover:border-amber-400 hover:shadow-2xs"
                            : isUnlocked
                            ? "border-stone-200 hover:border-indigo-300 bg-white shadow-2xs"
                            : "border-stone-200/60 bg-stone-50/60 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row">
                          <div className="min-w-0 w-full space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <CurrentTaskKindBadge kind={task.task_kind || task.kind} english={locale === "en"} />
                              {task.target_lesson_title && (
                                <span className="min-w-0 max-w-full [overflow-wrap:anywhere] text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200/60">
                                  {task.target_lesson_seq ? copy(`Урок ${task.target_lesson_seq}`, `Lesson ${task.target_lesson_seq}`) : copy("Урок", "Lesson")}: {task.target_lesson_title}
                                </span>
                              )}
                              <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-stone-900 group-hover:text-indigo-600 transition-colors">
                                {task.title}
                              </h3>
                              {isTaskCompleted && (
                                <Badge variant="success">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  {copy("Виконано (+50 XP)", "Completed (+50 XP)")}
                                </Badge>
                              )}
                              {!isTaskCompleted && isUnlocked && (
                                <Badge variant="info">
                                  {copy("Розблоковано ✓", "Unlocked ✓")}
                                </Badge>
                              )}
                              {!isUnlocked && (
                                <Badge variant="neutral">
                                  <Lock className="w-3 h-3 mr-1 text-stone-400" />
                                  {copy("Заблоковано", "Locked")}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                              {task.brief}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-stone-400 shrink-0 pt-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{copy(`~${task.estimated_minutes} хв`, `~${task.estimated_minutes} min`)}</span>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Module Quick Tools */}
        <div className="min-w-0 space-y-6">
          {/* Knowledge Check Card */}
          <Card className="min-w-0 p-3 sm:p-6 bg-gradient-to-br from-white to-amber-50/40 border border-amber-200/80 shadow-xs rounded-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-600">
              <Brain className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">{copy("Перевірка знань", "Knowledge check")}</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {copy("Пройдіть тематичний тест для цього модуля. Запитання розраховані на перевірку реального розуміння бекенд-концепцій.", "Try the module quiz to check your understanding of backend concepts.")}
            </p>
            <Link href={`/modules/${node.id}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-amber-600 focus-visible:ring-2 focus-visible:ring-indigo-500">
                {copy("Пройти квіз модуля", "Take module quiz")}
              </Link>
          </Card>

          {/* Module Notes Card */}
          <Card className="min-w-0 p-3 sm:p-6 bg-white border border-stone-200 shadow-xs rounded-2xl space-y-4">
            <div className="flex items-center gap-2 text-indigo-600">
              <StickyNote className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">{copy("Нотатки до модуля", "Module notes")}</h3>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              {copy("Записуйте важливі інсайти, фрагменти коду та нюанси, щоб пізніше скласти персональний квіз на пригадування.", "Record insights, code examples and details for a personal recall quiz later.")}
            </p>
            <Link href={`/notes?module=${node.id}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-stone-200 bg-white px-4 py-2 text-center text-sm font-medium text-stone-700 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-indigo-500">
                {copy("Відкрити нотатки", "Open notes")}
              </Link>
          </Card>

          {/* Market Relevance */}
          <Card className="min-w-0 p-3 sm:p-6 bg-stone-50/80 border border-stone-200 rounded-2xl space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {copy("Чому це питають на співбесідах:", "Why this matters in interviews:")}
            </h4>
            <p className="text-xs text-stone-700 leading-relaxed">
              {node.market_relevance}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
