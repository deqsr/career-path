"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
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

function CapabilityMap({ node }: { node: RoadmapNode }) {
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
    ? { href: `/tasks/${firstPractice.id}`, title: firstPractice.title, label: "Доступна практика" }
    : firstLesson
      ? { href: `/lessons/${firstLesson.id}`, title: firstLesson.title, label: "Наступний урок" }
      : null;

  return (
    <section aria-labelledby="capability-heading" className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <div className="bg-stone-950 p-5 sm:p-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">Карта навичок · AI-рев’ю</p>
        <h2 id="capability-heading" className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">Що ти зможеш перевіряти в коді</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-300">Обери тему, прочитай мету уроку й критерії реального завдання. Використовуй їх, щоб поставити задачу AI та оцінити його результат. Завершення уроку не доводить засвоєння.</p>
      </div>
      <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="capability-lesson" className="block text-xs font-semibold uppercase tracking-wide text-stone-500">Тема модуля</label>
          {lessons.length > 0 && lesson ? <>
            <select id="capability-lesson" className="mt-2 w-full rounded-lg border border-stone-300 bg-white p-3 text-sm text-stone-800" value={lesson.id} onChange={e => setSelection(e.target.value)}>
              {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            <h3 className="mt-5 text-sm font-semibold text-stone-500">Мета уроку</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-800">{lesson.outcome || "Мету для цього уроку не зазначено."}</p>
            <Link href={`/lessons/${lesson.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline">Відкрити урок <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </> : <p className="mt-3 text-sm text-stone-600">Для модуля ще немає уроків.</p>}
        </div>
        <div className="min-w-0 rounded-xl bg-stone-50 border border-stone-200 p-4">
          <h3 className="text-sm font-semibold text-stone-900">Що перевірити в змінах AI</h3>
          {focusTask ? <>
            <p className="mt-2 font-semibold text-stone-900">{focusTask.title}</p>
            <p className="mt-1 text-xs text-stone-500">Авторські критерії приймання · не оцінка навички</p>
            {criteria.length > 0 ? <ul className="mt-3 space-y-2 text-sm text-stone-700">{criteria.map((criterion, i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-600">□</span><span>{criterion}</span></li>)}</ul> : <p className="mt-3 text-sm text-stone-600">У завданні не зазначено критеріїв.</p>}
            {focusTask.is_unlocked === true ? <Link href={`/tasks/${focusTask.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline">Перейти до завдання <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link> : <p className="mt-3 text-xs text-stone-600">Практика ще не розблокована.</p>}
          </> : <p className="mt-3 text-sm text-stone-600">Для цієї теми немає пов’язаного практичного завдання. Почни з мети уроку.</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-5 py-4 sm:px-7">
        {next ? <>
          <div className="min-w-0"><p className="text-xs text-stone-500">{next.label}</p><p className="font-semibold text-stone-900">{next.title}</p></div>
          <Link href={next.href} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700">Продовжити <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </> : <><p className="text-sm text-stone-600">Немає наступної доступної практики чи незавершеного уроку. Переглянь матеріал або карту знань.</p><Link href="/roadmap" className="font-semibold text-indigo-700 hover:underline">До карти знань</Link></>}
      </div>
    </section>
  );
}

export default function ModulePage() {
  const params = useParams();
  const id = params.id as string;
  
  const [node, setNode] = React.useState<RoadmapNode | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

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

  const fetchModule = React.useCallback(() => {
    api.getModule(id)
      .then(setNode)
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  React.useEffect(() => {
    fetchModule();
  }, [fetchModule]);

  const handleOpenQuiz = async (mode: "learning" | "diagnostic") => {
    setQuizOpen(true);
    setQuizResult(null);
    setQuizRun(null);
    setQuizError(null);
    setQuizAnswers({});
    setQuizLoading(true);
    try {
      setQuizRun(await api.startRetentionQuiz(id, mode));
    } catch (err) {
      setQuizError(err instanceof ApiError && err.code === "no_learned_quiz_content"
        ? "Спочатку завершіть урок цього модуля або відкрийте діагностичний квіз."
        : err instanceof ApiError && err.code === "no_published_quiz_items"
          ? "Для цієї теми ще немає перевірених питань з вибором відповіді."
          : err instanceof Error ? err.message : "Не вдалося створити квіз.");
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quizRun) return;
    setQuizSubmitting(true); setQuizError(null);
    try {
      const answers = Object.entries(quizAnswers).map(([item_id, option_id]) => ({ item_id, option_id }));
      const res = await api.submitRetentionQuiz(quizRun.id, quizRun.version, answers);
      setQuizResult(res);
      if (quizRun.mode === "learning") fetchModule();
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : "Не вдалося перевірити квіз.");
    } finally {
      setQuizSubmitting(false);
    }
  };

  if (isLoading) return <div className="animate-pulse p-8 text-stone-500">Завантаження модуля...</div>;
  if (!node) return <div className="p-8 text-stone-500">Модуль не знайдено</div>;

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
      <Link key={task.id} href={`/tasks/${task.id}`} className="block group">
        <div
          className={`p-3.5 sm:p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${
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
              <TaskKindBadge kind={task.task_kind || task.kind} />
              <h4
                className={`text-sm font-semibold truncate transition-colors ${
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
                  Виконано (+{xpReward} XP)
                </span>
              )}
              {!isCompleted && isUnlocked && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Розблоковано ✓
                </span>
              )}
              {!isUnlocked && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-stone-400" />
                  Заблоковано
                </span>
              )}
            </div>

            <p className="text-xs text-stone-500 line-clamp-1">
              {task.brief}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-0.5">
            <span className="text-xs text-stone-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              ~{task.estimated_minutes} хв
            </span>
            <Button
              variant={isCompleted ? "secondary" : isUnlocked ? "primary" : "ghost"}
              size="sm"
              className={`pointer-events-none text-xs h-7 px-2.5 ${
                isCompleted
                  ? "text-emerald-800 border-emerald-200 bg-white"
                  : isThinking
                  ? "bg-amber-600 text-white"
                  : isUnlocked
                  ? "bg-indigo-600 text-white"
                  : "text-stone-400"
              }`}
            >
              {isCompleted ? "Повторити" : isUnlocked ? "Виконати" : "Переглянути"}
            </Button>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-8">
      {/* Back button */}
      <div>
        <Link href="/roadmap" className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Назад до карти
        </Link>
      </div>

      {/* Header */}
      <div className="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5">
          <BookOpen className="w-48 h-48" />
        </div>
        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-3 mb-4">
            <Badge variant="info">Модуль #{node.sequence}</Badge>
            <span className="text-sm font-medium text-stone-500">~{node.estimated_hours} годин</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
              {doneLessons}/{totalLessons} уроків • {doneTasks}/{totalTasks} завдань
            </span>
          </div>
          <h1 className="text-3xl font-bold text-stone-900 mb-4">{node.title}</h1>
          <p className="text-lg text-stone-600 mb-8">{node.summary}</p>
          
          <div className="max-w-md">
            <ProgressBar progress={progress} label="Виконані уроки й завдання" />
          </div>
        </div>
      </div>

      <CapabilityMap key={node.id} node={node} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Lessons */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                Теоретичні уроки
              </h2>
              <span className="text-xs font-semibold text-stone-500">
                Завершено: {doneLessons} з {totalLessons}
              </span>
            </div>
            <div className="space-y-3">
              {node.lessons?.map((lesson) => (
                <Link key={lesson.id} href={`/lessons/${lesson.id}`} className="block group">
                  <Card
                    className={`p-4 transition-all group-hover:shadow-sm ${
                      lesson.is_completed
                        ? "border-emerald-200/90 bg-emerald-50/20 hover:border-emerald-300"
                        : "hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <Badge variant={lesson.is_completed ? "success" : "neutral"}>
                            {lesson.is_completed ? (
                              <span className="flex items-center gap-1">
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                Завершено
                              </span>
                            ) : (
                              "Не розпочато"
                            )}
                          </Badge>
                        </div>
                        <h3
                          className={`font-semibold transition-colors ${
                            lesson.is_completed
                              ? "text-stone-900 group-hover:text-emerald-700"
                              : "text-stone-900 group-hover:text-indigo-600"
                          }`}
                        >
                          {lesson.title}
                        </h3>
                        <p className="text-sm text-stone-500 mt-1 line-clamp-1">{lesson.outcome}</p>
                      </div>
                      <Button
                        variant={lesson.is_completed ? "secondary" : "ghost"}
                        size="sm"
                        className={`shrink-0 pointer-events-none text-xs ${
                          lesson.is_completed ? "text-emerald-700 border-emerald-200 bg-white" : ""
                        }`}
                      >
                        {lesson.is_completed ? "Повторити" : "Читати"} <Play className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    </div>
                  </Card>
                </Link>
              ))}
              {(!node.lessons || node.lessons.length === 0) && (
                <p className="text-stone-500 text-sm">Немає уроків для цього модуля.</p>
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
                    Практичні завдання
                  </h2>
                  <p className="text-xs text-stone-500">
                    Розблоковано {unlockedTasks.length} з {tasks.length} • Виконано {completedTasks.length} • 🧩 На подумати: {thinkingTasks.length}
                  </p>
                </div>
              </div>

              {/* View Filters */}
              <div className="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setTaskFilter("by_lesson")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    taskFilter === "by_lesson"
                      ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>По уроках</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilter("unlocked")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    taskFilter === "unlocked"
                      ? "bg-white text-emerald-700 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Розблоковані ({unlockedTasks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilter("thinking")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    taskFilter === "thinking"
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs font-semibold"
                      : "text-amber-800 hover:text-amber-900 bg-amber-50/60"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>🧩 На подумати ({thinkingTasks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilter("completed")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    taskFilter === "completed"
                      ? "bg-white text-emerald-800 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Виконані ({completedTasks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilter("all")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    taskFilter === "all"
                      ? "bg-white text-stone-900 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>Всі ({tasks.length})</span>
                </button>
              </div>
            </div>

            {/* Search and Sort Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Пошук завдань за назвою чи умовою..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>

              {taskFilter !== "by_lesson" && (
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                  <span className="font-medium">Сортування:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "sequence" | "time" | "xp")}
                    className="bg-white border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-700 font-medium focus:outline-none focus:border-indigo-400 cursor-pointer"
                  >
                    <option value="sequence">За порядком програми</option>
                    <option value="time">За часом виконання</option>
                    <option value="xp">За нагородою XP</option>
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
                      className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                        isLessonDone
                          ? "bg-white border-stone-200/90 shadow-2xs"
                          : "bg-stone-50/70 border-stone-200/60"
                      }`}
                    >
                      {/* Lesson Group Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-stone-100">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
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
                                <span>{lesson.title}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                              </Link>
                            </div>
                            <span className="text-[11px] text-stone-500">
                              Практика уроку: {lessonTasksDone} з {lessonTasks.length} виконано
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isLessonDone ? (
                            <Badge variant="success">
                              <CheckCircle className="w-3 h-3 mr-1 text-emerald-600" />
                              Урок пройдено • Практика відкрита
                            </Badge>
                          ) : (
                            <Link href={`/lessons/${lesson.id}`}>
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600" />
                                Пройдіть урок для розблокування →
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

                {/* Milestone Capstone Block: Закріплення перших навичок */}
                {(() => {
                  const thinkingTasksList = tasks
                    .filter((t) => (t.task_kind || t.kind) === "thinking")
                    .filter(matchesSearch);
                  if (thinkingTasksList.length === 0) return null;
                  const thinkingDone = thinkingTasksList.filter((t) => t.status === "completed").length;

                  return (
                    <div className="rounded-2xl border-2 border-amber-300/90 bg-gradient-to-br from-amber-50/50 via-white to-orange-50/30 p-5 sm:p-6 shadow-xs space-y-4">
                      {/* Milestone Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200/80">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                            🎯
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-base text-stone-900">
                                Закріплення перших навичок
                              </h3>
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                                15 комплексних завдань
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5">
                              Комплексна практика базових конструкцій: змінні, рядки, розгалуження, цикли та списки без підказок у коді • Виконано {thinkingDone} з {thinkingTasksList.length}
                            </p>
                          </div>
                        </div>

                        <Badge variant="warning">
                          На подумати (+75 XP)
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
                        <p className="text-stone-500 text-sm font-medium">За цим фільтром завдань не знайдено.</p>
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
        <div className="space-y-6">
          <Card className="bg-gradient-to-br from-white to-amber-50/40 border border-amber-200/70 p-6 shadow-xs rounded-2xl">
            <div className="flex items-center gap-2 mb-3 text-amber-600">
              <Brain className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">Перевірка знань</h3>
            </div>
            <p className="text-sm text-stone-600 mb-6 leading-relaxed">
              Навчальний квіз перевіряє пройдені уроки. Діагностика може показати нові теми, але не додає їх у повторення.
            </p>
            <Button
              onClick={() => handleOpenQuiz("learning")}
              disabled={doneLessons === 0}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white border-none font-semibold shadow-xs"
            >
              Пройти квіз модуля
            </Button>
            {doneLessons === 0 && <p className="mt-2 text-xs text-stone-500">Навчальний квіз відкриється після першого пройденого уроку.</p>}
            <Button variant="secondary" onClick={() => handleOpenQuiz("diagnostic")}
              className="mt-2 w-full border-amber-200 text-amber-900">
              Діагностичний квіз
            </Button>
          </Card>

          <Card className="p-6 bg-stone-50 border-stone-200">
            <h3 className="font-bold text-stone-900 mb-2">Навіщо це на ринку?</h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              {node.market_relevance}
            </p>
          </Card>
        </div>
      </div>

      {/* Quiz Modal */}
      <Modal isOpen={quizOpen} onClose={() => setQuizOpen(false)} title={`Квіз: ${node.title}`}>
        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {quizLoading ? (
            <div className="text-center py-12 text-stone-500">Завантаження запитань...</div>
          ) : quizResult ? (
            <div className="space-y-6 text-center">
              <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                <Brain className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-stone-900">Результат: {quizResult.correct_count} із {quizResult.assigned_count}</h3>
              <p className="text-stone-600 text-sm max-w-md mx-auto">
                {quizResult.mode === "diagnostic"
                  ? "Діагностика показує прогалини й не відкриває нові теми в повторенні."
                  : "Пропущені питання враховано як неправильні. Перегляньте пояснення кожної помилки."}
              </p>
              
              <div className="space-y-3 text-left mt-6">
                {quizResult.feedback?.map((fb) => {
                  const question = quizResult.questions.find((item) => item.item_id === fb.item_id);
                  const selectedText = question?.options.find((option) => option.option_id === fb.selected_option_id)?.text;
                  return <div key={fb.item_id} className={`p-4 rounded-xl border text-sm ${fb.correct ? "bg-emerald-50/60 border-emerald-200" : "bg-rose-50/60 border-rose-200"}`}>
                    <div className="flex items-center gap-2 font-semibold mb-1">
                      <span className={fb.correct ? "text-emerald-700" : "text-rose-700"}>
                        {fb.correct ? "✓ Правильно" : fb.selected_option_id === null ? "Пропущено" : "✕ Неправильно"}
                      </span>
                    </div>
                    {question && <MarkdownView content={question.prompt_markdown} className="my-2 font-medium" />}
                    <p className="text-stone-600 text-xs">Ваша відповідь: {selectedText || "Пропущено"}</p>
                    {!fb.correct && <p className="mt-1 text-stone-800 text-xs font-semibold">Правильна відповідь: {fb.correct_option_text}</p>}
                    <p className="mt-2 text-stone-700 text-xs">{fb.explanation}</p>
                  </div>;
                })}
              </div>

              <QuizFollowup result={quizResult} busy={quizLoading || quizSubmitting}
                onRetry={() => void handleOpenQuiz("learning")} />
              <div className="pt-4">
                <Button onClick={() => setQuizOpen(false)} className="w-full">
                  Завершити
                </Button>
              </div>
            </div>
          ) : quizRun && quizRun.questions.length > 0 ? (
            <div className="space-y-6">
              <p className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
                {quizRun.mode === "diagnostic"
                  ? "Діагностика: частина питань може бути з уроків, які ви ще не проходили."
                  : "Навчальний квіз: питання тільки з пройдених уроків."}
              </p>
              {quizRun.questions.map((q, qIndex) => (
                <div key={q.item_id} className="p-4 bg-stone-50 rounded-xl border border-stone-200">
                  <p className="mb-2 text-xs font-semibold text-indigo-700">
                    Питання {qIndex + 1} з {quizRun.assigned_count} · {q.lesson_title || "Урок"} · {q.learned
                      ? q.prerequisites_learned ? "Пройдені передумови" : "Потрібні інші уроки"
                      : "Нова тема"}
                  </p>
                  <MarkdownView content={q.prompt_markdown} className="mb-4 font-semibold text-stone-900" />
                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isSelected = quizAnswers[q.item_id] === opt.option_id;
                      return (
                        <button
                          key={opt.option_id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.item_id]: opt.option_id }))}
                          className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${
                            isSelected
                              ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-medium"
                              : "bg-white border-stone-200 hover:bg-stone-100/70 text-stone-700"
                          }`}
                        >
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="pt-4 flex justify-end gap-3 border-t border-stone-100">
                <Button variant="ghost" onClick={() => setQuizOpen(false)}>
                  Скасувати
                </Button>
                <Button
                  onClick={handleSubmitQuiz}
                  disabled={quizSubmitting}
                >
                  {quizSubmitting ? "Перевірка..." : "Надіслати відповіді (пропущені = 0)"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-stone-500">{quizError || "Запитань для пройдених уроків цього модуля поки немає."}</div>
          )}
          {quizError && quizRun && <p role="alert" className="mt-3 text-sm text-rose-700">{quizError}</p>}
        </div>
      </Modal>
    </div>
  );
}
