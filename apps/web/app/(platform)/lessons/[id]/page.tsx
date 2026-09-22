"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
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
  CheckCircle,
  Copy,
  Check,
  BookOpen,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

export default function LessonPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [lesson, setLesson] = React.useState<LessonDetail | null>(null);
  const [currentStep, setCurrentStep] = React.useState(0);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [isCompleting, setIsCompleting] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    setIsLoading(true);
    api.getLesson(id)
      .then((data) => {
        setLesson(data);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleComplete = async () => {
    if (!lesson) return;
    setIsCompleting(true);
    try {
      await api.completeLesson(lesson.id);
      setIsCompleted(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-8 w-48 bg-stone-200 rounded"></div>
        <div className="h-40 bg-stone-200 rounded-2xl"></div>
        <div className="h-64 bg-stone-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="p-12 text-center">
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Navigation & Header */}
      <div className="flex items-center justify-between">
        <Link
          href={`/modules/${lesson.node_id}`}
          className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> До списку уроків модуля
        </Link>
        <Link
          href={`/mentor?prompt=${encodeURIComponent(`Поясни детальніше тему уроку: ${lesson.title}`)}`}
        >
          <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50">
            <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
            Запитати ментора про урок
          </Button>
        </Link>
      </div>

      {/* Lesson Meta Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant="info">Теоретичний модуль</Badge>
          {isCompleted && (
            <Badge variant="success">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              Пройдено
            </Badge>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-3">{lesson.title}</h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed">{lesson.outcome}</p>

        {totalSteps > 1 && (
          <div className="mt-6 pt-6 border-t border-stone-100">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 mb-2">
              <span>
                Крок {currentStep + 1} з {totalSteps}
              </span>
              <span>{Math.round(((currentStep + 1) / totalSteps) * 100)}%</span>
            </div>
            <ProgressBar progress={((currentStep + 1) / totalSteps) * 100} />
          </div>
        )}
      </div>

      {/* Steps Navigation Badges */}
      {totalSteps > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {steps.map((s, idx) => (
            <button
              key={s.id || idx}
              onClick={() => setCurrentStep(idx)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                currentStep === idx
                  ? "bg-stone-900 text-white shadow-sm"
                  : idx < currentStep
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
              }`}
            >
              {idx + 1}. {s.title}
            </button>
          ))}
        </div>
      )}

      {/* Active Step Content */}
      {activeStep ? (
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="border-b border-stone-100 pb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Крок {currentStep + 1}
            </span>
            <h2 className="text-xl font-bold text-stone-900 mt-1">{activeStep.title}</h2>
          </div>

          <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed text-sm sm:text-base">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {activeStep.content_markdown}
            </ReactMarkdown>
          </div>

          {activeStep.code_example && (
            <div className="space-y-2 mt-6">
              <div className="flex items-center justify-between text-xs text-stone-500 font-medium px-1">
                <span>Приклад коду (Python)</span>
                <button
                  type="button"
                  onClick={() => handleCopy(activeStep.code_example || "")}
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
              <pre className="p-4 bg-stone-900 text-stone-100 rounded-xl overflow-x-auto text-xs sm:text-sm font-mono border border-stone-800 leading-relaxed">
                <code>{activeStep.code_example}</code>
              </pre>
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {lesson.content_markdown}
            </ReactMarkdown>
          </div>
        </Card>
      )}

      {/* Completion Banner if completed */}
      {isCompleted && (
        <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="font-bold text-emerald-950 text-sm">Урок пройдено!</p>
              <p className="text-xs text-emerald-700">
                Активність записана у ваш загальний прогрес підготовки.
              </p>
            </div>
          </div>
          <Link href={`/modules/${lesson.node_id}`}>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white border-none">
              До завдань
            </Button>
          </Link>
        </div>
      )}

      {/* Bottom Step Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-stone-200">
        <Button
          variant="secondary"
          onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
          disabled={currentStep === 0}
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Попередній крок
        </Button>

        <div className="flex items-center gap-3">
          {!isLastStep ? (
            <Button
              onClick={() => setCurrentStep((prev) => Math.min(totalSteps - 1, prev + 1))}
            >
              Наступний крок <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          ) : (
            <Button
              onClick={handleComplete}
              disabled={isCompleting || isCompleted}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {isCompleting ? "Збереження..." : isCompleted ? "Пройдено ✓" : "Завершити урок ✓"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
