"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { isModuleOffline, useModuleOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";
import { api, ApiError } from "@/lib/api";
import { RoadmapNode, RetentionQuiz } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { QuizFollowup } from "@/components/tasks/QuizFollowup";
import { MarkdownView } from "@/components/ui/MarkdownView";
import {
  BookOpen,
  Code,
  Brain,
  Play,
  CheckCircle,
  ArrowLeft,
  Lock,
  ArrowRight,
  CheckCircle2,
  Layers,
  ListFilter,
  Sparkles,
  Search,
  ArrowUpDown,
  Clock,
} from "lucide-react";
import { TaskKindBadge } from "@/components/tasks/TaskKindBadge";
import { Task } from "@/lib/types";

function ModuleTaskKindBadge({ kind, english }: { kind?: string; english: boolean }) {
  if (!english) return <TaskKindBadge kind={kind} />;
  const label = kind === "thinking" ? "Reasoning" : kind === "cognitive" || kind === "abstract_thinking" ? "Cognitive practice"
    : kind === "system_design" || kind === "architecture" ? "System design" : kind === "creativity" || kind === "lateral" ? "Creativity" : "Code";
  return <Badge variant={kind === "thinking" ? "warning" : "neutral"}>{label}</Badge>;
}

function CapabilityMap({ node }: { node: RoadmapNode }) {
  const { locale } = useTranslation();
  const copy = (uk: string, en: string) => locale === "en" ? en : uk;
  const lessons = node.lessons ?? [];
  const tasks = node.tasks ?? [];
  const firstPractice = tasks.find(t => t.is_unlocked === true && t.status !== "completed");
  const firstLesson = lessons.find(l => !l.is_completed);
  const [selection, setSelection] = React.useState<string | null>(null);
  const lesson = lessons.find(l => l.id === selection)
    ?? lessons.find(l => l.id === firstPractice?.target_lesson_id)
    ?? firstLesson ?? lessons[0];
  const lessonTasks = lesson
    ? tasks.filter(t => t.target_lesson_id === lesson.id)
    : tasks;
  const focusTask = lessonTasks.find(t => t.is_unlocked === true && t.status !== "completed")
    ?? lessonTasks.find(t => t.is_unlocked === true)
    ?? lessonTasks[0];
  const criteria = focusTask?.acceptance_criteria ?? [];
  const next = firstPractice
    ? { href: `/tasks/${firstPractice.id}`, title: firstPractice.title, label: copy("Доступна практика", "Available practice") }
    : firstLesson
      ? { href: `/lessons/${firstLesson.id}`, title: firstLesson.title, label: copy("Наступний урок", "Next lesson") }
      : null;

  return (
    <section aria-labelledby="capability-heading" className="min-w-0 rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <div className="bg-stone-950 p-4 sm:p-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{copy("Карта навичок · AI-рев’ю", "Capability map · AI review")}</p>
        <h2 id="capability-heading" className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">{copy("Що ти зможеш перевіряти в коді", "What you will learn to verify in code")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-300">{copy("Обери тему, прочитай мету уроку й критерії реального завдання. Використовуй їх, щоб поставити задачу AI та оцінити його результат. Завершення уроку не доводить засвоєння.", "Choose a topic and read the lesson outcome and real task criteria. Use them to brief AI and assess its result. Lesson completion does not prove mastery.")}</p>
      </div>
      <div className="grid min-w-0 gap-5 p-3 sm:p-7 lg:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="capability-lesson" className="block text-xs font-semibold uppercase tracking-wide text-stone-500">{copy("Тема модуля", "Module topic")}</label>
          {lessons.length > 0 && lesson ? <>
            <select id="capability-lesson" className="mt-2 min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 bg-white p-3 text-sm text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500" value={lesson.id} onChange={e => setSelection(e.target.value)}>
              {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            <h3 className="mt-5 text-sm font-semibold text-stone-500">{copy("Мета уроку", "Lesson outcome")}</h3>
            <p className="mt-2 [overflow-wrap:anywhere] text-sm leading-relaxed text-stone-800">{lesson.outcome || copy("Мету для цього уроку не зазначено.", "No outcome was provided for this lesson.")}</p>
            <Link href={`/lessons/${lesson.id}`} className="mt-3 inline-flex min-h-11 max-w-full items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline focus-visible:ring-2 focus-visible:ring-indigo-500">{copy("Відкрити урок", "Open lesson")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </> : <p className="mt-3 text-sm text-stone-600">{copy("Для модуля ще немає уроків.", "No lessons are available for this module.")}</p>}
        </div>
        <div className="min-w-0 rounded-xl bg-stone-50 border border-stone-200 p-4">
          <h3 className="text-sm font-semibold text-stone-900">{copy("Що перевірити в змінах AI", "What to check in AI changes")}</h3>
          {focusTask ? <>
            <p className="mt-2 [overflow-wrap:anywhere] font-semibold text-stone-900">{focusTask.title}</p>
            <p className="mt-1 text-xs text-stone-500">{copy("Авторські критерії приймання · не оцінка навички", "Authored acceptance criteria · not a skill assessment")}</p>
            {criteria.length > 0 ? <ul className="mt-3 space-y-2 text-sm text-stone-700">{criteria.map((criterion, i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-600">□</span><span className="min-w-0 [overflow-wrap:anywhere]">{criterion}</span></li>)}</ul> : <p className="mt-3 text-sm text-stone-600">{copy("У завданні не зазначено критеріїв.", "No criteria were provided for this task.")}</p>}
            {focusTask.is_unlocked === true ? <Link href={`/tasks/${focusTask.id}`} className="mt-3 inline-flex min-h-11 max-w-full items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline focus-visible:ring-2 focus-visible:ring-indigo-500">{copy("Перейти до завдання", "Open task")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link> : <p className="mt-3 text-xs text-stone-600">{copy("Практика ще не розблокована.", "Practice is not unlocked yet.")}</p>}
          </> : <p className="mt-3 text-sm text-stone-600">{copy("Для цієї теми немає пов’язаного практичного завдання. Почни з мети уроку.", "No linked practice for this topic. Start with its lesson outcome.")}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-5 py-4 sm:px-7">
        {next ? <>
          <div className="min-w-0"><p className="text-xs text-stone-500">{next.label}</p><p className="[overflow-wrap:anywhere] font-semibold text-stone-900">{next.title}</p></div>
          <Link href={next.href} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700">{copy("Продовжити", "Continue")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </> : <><p className="text-sm text-stone-600">{copy("Немає наступної доступної практики чи незавершеного уроку. Переглянь матеріал або карту знань.", "No available practice or unfinished lesson. Review the content or roadmap.")}</p><Link href="/roadmap" className="font-semibold text-indigo-700 hover:underline">{copy("До карти знань", "View roadmap")}</Link></>}
      </div>
    </section>
  );
}

export default function ModulePage() {
  const params = useParams();
  const id = params.id as string;
  return <ModuleWorkspace key={id} id={id} />;
}

type ModuleDetail = RoadmapNode & { module_text_locale?: string };

function ModuleWorkspace({ id }: { id: string }) {
  const { locale } = useTranslation();
  const copy = (uk: string, en: string) => locale === "en" ? en : uk;
  const offline = useModuleOffline();
  
  const [node, setNode] = React.useState<ModuleDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [needsRefresh, setNeedsRefresh] = React.useState(false);
  const moduleRequest = React.useRef(0);
  const requestedLocale = React.useRef(locale);
  React.useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);

  // Task filter & sorting state
  const [taskFilter, setTaskFilter] = React.useState<"by_lesson" | "unlocked" | "thinking" | "completed" | "all">("by_lesson");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"sequence" | "time" | "xp">("sequence");

  // Quiz modal state
  const [quizOpen, setQuizOpen] = React.useState(false);
  const [quizRun, setQuizRun] = React.useState<RetentionQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = React.useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = React.useState<RetentionQuiz | null>(null);
  const [quizError, setQuizError] = React.useState<string | null>(null);
  const [quizLoading, setQuizLoading] = React.useState(false);
  const [quizSubmitting, setQuizSubmitting] = React.useState(false);
  const [requestedMode, setRequestedMode] = React.useState<"learning" | "diagnostic" | null>(null);
  const [quizStartFailed, setQuizStartFailed] = React.useState(false);
  const quizLock = React.useRef(false);
  const quizBody = React.useRef<HTMLDivElement>(null);
  const quizTrigger = React.useRef<HTMLElement | null>(null);
  const closeQuiz = React.useCallback(() => setQuizOpen(false), []);
  const quizTitle = copy(`Квіз: ${node?.title ?? ""}`, `Quiz: ${node?.title ?? ""}`);
  React.useEffect(() => {
    if (!quizOpen) { quizTrigger.current?.focus(); quizTrigger.current = null; return; }
    const dialog = quizBody.current?.closest<HTMLElement>('[role="dialog"]');
    if (!dialog) return;
    dialog.setAttribute("aria-label", quizTitle);
    dialog.querySelector<HTMLButtonElement>('button[aria-label="Закрити"], button[aria-label="Close quiz"]')?.setAttribute("aria-label", locale === "en" ? "Close quiz" : "Закрити");
    if (!dialog.contains(document.activeElement)) quizBody.current?.focus();
    function keepTabInQuiz(event: KeyboardEvent) {
      if (event.key !== "Tab" || !dialog) return;
      const candidates = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
      const first = candidates[0], last = candidates[candidates.length - 1];
      if (!first || !last) return;
      if (first === last) { event.preventDefault(); first.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === quizBody.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    dialog.addEventListener("keydown", keepTabInQuiz);
    return () => dialog.removeEventListener("keydown", keepTabInQuiz);
  }, [quizOpen, quizTitle, locale]);
  React.useEffect(() => {
    if (quizOpen && (document.activeElement === document.body || document.activeElement === quizBody.current)) {
      quizBody.current?.querySelector<HTMLElement>("[data-quiz-stage]")?.focus();
    }
  }, [quizOpen, quizLoading, quizResult, quizRun]);

  const fetchModule = React.useCallback(() => {
    // Use the current language even when an earlier quiz submission finishes later.
    const requested = requestedLocale.current;
    const request = ++moduleRequest.current;
    if (isModuleOffline()) {
      setLoadFailed(true);
      setNeedsRefresh(true);
      setIsLoading(false);
      return;
    }
    setLoadFailed(false);
    setIsLoading(true);
    api.getModule(id, requested)
      .then(detail => {
        if (request !== moduleRequest.current) return;
        if (detail.id !== id || !Array.isArray(detail.lessons) || !Array.isArray(detail.tasks)
            || typeof detail.title !== "string" || !detail.title.trim()
            || typeof detail.summary !== "string"
            || (detail.module_text_locale !== undefined && detail.module_text_locale !== "uk"
                && detail.module_text_locale !== requested)) {
          throw new Error("Incomplete module");
        }
        // An older API has only canonical Ukrainian metadata; never infer English from the request.
        setNode({ ...detail, module_text_locale: detail.module_text_locale ?? "uk" });
        setNeedsRefresh(isModuleOffline());
      })
      .catch(() => {
        if (request !== moduleRequest.current) return;
        setLoadFailed(true);
        setNeedsRefresh(true);
      })
      .finally(() => {
        if (request === moduleRequest.current) setIsLoading(false);
      });
  }, [id]);

  React.useEffect(() => {
    requestedLocale.current = locale;
    fetchModule();
    return () => { moduleRequest.current += 1; };
  }, [fetchModule, locale]);

  const handleOpenQuiz = async (mode: "learning" | "diagnostic") => {
    if (isModuleOffline() || quizLock.current) return;
    quizLock.current = true;
    if (!quizOpen) quizTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuizOpen(true);
    setRequestedMode(mode);
    setQuizError(null);
    setQuizStartFailed(false);
    setQuizLoading(true);
    try {
      const next = await api.startRetentionQuiz(id, mode);
      setQuizRun(next);
      setQuizResult(null);
      setQuizAnswers({});
    } catch (err) {
      setQuizStartFailed(true);
      setQuizError(err instanceof ApiError && err.code === "no_learned_quiz_content"
        ? copy("Спочатку завершіть урок цього модуля або відкрийте діагностичний квіз.", "Complete a lesson in this module or open a diagnostic quiz first.")
        : err instanceof ApiError && err.code === "no_published_quiz_items"
          ? copy("Для цієї теми ще немає перевірених питань з вибором відповіді.", "No reviewed multiple-choice questions are available for this topic yet.")
          : copy("Створення квізу не підтверджено. Сервер міг отримати запит; повторіть вручну.", "Quiz start not confirmed. The server may have received the request; retry manually."));
    } finally {
      quizLock.current = false;
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quizRun || quizLock.current || isModuleOffline()) return;
    quizLock.current = true;
    setQuizStartFailed(false);
    setQuizSubmitting(true); setQuizError(null);
    try {
      const answers = Object.entries(quizAnswers).map(([item_id, option_id]) => ({ item_id, option_id }));
      const res = await api.submitRetentionQuiz(quizRun.id, quizRun.version, answers);
      setQuizResult(res);
      if (quizRun.mode === "learning") fetchModule();
    } catch {
      setQuizError(copy("Надсилання не підтверджено. Вибрані відповіді залишилися тут; сервер міг отримати запит. Повторіть вручну.", "Submission was not confirmed. Your selected answers remain here; the server may already have received the request. Retry manually."));
    } finally {
      quizLock.current = false;
      setQuizSubmitting(false);
    }
  };

  if (isLoading && !node) return <div className="animate-pulse p-8 text-stone-500">{copy("Завантаження модуля...", "Loading module...")}</div>;
  if (!node) return <div className="p-8 space-y-3 text-stone-600"><p role="alert">{offline ? copy("Браузер повідомляє про відсутність з’єднання. Модуль не завантажено.", "Your browser reports no connection. Module not loaded.") : copy("Не вдалося завантажити модуль.", "Could not load the module.")}</p><Button type="button" disabled={offline || isLoading} onClick={fetchModule}>{copy("Повторити", "Retry")}</Button><Link href="/roadmap" className="block underline">{copy("До карти знань", "View roadmap")}</Link></div>;

  const moduleTextLocale = node.module_text_locale ?? "uk";
  const tasks = node.tasks || [];
  const lessons = node.lessons || [];
  const totalTasks = tasks.length || node.task_count || 0;
  const doneTasks = tasks.length > 0 ? tasks.filter((t) => t.status === "completed").length : node.completed_tasks;
  const totalLessons = lessons.length;
  const doneLessons = lessons.filter((l) => l.is_completed).length;

  const totalItems = totalTasks + totalLessons;
  const doneItems = doneTasks + doneLessons;
  const progress = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  const completedTasks = tasks.filter((t) => t.status === "completed");
  const unlockedTasks = tasks.filter((t) => t.is_unlocked || t.status === "completed");
  const thinkingTasks = tasks.filter((t) => (t.task_kind || t.kind) === "thinking");

  const matchesSearch = (task: Task) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (task.title || "").toLowerCase().includes(q) ||
      (task.brief || "").toLowerCase().includes(q) ||
      (task.id || "").toLowerCase().includes(q)
    );
  };

  const sortTasks = (taskList: Task[]) => {
    const list = [...taskList];
    if (sortBy === "time") {
      return list.sort((a, b) => (a.estimated_minutes || 0) - (b.estimated_minutes || 0));
    }
    if (sortBy === "xp") {
      return list.sort((a, b) => {
        const xpA = 50 + (a.bonus_xp || 0);
        const xpB = 50 + (b.bonus_xp || 0);
        return xpB - xpA;
      });
    }
    return list;
  };

  const renderTaskCard = (task: Task) => {
    const isCompleted = task.status === "completed";
    const isUnlocked = task.is_unlocked || isCompleted;
    const isThinking = (task.task_kind || task.kind) === "thinking";
    const xpReward = 50 + (task.bonus_xp || 0);

    return (
      <Link key={task.id} href={`/tasks/${task.id}`} className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
        <div
          className={`min-w-0 p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col items-start justify-between gap-3 sm:flex-row ${
            isCompleted
              ? "bg-emerald-50/20 border-emerald-200 hover:border-emerald-300"
              : isThinking
              ? "bg-amber-50/30 border-amber-200/90 hover:border-amber-400 hover:shadow-2xs"
              : isUnlocked
              ? "bg-white border-stone-200 hover:border-indigo-300 hover:shadow-2xs"
              : "bg-stone-50/60 border-stone-200/50 opacity-70 hover:opacity-100"
          }`}
        >
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ModuleTaskKindBadge kind={task.task_kind || task.kind} english={locale === "en"} />
              <h4
                className={`min-w-0 [overflow-wrap:anywhere] text-sm font-semibold transition-colors ${
                  isCompleted
                    ? "text-emerald-950 group-hover:text-emerald-700"
                    : isThinking
                    ? "text-stone-900 group-hover:text-amber-800"
                    : isUnlocked
                    ? "text-stone-900 group-hover:text-indigo-600"
                    : "text-stone-600"
                }`}
              >
                {task.title}
              </h4>

              {isCompleted && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  {copy(`Виконано (+${xpReward} XP)`, `Completed (+${xpReward} XP)`)}
                </span>
              )}
              {!isCompleted && isUnlocked && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {copy("Розблоковано ✓", "Unlocked ✓")}
                </span>
              )}
              {!isUnlocked && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-stone-400" />
                  {copy("Заблоковано", "Locked")}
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
            <span className={`inline-flex min-h-7 items-center rounded-md border text-xs px-2.5 ${
                isCompleted
                  ? "text-emerald-800 border-emerald-200 bg-white"
                  : isThinking
                  ? "bg-amber-600 text-white"
                  : isUnlocked
                  ? "bg-indigo-600 text-white"
                  : "text-stone-400"
              }`}
            >
              {isCompleted ? copy("Повторити", "Review") : isUnlocked ? copy("Виконати", "Start") : copy("Переглянути", "Preview")}
            </span>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <div className="w-full min-w-0 space-y-8">
      <div className="rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-700">
        {offline ? <p role="status" className="text-amber-900">{copy("Браузер повідомляє про відсутність з’єднання. Завантажені уроки, завдання, фільтри й відповіді квізу доступні; свіжість не підтверджено. Надсилання потребує зв’язку.", "Your browser reports no connection. Loaded lessons, tasks, filters and quiz answers remain available; freshness is not confirmed. Submission needs connectivity.")}</p> :
          isLoading ? <p role="status">{copy("Оновлюємо модуль; попередні дані збережено.", "Refreshing the module; previous data remains visible.")}</p> :
          loadFailed || needsRefresh ? <p role="status" className="text-amber-900">{copy("Актуальність модуля не підтверджено. Оновіть вручну.", "Module freshness is unconfirmed. Refresh manually.")}</p> :
          <p role="status">{copy("Модуль отримано від сервера.", "Module received from the server.")}</p>}
        <Button type="button" variant="secondary" size="sm" className="mt-2" disabled={offline || isLoading || quizSubmitting} onClick={fetchModule}>{copy("Оновити модуль", "Refresh module")}</Button>
      </div>
      {/* Back button */}
      <div>
        <Link href="/roadmap" className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1.5" /> {copy("Назад до карти", "Back to roadmap")}
        </Link>
      </div>

      {/* Header */}
      <div className="min-w-0 bg-white p-4 sm:p-8 rounded-2xl border border-stone-200 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5">
          <BookOpen className="w-48 h-48" />
        </div>
        <div className="relative z-10 max-w-3xl">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <Badge variant="info">{copy(`Модуль #${node.sequence}`, `Module #${node.sequence}`)}</Badge>
            <span className="text-sm font-medium text-stone-500">{copy(`~${node.estimated_hours} годин`, `~${node.estimated_hours} hours`)}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
              {copy(`${doneLessons}/${totalLessons} уроків • ${doneTasks}/${totalTasks} завдань`, `${doneLessons}/${totalLessons} lessons • ${doneTasks}/${totalTasks} tasks`)}
            </span>
          </div>
          <p role="status" className="mb-3 text-xs font-medium text-stone-600">
            {moduleTextLocale === "en"
              ? copy("Назва й опис — перевірений англійський переклад; уроки й завдання залишаються оригінальними.", "Title and summary: reviewed English. Lesson and task listings remain in the source language.")
              : locale === "en"
                ? "Title and summary: Ukrainian source. Reviewed English text has not been received."
                : "Назва й опис — український оригінал."}
            {moduleTextLocale !== locale && (offline || loadFailed || needsRefresh || isLoading)
              ? copy(" Попередній текст збережено до підтвердженого оновлення.", " Previous text retained until a confirmed refresh.")
              : ""}
          </p>
          <h1 lang={moduleTextLocale} className="[overflow-wrap:anywhere] text-2xl sm:text-3xl font-bold text-stone-900 mb-4">{node.title}</h1>
          <p lang={moduleTextLocale} className="[overflow-wrap:anywhere] text-base sm:text-lg text-stone-600 mb-8">{node.summary}</p>
          
          <div className="max-w-md" role="progressbar" aria-label={copy("Виконані уроки й завдання", "Completed lessons and tasks")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={copy(`${doneItems} з ${totalItems}`, `${doneItems} of ${totalItems}`)}>
            <ProgressBar progress={progress} label={copy("Виконані уроки й завдання", "Completed lessons and tasks")} />
          </div>
        </div>
      </div>

      <CapabilityMap key={node.id} node={node} />

      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="min-w-0 lg:col-span-2 space-y-8">
          {/* Lessons */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                {copy("Теоретичні уроки", "Theory lessons")}
              </h2>
              <span className="text-xs font-semibold text-stone-500">
                {copy(`Завершено: ${doneLessons} з ${totalLessons}`, `Completed: ${doneLessons} of ${totalLessons}`)}
              </span>
            </div>
            <div className="space-y-3">
              {node.lessons?.map((lesson) => (
                <Link key={lesson.id} href={`/lessons/${lesson.id}`} className="block min-w-0 rounded-xl group focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                  <Card
                    className={`p-4 transition-all group-hover:shadow-sm ${
                      lesson.is_completed
                        ? "border-emerald-200/90 bg-emerald-50/20 hover:border-emerald-300"
                        : "hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex min-w-0 flex-col justify-between items-start gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <Badge variant={lesson.is_completed ? "success" : "neutral"}>
                            {lesson.is_completed ? (
                              <span className="flex items-center gap-1">
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                {copy("Завершено", "Completed")}
                              </span>
                            ) : (
                              copy("Не розпочато", "Not started")
                            )}
                          </Badge>
                        </div>
                        <h3
                          className={`min-w-0 [overflow-wrap:anywhere] font-semibold transition-colors ${
                            lesson.is_completed
                              ? "text-stone-900 group-hover:text-emerald-700"
                              : "text-stone-900 group-hover:text-indigo-600"
                          }`}
                        >
                          {lesson.title}
                        </h3>
                        <p className="text-sm text-stone-500 mt-1 line-clamp-1">{lesson.outcome}</p>
                      </div>
                      <span className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs ${
                          lesson.is_completed ? "text-emerald-700 border-emerald-200 bg-white" : ""
                        }`}
                      >
                        {lesson.is_completed ? copy("Повторити", "Review") : copy("Читати", "Read")} <Play className="w-3.5 h-3.5 ml-1" />
                      </span>
                    </div>
                  </Card>
                </Link>
              ))}
              {(!node.lessons || node.lessons.length === 0) && (
                <p className="text-stone-500 text-sm">{copy("Немає уроків для цього модуля.", "No lessons in this module.")}</p>
              )}
            </div>
          </section>

          {/* Tasks Section with View Filters & Grouping */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Code className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-900">
                    {copy("Практичні завдання", "Practice tasks")}
                  </h2>
                  <p className="text-xs text-stone-500">
                    {copy(`Розблоковано ${unlockedTasks.length} з ${tasks.length} • Виконано ${completedTasks.length} • 🧩 На подумати: ${thinkingTasks.length}`, `Unlocked ${unlockedTasks.length} of ${tasks.length} • Completed ${completedTasks.length} • 🧩 Reasoning: ${thinkingTasks.length}`)}
                  </p>
                </div>
              </div>

              {/* View Filters */}
              <div role="group" aria-label={copy("Фільтри завдань", "Task filters")} className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl text-xs font-medium">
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
                  aria-pressed={taskFilter === "completed"} onClick={() => setTaskFilter("completed")}
                  className={`min-h-11 max-w-full px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    taskFilter === "completed"
                      ? "bg-white text-emerald-800 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{copy(`Виконані (${completedTasks.length})`, `Completed (${completedTasks.length})`)}</span>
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

            {/* Search and Sort Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="relative w-full min-w-0 max-w-sm sm:flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label={copy("Пошук завдань за назвою чи умовою", "Search by task title or brief")}
                  placeholder={copy("Пошук завдань за назвою чи умовою...", "Search by task title or brief...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="min-h-11 w-full text-xs pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>

              {taskFilter !== "by_lesson" && (
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                  <span className="font-medium">{copy("Сортування:", "Sort:")}</span>
                  <select
                    aria-label={copy("Сортування", "Sort")}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "sequence" | "time" | "xp")}
                    className="min-h-11 min-w-0 max-w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-700 font-medium focus:outline-none focus:border-indigo-400 cursor-pointer"
                  >
                    <option value="sequence">{copy("За порядком програми", "Course order")}</option>
                    <option value="time">{copy("За часом виконання", "Estimated time")}</option>
                    <option value="xp">{copy("За нагородою XP", "XP reward")}</option>
                  </select>
                </div>
              )}
            </div>

            {/* View: BY LESSON */}
            {taskFilter === "by_lesson" && (
              <div className="space-y-6 pt-2">
                {lessons.map((lesson, lIdx) => {
                  const lessonTasks = tasks
                    .filter((t) => t.target_lesson_id === lesson.id && (t.task_kind || t.kind) !== "thinking")
                    .filter(matchesSearch);
                  if (lessonTasks.length === 0 && searchQuery) return null;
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
                            className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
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
                                className="font-semibold text-sm text-stone-900 hover:text-indigo-600 transition-colors flex items-center gap-1.5"
                              >
                                <span className="min-w-0 [overflow-wrap:anywhere]">{lesson.title}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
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
                              <CheckCircle className="w-3 h-3 mr-1 text-emerald-600" />
                              {copy("Урок пройдено • Практика відкрита", "Lesson completed • Practice available")}
                            </Badge>
                          ) : (
                            <Link href={`/lessons/${lesson.id}`}>
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600" />
                                {copy("Пройдіть урок для розблокування →", "Complete lesson to unlock →")}
                              </span>
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Tasks of this lesson */}
                      <div className="space-y-2.5">
                        {lessonTasks.map((task) => renderTaskCard(task))}
                      </div>
                    </div>
                  );
                })}

                {/* Milestone Capstone Block */}
                {(() => {
                  const thinkingTasksList = tasks
                    .filter((t) => (t.task_kind || t.kind) === "thinking")
                    .filter(matchesSearch);
                  if (thinkingTasksList.length === 0) return null;
                  const thinkingDone = thinkingTasksList.filter((t) => t.status === "completed").length;

                  return (
                    <div className="min-w-0 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-br from-amber-50/50 via-white to-orange-50/30 p-3 sm:p-6 shadow-xs space-y-4">
                      {/* Milestone Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200/80">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                            🎯
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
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

                      {/* Tasks of this milestone */}
                      <div className="space-y-2.5">
                        {thinkingTasksList.map((task) => renderTaskCard(task))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* View: Flat Views (unlocked, thinking, completed, all) */}
            {taskFilter !== "by_lesson" && (
              <div className="space-y-3 pt-2">
                {(() => {
                  let filtered = tasks.filter(matchesSearch);
                  if (taskFilter === "unlocked") {
                    filtered = filtered.filter((t) => t.is_unlocked || t.status === "completed");
                  } else if (taskFilter === "thinking") {
                    filtered = filtered.filter((t) => (t.task_kind || t.kind) === "thinking");
                  } else if (taskFilter === "completed") {
                    filtered = filtered.filter((t) => t.status === "completed");
                  }
                  const sorted = sortTasks(filtered);

                  if (sorted.length === 0) {
                    return (
                      <div className="text-center py-12 bg-stone-50 rounded-2xl border border-stone-200/60 p-6">
                        <p className="text-stone-500 text-sm font-medium">{copy("За цим фільтром завдань не знайдено.", "No tasks match this filter.")}</p>
                      </div>
                    );
                  }

                  return sorted.map((task) => renderTaskCard(task));
                })()}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <div className="min-w-0 space-y-6">
          <Card className="bg-gradient-to-br from-white to-amber-50/40 border border-amber-200/70 p-3 sm:p-6 shadow-xs rounded-2xl">
            <div className="flex items-center gap-2 mb-3 text-amber-600">
              <Brain className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">{copy("Перевірка знань", "Knowledge check")}</h3>
            </div>
            <p className="text-sm text-stone-600 mb-6 leading-relaxed">
              {copy("Навчальний квіз перевіряє пройдені уроки. Діагностика може показати нові теми, але не додає їх у повторення.", "Learning quizzes cover completed lessons. Diagnostics may reveal new topics without adding them to review.")}
            </p>
            <Button
              onClick={() => handleOpenQuiz("learning")}
              disabled={doneLessons === 0 || offline || quizLoading || quizSubmitting}
              className="h-auto min-h-11 max-w-full whitespace-normal py-2 w-full bg-amber-500 hover:bg-amber-600 text-white border-none font-semibold shadow-xs"
            >
              {copy("Пройти квіз модуля", "Take module quiz")}
            </Button>
            {doneLessons === 0 && <p className="mt-2 text-xs text-stone-500">{copy("Навчальний квіз відкриється після першого пройденого уроку.", "The learning quiz unlocks after the first completed lesson.")}</p>}
            <Button variant="secondary" disabled={offline || quizLoading || quizSubmitting} onClick={() => handleOpenQuiz("diagnostic")}
              className="mt-2 h-auto min-h-11 max-w-full whitespace-normal py-2 w-full border-amber-200 text-amber-900">
              {copy("Діагностичний квіз", "Diagnostic quiz")}
            </Button>
            {!quizOpen && (quizRun || quizResult) && <Button type="button" variant="secondary" className="mt-2 w-full" onClick={() => { quizTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setQuizOpen(true); }}>{quizResult ? copy("Переглянути останній результат", "View last result") : copy("Продовжити відкритий квіз", "Resume open quiz")}</Button>}
          </Card>

          <Card className="min-w-0 p-3 sm:p-6 bg-stone-50 border-stone-200">
            <h3 className="font-bold text-stone-900 mb-2">{copy("Навіщо це на ринку?", "Why it matters in the job market")}</h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              {node.market_relevance}
            </p>
          </Card>
        </div>
      </div>

      {/* Quiz Modal */}
      <Modal isOpen={quizOpen} onClose={closeQuiz} title={quizTitle} className="min-w-0 max-w-[calc(100%_-_1rem)] p-3 sm:max-w-lg sm:p-6 [&>div:first-child>h2]:[overflow-wrap:anywhere]">
        <div ref={quizBody} tabIndex={-1} className="min-w-0 max-h-[75vh] overflow-y-auto [overflow-wrap:anywhere] p-2 sm:p-4 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {offline && <p role="status" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{copy("Немає з’єднання. Вибрані відповіді й попередній результат залишаються тут. Після відновлення надішліть вручну; автоматичного повтору немає.", "No connection. Selected answers and previous results remain here. Submit manually when connected; there is no automatic retry.")}</p>}
          {quizStartFailed && !quizLoading && <div role="alert" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><p>{quizError}</p>{(quizRun || quizResult) && <p>{copy("Попередній квіз не замінено.", "The previous quiz was not replaced.")}</p>}{requestedMode && <Button type="button" variant="secondary" size="sm" className="mt-2" disabled={offline || quizSubmitting} onClick={() => void handleOpenQuiz(requestedMode)}>{copy("Повторити запуск", "Retry start")}</Button>}</div>}
          {quizLoading ? (
            <p data-quiz-stage tabIndex={-1} role="status" className="text-center py-8 text-stone-500">{copy("Завантаження запитань...", "Loading questions...")}</p>
          ) : quizResult ? (
            <div className="space-y-6 text-center">
              <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                <Brain className="w-8 h-8" />
              </div>
              <h3 data-quiz-stage tabIndex={-1} className="text-xl sm:text-2xl font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{copy(`Результат: ${quizResult.correct_count} із ${quizResult.assigned_count}`, `Result: ${quizResult.correct_count} of ${quizResult.assigned_count}`)}</h3>
              <p className="text-stone-600 text-sm max-w-md mx-auto">
                {quizResult.mode === "diagnostic"
                  ? copy("Діагностика показує прогалини й не відкриває нові теми в повторенні.", "Diagnostics reveal gaps without unlocking new review topics.")
                  : copy("Пропущені питання враховано як неправильні. Перегляньте пояснення кожної помилки.", "Skipped questions count as incorrect. Review each explanation.")}
              </p>
              
              <div className="space-y-3 text-left mt-6">
                {quizResult.feedback?.map((fb) => {
                  const question = quizResult.questions.find((item) => item.item_id === fb.item_id);
                  const selectedText = question?.options.find((option) => option.option_id === fb.selected_option_id)?.text;
                  return <div key={fb.item_id} className={`min-w-0 p-3 sm:p-4 rounded-xl border text-sm ${fb.correct ? "bg-emerald-50/60 border-emerald-200" : "bg-rose-50/60 border-rose-200"}`}>
                    <div className="flex items-center gap-2 font-semibold mb-1">
                      <span className={fb.correct ? "text-emerald-700" : "text-rose-700"}>
                        {fb.correct ? copy("✓ Правильно", "✓ Correct") : fb.selected_option_id === null ? copy("Пропущено", "Skipped") : copy("✕ Неправильно", "✕ Incorrect")}
                      </span>
                    </div>
                    {question && <div tabIndex={0} role="region" aria-label={copy("Текст запитання", "Question text")} className="min-w-0 max-w-full overflow-x-auto focus-visible:ring-2 focus-visible:ring-indigo-500"><MarkdownView content={question.prompt_markdown} className="my-2 font-medium" /></div>}
                    <p className="text-stone-600 text-xs">{copy("Ваша відповідь:", "Your answer:")} {selectedText || copy("Пропущено", "Skipped")}</p>
                    {!fb.correct && <p className="mt-1 text-stone-800 text-xs font-semibold">{copy("Правильна відповідь:", "Correct answer:")} {fb.correct_option_text}</p>}
                    <p className="mt-2 text-stone-700 text-xs">{fb.explanation}</p>
                  </div>;
                })}
              </div>

              <QuizFollowup result={quizResult} busy={quizLoading || quizSubmitting || offline}
                onRetry={() => void handleOpenQuiz("learning")} />
              <div className="pt-4">
                <Button type="button" onClick={closeQuiz} className="h-auto min-h-11 w-full whitespace-normal py-2">
                  {copy("Завершити", "Finish")}
                </Button>
              </div>
            </div>
          ) : quizRun && quizRun.questions.length > 0 ? (
            <div className="space-y-6">
              <p data-quiz-stage tabIndex={-1} className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900 focus-visible:ring-2 focus-visible:ring-indigo-500">
                {quizRun.mode === "diagnostic"
                  ? copy("Діагностика: частина питань може бути з уроків, які ви ще не проходили.", "Diagnostic: some questions may cover lessons you have not completed.")
                  : copy("Навчальний квіз: питання тільки з пройдених уроків.", "Learning quiz: questions from completed lessons only.")}
              </p>
              {quizRun.questions.map((q, qIndex) => (
                <fieldset key={q.item_id} aria-describedby={`quiz-prompt-${q.item_id}`} className="min-w-0 p-3 sm:p-4 bg-stone-50 rounded-xl border border-stone-200">
                  <legend className="mb-2 max-w-full px-1 text-xs font-semibold text-indigo-700">
                    {copy(`Питання ${qIndex + 1} з ${quizRun.assigned_count}`, `Question ${qIndex + 1} of ${quizRun.assigned_count}`)} · {q.lesson_title || copy("Урок", "Lesson")} · {q.learned
                      ? q.prerequisites_learned ? copy("Пройдені передумови", "Prerequisites completed") : copy("Потрібні інші уроки", "Other lessons required")
                      : copy("Нова тема", "New topic")}
                  </legend>
                  <div id={`quiz-prompt-${q.item_id}`} tabIndex={0} role="region" aria-label={copy("Текст запитання", "Question text")} className="min-w-0 max-w-full overflow-x-auto focus-visible:ring-2 focus-visible:ring-indigo-500"><MarkdownView content={q.prompt_markdown} className="mb-4 font-semibold text-stone-900" /></div>
                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isSelected = quizAnswers[q.item_id] === opt.option_id;
                      return (
                        <label
                          key={opt.option_id}
                          className={`flex min-h-11 min-w-0 w-full cursor-pointer items-start gap-3 text-left p-3 rounded-lg border text-sm transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 ${
                            isSelected
                              ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-medium"
                              : "bg-white border-stone-200 hover:bg-stone-100/70 text-stone-700"
                          }`}
                        >
                          <input type="radio" name={`quiz-item-${q.item_id}`} checked={isSelected} disabled={quizSubmitting} onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.item_id]: opt.option_id }))} className="mt-0.5 size-5 shrink-0 accent-emerald-600" />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{opt.text}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

              <p role="status" aria-atomic="true" className="text-sm text-stone-600">{quizSubmitting ? copy("Перевірка...", "Checking...") : copy(`Відповіді: ${Object.keys(quizAnswers).length} з ${quizRun.assigned_count}`, `Answered: ${Object.keys(quizAnswers).length} of ${quizRun.assigned_count}`)}</p>
              <div className="pt-4 flex flex-wrap justify-end gap-3 border-t border-stone-100">
                <Button type="button" variant="ghost" onClick={closeQuiz} className="h-auto min-h-11 max-w-full whitespace-normal py-2">
                  {copy("Скасувати", "Cancel")}
                </Button>
                <Button
                  type="button"
                  className="h-auto min-h-11 max-w-full whitespace-normal py-2"
                  onClick={handleSubmitQuiz}
                  disabled={quizSubmitting || offline}
                >
                  {quizSubmitting ? copy("Перевірка...", "Checking...") : copy("Надіслати відповіді (пропущені = 0)", "Submit answers (skipped = 0)")}
                </Button>
              </div>
            </div>
          ) : (
            <div data-quiz-stage tabIndex={-1} role="status" className="text-center py-12 text-stone-500">{quizStartFailed ? copy("Новий квіз не завантажено.", "New quiz not loaded.") : quizError || copy("Запитань для пройдених уроків цього модуля поки немає.", "No questions are available for completed lessons in this module yet.")}</div>
          )}
          {quizError && !quizStartFailed && quizRun && <p role="alert" className="mt-3 text-sm text-rose-700">{quizError}</p>}
        </div>
      </Modal>
    </div>
  );
}
