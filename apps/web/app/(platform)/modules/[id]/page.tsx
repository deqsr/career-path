"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { RoadmapNode, DiagnosticQuestion, QuizResult } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { BookOpen, Code, Brain, Play, CheckCircle, ArrowLeft, Lock } from "lucide-react";
import { TaskKindBadge } from "@/components/tasks/TaskKindBadge";

export default function ModulePage() {
  const params = useParams();
  const id = params.id as string;
  
  const [node, setNode] = React.useState<RoadmapNode | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  // Quiz modal state
  const [quizOpen, setQuizOpen] = React.useState(false);
  const [quizQuestions, setQuizQuestions] = React.useState<DiagnosticQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = React.useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = React.useState<QuizResult | null>(null);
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

  const handleOpenQuiz = async () => {
    setQuizOpen(true);
    setQuizResult(null);
    setQuizAnswers({});
    setQuizLoading(true);
    try {
      const res = await api.nodeQuiz(id);
      setQuizQuestions(res.questions);
    } catch (err) {
      console.error(err);
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    setQuizSubmitting(true);
    try {
      const answers = Object.entries(quizAnswers).map(([qid, idx]) => ({
        question_id: qid,
        selected_index: idx,
      }));
      const res = await api.submitNodeQuiz(id, answers);
      setQuizResult(res);
      fetchModule();
    } catch (err) {
      console.error(err);
    } finally {
      setQuizSubmitting(false);
    }
  };

  if (isLoading) return <div className="animate-pulse p-8 text-stone-500">Завантаження модуля...</div>;
  if (!node) return <div className="p-8 text-stone-500">Модуль не знайдено</div>;

  const totalTasks = node.tasks?.length || node.task_count || 0;
  const doneTasks = node.tasks ? node.tasks.filter((t) => t.status === "completed").length : node.completed_tasks;
  const totalLessons = node.lessons?.length || 0;
  const doneLessons = node.lessons ? node.lessons.filter((l) => l.is_completed).length : 0;

  const totalItems = totalTasks + totalLessons;
  const doneItems = doneTasks + doneLessons;
  const progress = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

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
            <ProgressBar progress={progress} label="Прогрес модуля (теорія + практика)" />
          </div>
        </div>
      </div>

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
                Засвоєно: {doneLessons} з {totalLessons}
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

          {/* Tasks */}
          <section>
            <h2 className="text-xl font-bold text-stone-900 mb-4 flex items-center gap-2">
              <Code className="w-5 h-5 text-emerald-600" />
              Практичні завдання
            </h2>
            <div className="space-y-3">
              {node.tasks?.map((task) => {
                const isTaskCompleted = task.status === "completed";
                const isUnlocked = task.is_unlocked ?? true;

                return (
                  <Link key={task.id} href={`/tasks/${task.id}`} className="block group">
                    <Card
                      className={`p-4 transition-all group-hover:shadow-sm ${
                        isTaskCompleted
                          ? "border-emerald-200/90 bg-emerald-50/20 hover:border-emerald-300"
                          : isUnlocked
                          ? "hover:border-emerald-300"
                          : "opacity-75 border-stone-200/60 bg-stone-50/60 hover:opacity-100"
                      }`}
                    >
                      <div className="flex justify-between items-start sm:items-center flex-col sm:flex-row gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            {task.target_lesson_title && (
                              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200/60">
                                {task.target_lesson_seq ? `Урок ${task.target_lesson_seq}` : "Урок"}: {task.target_lesson_title}
                              </span>
                            )}
                            <Badge variant={isTaskCompleted ? "success" : isUnlocked ? "info" : "neutral"}>
                              {isTaskCompleted ? (
                                <span className="flex items-center gap-1">
                                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                                  Виконано (+50 XP)
                                </span>
                              ) : isUnlocked ? (
                                "Розблоковано ✓"
                              ) : (
                                <span className="flex items-center gap-1 text-stone-500">
                                  <Lock className="w-3 h-3 text-stone-400" />
                                  Заблоковано
                                </span>
                              )}
                            </Badge>
                            <TaskKindBadge kind={task.task_kind || task.kind} />
                            <span className="text-xs text-stone-400">~{task.estimated_minutes} хв</span>
                          </div>
                          <h3
                            className={`font-semibold transition-colors ${
                              isTaskCompleted
                                ? "text-emerald-950 group-hover:text-emerald-700"
                                : "text-stone-900 group-hover:text-emerald-600"
                            }`}
                          >
                            {task.title}
                          </h3>
                          <p className="text-sm text-stone-500 mt-1 line-clamp-1">{task.brief}</p>
                        </div>
                        <Button
                          variant={isTaskCompleted ? "secondary" : isUnlocked ? "primary" : "ghost"}
                          size="sm"
                          className={`shrink-0 w-full sm:w-auto pointer-events-none text-xs ${
                            isTaskCompleted
                              ? "text-emerald-800 border-emerald-200 bg-white"
                              : isUnlocked
                              ? "bg-emerald-600 text-white"
                              : "text-stone-400"
                          }`}
                        >
                          {isTaskCompleted ? "Повторити код" : isUnlocked ? "Розпочати" : "Переглянути"}
                        </Button>
                      </div>
                    </Card>
                  </Link>
                );
              })}
              {(!node.tasks || node.tasks.length === 0) && (
                <p className="text-stone-500 text-sm">Немає практичних завдань.</p>
              )}
            </div>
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
              Пройдіть тематичний квіз з вибором відповідей. Результат безпосередньо впливає на показник готовності кандидата.
            </p>
            <Button
              onClick={handleOpenQuiz}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white border-none font-semibold shadow-xs"
            >
              Пройти квіз модуля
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
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-stone-900">Результат: {quizResult.score}%</h3>
              <p className="text-stone-600 text-sm max-w-md mx-auto">{quizResult.next_step}</p>
              
              <div className="space-y-3 text-left mt-6">
                {quizResult.feedback?.map((fb, idx) => (
                  <div key={idx} className={`p-4 rounded-xl border text-sm ${fb.correct ? "bg-emerald-50/60 border-emerald-200" : "bg-rose-50/60 border-rose-200"}`}>
                    <div className="flex items-center gap-2 font-semibold mb-1">
                      <span className={fb.correct ? "text-emerald-700" : "text-rose-700"}>
                        {fb.correct ? "✓ Правильно" : "✕ Неправильно"}
                      </span>
                    </div>
                    <p className="text-stone-700 text-xs">{fb.explanation}</p>
                  </div>
                ))}
              </div>

              <div className="pt-4">
                <Button onClick={() => setQuizOpen(false)} className="w-full">
                  Завершити
                </Button>
              </div>
            </div>
          ) : quizQuestions.length > 0 ? (
            <div className="space-y-6">
              {quizQuestions.map((q, qIndex) => (
                <div key={q.id} className="p-4 bg-stone-50 rounded-xl border border-stone-200">
                  <p className="font-semibold text-stone-900 text-sm mb-3">
                    {qIndex + 1}. {q.prompt}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((opt, optIndex) => {
                      const isSelected = quizAnswers[q.id] === optIndex;
                      return (
                        <button
                          key={optIndex}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIndex }))}
                          className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${
                            isSelected
                              ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-medium"
                              : "bg-white border-stone-200 hover:bg-stone-100/70 text-stone-700"
                          }`}
                        >
                          {opt}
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
                  disabled={quizSubmitting || Object.keys(quizAnswers).length < quizQuestions.length}
                >
                  {quizSubmitting ? "Перевірка..." : "Надіслати відповіді"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-stone-500">Запитань для цього модуля поки немає.</div>
          )}
        </div>
      </Modal>
    </div>
  );
}
