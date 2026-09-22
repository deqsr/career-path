"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { LessonDetail } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  Play,
  RotateCcw,
  BookOpen,
  Terminal,
} from "lucide-react";

export default function LessonPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [lesson, setLesson] = React.useState<LessonDetail | null>(null);
  const [currentStep, setCurrentStep] = React.useState(0);
  const [completedSteps, setCompletedSteps] = React.useState<number[]>([]);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [isCompleting, setIsCompleting] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  // Playground state for testing code inside lesson
  const [playgroundCode, setPlaygroundCode] = React.useState("");
  const [isRunningCode, setIsRunningCode] = React.useState(false);
  const [codeOutput, setCodeOutput] = React.useState<{
    stdout: string;
    stderr: string;
    status: string;
    exit_code?: number;
  } | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    api.getLesson(id)
      .then((data) => {
        setLesson(data);
        if (data.steps && data.steps.length > 0 && data.steps[0].code_example) {
          setPlaygroundCode(data.steps[0].code_example);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  // When changing step, update playground code
  React.useEffect(() => {
    if (lesson?.steps && lesson.steps[currentStep]?.code_example) {
      setPlaygroundCode(lesson.steps[currentStep].code_example || "");
      setCodeOutput(null);
    }
  }, [currentStep, lesson]);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleRunPlayground = async () => {
    if (!playgroundCode.trim()) return;
    setIsRunningCode(true);
    setCodeOutput(null);
    try {
      const res = await api.runCode(playgroundCode);
      setCodeOutput(res);
    } catch (err: unknown) {
      const error = err as Error;
      setCodeOutput({
        stdout: "",
        stderr: error.message || "Помилка виконання коду",
        status: "error",
        exit_code: 1,
      });
    } finally {
      setIsRunningCode(false);
    }
  };

  const handleNextStep = () => {
    if (!completedSteps.includes(currentStep)) {
      setCompletedSteps((prev) => [...prev, currentStep]);
    }
    if (lesson?.steps && currentStep < lesson.steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleStepSelect = (idx: number) => {
    if (!completedSteps.includes(currentStep) && idx > currentStep) {
      setCompletedSteps((prev) => [...prev, currentStep]);
    }
    setCurrentStep(idx);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCompleteLesson = async () => {
    if (!lesson) return;
    setIsCompleting(true);
    try {
      await api.completeLesson(lesson.id);
      setIsCompleted(true);
      if (lesson.steps) {
        setCompletedSteps(lesson.steps.map((_, i) => i));
      }
      setTimeout(() => {
        router.push(`/modules/${lesson.node_id}`);
      }, 1200);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-6 max-w-4xl mx-auto">
        <div className="h-6 w-48 bg-stone-200 rounded"></div>
        <div className="h-36 bg-stone-200 rounded-2xl"></div>
        <div className="h-64 bg-stone-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="p-12 text-center max-w-xl mx-auto">
        <p className="text-stone-600 mb-4">Урок не знайдено.</p>
        <Link href="/roadmap">
          <Button variant="secondary">До карти знань</Button>
        </Link>
      </div>
    );
  }

  const steps = lesson.steps && lesson.steps.length > 0 ? lesson.steps : [];
  const totalSteps = steps.length;
  const activeStep = steps[currentStep];
  const isLastStep = currentStep === totalSteps - 1 || totalSteps === 0;
  
  // Progress formula: strictly based on COMPLETED steps (0% on entrance)
  const progressPercent = totalSteps > 0 ? Math.round((completedSteps.length / totalSteps) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Navigation & Header */}
      <div className="flex items-center justify-between">
        <Link
          href={`/modules/${lesson.node_id}`}
          className="inline-flex items-center text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> До списку уроків модуля
        </Link>
        <Link
          href={`/mentor?prompt=${encodeURIComponent(`Поясни детальніше тему уроку: ${lesson.title}`)}`}
        >
          <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-medium">
            <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
            Запитати наставника про урок
          </Button>
        </Link>
      </div>

      {/* Lesson Meta Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant="info">Теоретичний модуль</Badge>
          {isCompleted && (
            <Badge variant="success">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              Пройдено
            </Badge>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-3 tracking-tight">{lesson.title}</h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed">{lesson.outcome}</p>

        {totalSteps > 1 && (
          <div className="mt-6 pt-6 border-t border-stone-100 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
              <span>
                Крок {currentStep + 1} з {totalSteps}
              </span>
              <span>Опрацьовано: {progressPercent}%</span>
            </div>
            <ProgressBar progress={progressPercent} />
          </div>
        )}
      </div>

      {/* Steps Navigation Badges */}
      {totalSteps > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {steps.map((s, idx) => {
            const isStepDone = completedSteps.includes(idx);
            const isCurrent = currentStep === idx;

            return (
              <button
                key={s.id || idx}
                onClick={() => handleStepSelect(idx)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isCurrent
                    ? "bg-indigo-600 text-white shadow-xs font-semibold"
                    : isStepDone
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100"
                    : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                {isStepDone && !isCurrent && <Check className="w-3 h-3 text-emerald-600" />}
                <span>
                  {idx + 1}. {s.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Step Content */}
      {activeStep ? (
        <Card className="p-6 sm:p-8 space-y-6 bg-white border-stone-200 shadow-xs rounded-2xl">
          <div className="border-b border-stone-100 pb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-1 block">
              КРОК {currentStep + 1}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
              {activeStep.title}
            </h2>
          </div>

          <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed text-sm sm:text-base">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {activeStep.content_markdown}
            </ReactMarkdown>
          </div>

          {/* Code Example & Interactive Playground */}
          {activeStep.code_example && (
            <div className="space-y-3 mt-6 pt-6 border-t border-stone-100">
              <div className="flex items-center justify-between text-xs text-stone-500 font-medium px-1">
                <div className="flex items-center gap-1.5 text-stone-700 font-semibold">
                  <Terminal className="w-4 h-4 text-indigo-600" />
                  <span>Інтерактивний приклад коду (Python 3.14)</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaygroundCode(activeStep.code_example || "");
                      setCodeOutput(null);
                    }}
                    className="flex items-center gap-1 text-stone-500 hover:text-stone-800 transition-colors"
                    title="Скинути до початкового"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Скинути</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(playgroundCode || activeStep.code_example || "")}
                    className="flex items-center gap-1 text-stone-600 hover:text-stone-900 transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600 font-semibold">Скопійовано!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Копіювати</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Editable Code Box */}
              <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-50/70 p-1">
                <textarea
                  value={playgroundCode}
                  onChange={(e) => setPlaygroundCode(e.target.value)}
                  rows={Math.max(4, playgroundCode.split("\n").length + 1)}
                  className="w-full bg-transparent p-3 font-mono text-xs sm:text-sm text-stone-900 focus:outline-none resize-y leading-relaxed"
                  spellCheck={false}
                />
                <div className="flex items-center justify-between px-3 py-2 bg-white rounded-lg border-t border-stone-200">
                  <span className="text-xs text-stone-400">
                    Можна змінювати код та запускати перевірку наживо
                  </span>
                  <Button
                    onClick={handleRunPlayground}
                    disabled={isRunningCode}
                    size="sm"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-3 py-1.5 shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5 mr-1 fill-current" />
                    {isRunningCode ? "Виконання..." : "Запустити код"}
                  </Button>
                </div>
              </div>

              {/* Playground Output */}
              {codeOutput && (
                <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4 space-y-2 animate-fadeIn shadow-xs">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700 flex items-center gap-1.5">
                      Результат виконання:
                    </span>
                    <Badge variant={codeOutput.status === "success" ? "success" : "danger"}>
                      {codeOutput.status === "success" ? "Виконано успішно" : "Помилка у коді"}
                    </Badge>
                  </div>
                  {codeOutput.stdout && (
                    <pre className="text-xs font-mono bg-stone-50 text-stone-900 p-3 rounded-lg border border-stone-200 overflow-x-auto whitespace-pre-wrap">
                      {codeOutput.stdout}
                    </pre>
                  )}
                  {codeOutput.stderr && (
                    <pre className="text-xs font-mono bg-rose-50 text-rose-800 p-3 rounded-lg border border-rose-200 overflow-x-auto whitespace-pre-wrap">
                      {codeOutput.stderr}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-6 bg-white border-stone-200 shadow-xs rounded-2xl">
          <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {lesson.content_markdown}
            </ReactMarkdown>
          </div>
        </Card>
      )}

      {/* Official Documentation & PEP Reference Callout */}
      <Card className="p-5 bg-gradient-to-r from-stone-50 via-indigo-50/20 to-white border-stone-200 rounded-2xl flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
          <BookOpen className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-stone-900">Офіційна документація & Стандарти</h4>
          <p className="text-xs text-stone-600 leading-relaxed">
            Матеріал відповідає офіційному стандарту <strong>Python 3.14</strong> та рекомендаціям PEP 8, PEP 484, PEP 649.
            Код перевіряється на відповідність кращим практикам бекенд-розробки.
          </p>
        </div>
      </Card>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-stone-200">
        <Button
          variant="secondary"
          onClick={handlePrevStep}
          disabled={currentStep === 0}
          className="bg-white border-stone-200 text-stone-700 hover:bg-stone-50 font-medium"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Попередній крок
        </Button>

        {isLastStep ? (
          <Button
            onClick={handleCompleteLesson}
            disabled={isCompleting || isCompleted}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            {isCompleted ? "Урок пройдено!" : isCompleting ? "Збереження..." : "Завершити урок"}
          </Button>
        ) : (
          <Button
            onClick={handleNextStep}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
          >
            Наступний крок <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
