"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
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
} from "lucide-react";

export default function CurrentModulePage() {
  const [node, setNode] = React.useState<RoadmapNode | null>(null);
  const [activeModuleNumber, setActiveModuleNumber] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    setIsLoading(true);
    api.roadmap()
      .then((data) => {
        const nodes = data.nodes || [];
        // Find the active module (unlocked and not yet fully completed)
        const activeIdx = nodes.findIndex(
          (n) => n.unlocked && n.completed_tasks < n.task_count
        );
        const targetNode = activeIdx !== -1 ? nodes[activeIdx] : nodes[0];
        setActiveModuleNumber(activeIdx !== -1 ? activeIdx + 1 : 1);

        if (targetNode) {
          return api.getModule(targetNode.id);
        }
        return null;
      })
      .then((detail) => {
        if (detail) setNode(detail);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto p-6 animate-pulse">
        <div className="h-8 w-64 bg-stone-200 rounded"></div>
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
      <div className="text-center py-16 max-w-xl mx-auto">
        <p className="text-stone-600 mb-4">Модуль ще не завантажено.</p>
        <Link href="/roadmap">
          <Button variant="secondary">До дорожньої карти</Button>
        </Link>
      </div>
    );
  }

  const tasks = node.tasks || [];
  const lessons = node.lessons || [];
  const completedTasksCount = tasks.filter((t) => t.status === "completed").length;
  const progressPercent = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  // Find the exact task or lesson user stopped at
  const nextTask = tasks.find((t) => t.status !== "completed") || tasks[0];
  const firstLesson = lessons[0];

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header & Quick Resume Hero */}
      <div className="bg-gradient-to-br from-white via-indigo-50/20 to-emerald-50/20 rounded-2xl border border-stone-200 p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-xs font-semibold">
            <Compass className="w-3.5 h-3.5 text-indigo-600" />
            <span>МОДУЛЬ {activeModuleNumber} З 8 • ПОТОЧНИЙ ЕТАП</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500 font-medium">
            <Clock className="w-4 h-4 text-stone-400" />
            <span>Орієнтовно: ~{node.estimated_hours} годин практики</span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight mb-2">
          {node.title}
        </h1>
        <p className="text-stone-600 text-sm sm:text-base max-w-3xl leading-relaxed mb-6">
          {node.summary}
        </p>

        <div className="space-y-2.5 mb-6 max-w-xl">
          <div className="flex justify-between items-center text-xs font-semibold text-stone-700">
            <span>Прогрес модуля ({completedTasksCount} з {tasks.length} завдань)</span>
            <span className="text-sm font-bold text-emerald-700">{progressPercent}%</span>
          </div>
          <div className="h-3 w-full bg-stone-200/90 rounded-full overflow-hidden p-0.5 border border-stone-200">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500 shadow-xs"
              style={{ width: `${Math.max(progressPercent, progressPercent > 0 ? 3 : 0)}%` }}
            />
          </div>
        </div>

        {/* Action Button: Jump directly to next action */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-stone-100">
          {nextTask ? (
            <Link href={`/tasks/${nextTask.id}`}>
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs text-sm sm:text-base px-6 py-2.5">
                <Play className="w-4 h-4 mr-2 fill-current" />
                Продовжити завдання: «{nextTask.title}»
              </Button>
            </Link>
          ) : firstLesson ? (
            <Link href={`/lessons/${firstLesson.id}`}>
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs text-sm sm:text-base px-6 py-2.5">
                <BookOpen className="w-4 h-4 mr-2" />
                Розпочати перший урок: «{firstLesson.title}»
              </Button>
            </Link>
          ) : null}

          <Link href={`/mentor?prompt=${encodeURIComponent(`Я зараз на модулі "${node.title}". Допоможи спланувати сьогоднішнє заняття.`)}`}>
            <Button variant="secondary" className="bg-white border-stone-200 text-stone-700 hover:bg-stone-50 font-medium shadow-xs">
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
              План із наставником
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Grid: Lessons & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Lessons and Tasks List */}
        <div className="lg:col-span-2 space-y-8">
          {/* Lessons Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-stone-900">
                  Теоретичні уроки ({lessons.length})
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {lessons.map((lesson, idx) => (
                <Link key={lesson.id} href={`/lessons/${lesson.id}`} className="block group">
                  <Card className="p-4 sm:p-5 border-stone-200 hover:border-indigo-300 hover:shadow-xs transition-all bg-white rounded-xl flex items-center justify-between">
                    <div className="space-y-1 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-400">УРОК {idx + 1}</span>
                        <h3 className="font-semibold text-stone-900 group-hover:text-indigo-600 transition-colors">
                          {lesson.title}
                        </h3>
                      </div>
                      <p className="text-xs text-stone-500 line-clamp-1">{lesson.outcome}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-indigo-600 font-medium hidden sm:inline">Читати</span>
                      <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-indigo-600 transition-colors" />
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>

          {/* Tasks Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Code2 className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-stone-900">
                  Практичні завдання ({tasks.length})
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {tasks.map((task, idx) => {
                const isTaskCompleted = task.status === "completed";
                const isTaskNext = nextTask?.id === task.id;

                return (
                  <Link key={task.id} href={`/tasks/${task.id}`} className="block group">
                    <Card
                      className={`p-4 sm:p-5 transition-all rounded-xl ${
                        isTaskNext
                          ? "border-indigo-500 bg-indigo-50/20 shadow-xs ring-1 ring-indigo-500/20"
                          : isTaskCompleted
                          ? "border-emerald-200 bg-emerald-50/10 hover:border-emerald-300"
                          : "border-stone-200 hover:border-stone-300 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-stone-400">ЗАВДАННЯ {idx + 1}</span>
                            <h3 className="font-semibold text-stone-900 group-hover:text-indigo-600 transition-colors">
                              {task.title}
                            </h3>
                            {isTaskCompleted && (
                              <Badge variant="success">
                                <CheckCircle2 className="w-3 h-3 mr-1" />
                                Завершено
                              </Badge>
                            )}
                            {isTaskNext && (
                              <Badge variant="info">
                                Рекомендовано зараз
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                            {task.brief}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-stone-400 shrink-0 pt-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>~{task.estimated_minutes} хв</span>
                        </div>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Module Quick Tools */}
        <div className="space-y-6">
          {/* Knowledge Check Card */}
          <Card className="p-6 bg-gradient-to-br from-white to-amber-50/40 border border-amber-200/80 shadow-xs rounded-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-600">
              <Brain className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">Перевірка знань</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Пройдіть тематичний тест для цього модуля. Запитання розраховані на перевірку реального розуміння бекенд-концепцій.
            </p>
            <Link href={`/modules/${node.id}`}>
              <Button className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-xs">
                Пройти квіз модуля
              </Button>
            </Link>
          </Card>

          {/* Module Notes Card */}
          <Card className="p-6 bg-white border border-stone-200 shadow-xs rounded-2xl space-y-4">
            <div className="flex items-center gap-2 text-indigo-600">
              <StickyNote className="w-5 h-5" />
              <h3 className="font-bold text-stone-900">Нотатки до модуля</h3>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Записуйте важливі інсайти, фрагменти коду та нюанси, щоб пізніше скласти персональний квіз на пригадування.
            </p>
            <Link href={`/notes?module=${node.id}`}>
              <Button variant="secondary" className="w-full bg-white border-stone-200 text-stone-700 hover:bg-stone-50 font-medium">
                Відкрити нотатки
              </Button>
            </Link>
          </Card>

          {/* Market Relevance */}
          <Card className="p-6 bg-stone-50/80 border border-stone-200 rounded-2xl space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Чому це питають на співбесідах:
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
