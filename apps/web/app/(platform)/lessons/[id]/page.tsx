"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { LessonDetail, StepMicroTask } from "@/lib/types";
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
  Lock,
  Unlock,
  Lightbulb,
  Zap,
  Code2,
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

  // Per-step micro-task state
  const [userCodePerStep, setUserCodePerStep] = React.useState<Record<number, string>>({});
  const [attemptsPerStep, setAttemptsPerStep] = React.useState<Record<number, number>>({});
  const [revealedHintsPerStep, setRevealedHintsPerStep] = React.useState<Record<number, number[]>>({});
  const [showHintsPerStep, setShowHintsPerStep] = React.useState<Record<number, boolean>>({});
  const [showSolutionPerStep, setShowSolutionPerStep] = React.useState<Record<number, boolean>>({});
  const [passedSteps, setPassedSteps] = React.useState<Record<number, boolean>>({});
  const [aiFeedbackPerStep, setAiFeedbackPerStep] = React.useState<
    Record<number, { loading: boolean; text: string | null }>
  >({});

  // Code execution state
  const [isRunningCode, setIsRunningCode] = React.useState(false);
  const [codeOutput, setCodeOutput] = React.useState<{
    stdout: string;
    stderr: string;
    status: string;
    exit_code?: number;
    isVerification?: boolean;
    verificationSuccess?: boolean;
  } | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    api
      .getLesson(id)
      .then((data) => {
        setLesson(data);
        // Initialize codes for steps
        if (data.steps && data.steps.length > 0) {
          const initialCodeMap: Record<number, string> = {};
          data.steps.forEach((step, idx) => {
            if (step.micro_task?.starter_code) {
              initialCodeMap[idx] = step.micro_task.starter_code;
            } else if (step.code_example) {
              initialCodeMap[idx] = step.code_example;
            }
          });
          setUserCodePerStep(initialCodeMap);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  // When changing step, clear previous code output
  React.useEffect(() => {
    setCodeOutput(null);
  }, [currentStep]);

  const activeStep = lesson?.steps?.[currentStep];
  const activeMicroTask: StepMicroTask | undefined = activeStep?.micro_task || undefined;

  const currentStepCode =
    userCodePerStep[currentStep] ??
    activeMicroTask?.starter_code ??
    activeStep?.code_example ??
    "";

  const attemptsCount = attemptsPerStep[currentStep] || 0;
  const revealedHints = revealedHintsPerStep[currentStep] || [];
  const showHints = showHintsPerStep[currentStep] || false;
  const showSolution = showSolutionPerStep[currentStep] || false;
  const isStepPassed = passedSteps[currentStep] || false;
  const aiFeedback = aiFeedbackPerStep[currentStep];

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCodeChange = (newCode: string) => {
    setUserCodePerStep((prev) => ({
      ...prev,
      [currentStep]: newCode,
    }));
  };

  const handleResetCode = () => {
    const defaultCode =
      activeMicroTask?.starter_code ?? activeStep?.code_example ?? "";
    setUserCodePerStep((prev) => ({
      ...prev,
      [currentStep]: defaultCode,
    }));
    setCodeOutput(null);
  };

  // Run user code only (playground mode)
  const handleRunOnly = async () => {
    if (!currentStepCode.trim()) return;
    setIsRunningCode(true);
    setCodeOutput(null);
    setAttemptsPerStep((prev) => ({
      ...prev,
      [currentStep]: (prev[currentStep] || 0) + 1,
    }));

    try {
      const res = await api.runCode(currentStepCode);
      setCodeOutput({
        ...res,
        isVerification: false,
      });
    } catch (err: unknown) {
      const error = err as Error;
      setCodeOutput({
        stdout: "",
        stderr: error.message || "Помилка виконання коду",
        status: "error",
        exit_code: 1,
        isVerification: false,
      });
    } finally {
      setIsRunningCode(false);
    }
  };

  // Run user code + test assertions (verification mode)
  const handleVerifySolution = async () => {
    if (!currentStepCode.trim()) return;
    setIsRunningCode(true);
    setCodeOutput(null);

    // Increment attempt counter
    setAttemptsPerStep((prev) => ({
      ...prev,
      [currentStep]: (prev[currentStep] || 0) + 1,
    }));

    // If micro-task has test_code, append it to user's code for automatic testing
    const codeToExecute = activeMicroTask?.test_code
      ? `${currentStepCode}\n\n# --- Вбудовані автоматичні тести перевірки ---\n${activeMicroTask.test_code}`
      : currentStepCode;

    try {
      const res = await api.runCode(codeToExecute);
      const isSuccess = res.status === "success" && (!res.exit_code || res.exit_code === 0);

      setCodeOutput({
        ...res,
        isVerification: true,
        verificationSuccess: isSuccess,
      });

      if (isSuccess) {
        setPassedSteps((prev) => ({
          ...prev,
          [currentStep]: true,
        }));
        if (!completedSteps.includes(currentStep)) {
          setCompletedSteps((prev) => [...prev, currentStep]);
        }
      }
    } catch (err: unknown) {
      const error = err as Error;
      setCodeOutput({
        stdout: "",
        stderr: error.message || "Помилка перевірки розв'язку",
        status: "error",
        exit_code: 1,
        isVerification: true,
        verificationSuccess: false,
      });
    } finally {
      setIsRunningCode(false);
    }
  };

  // Toggle hints drawer
  const toggleHints = () => {
    setShowHintsPerStep((prev) => ({
      ...prev,
      [currentStep]: !prev[currentStep],
    }));
    // Reveal first hint level automatically if none revealed
    if (revealedHints.length === 0 && activeMicroTask?.hints && activeMicroTask.hints.length > 0) {
      setRevealedHintsPerStep((prev) => ({
        ...prev,
        [currentStep]: [1],
      }));
    }
  };

  // Reveal next progressive hint level
  const revealNextHint = () => {
    if (!activeMicroTask?.hints) return;
    const nextLevel = (revealedHints.length + 1);
    if (nextLevel <= activeMicroTask.hints.length) {
      setRevealedHintsPerStep((prev) => ({
        ...prev,
        [currentStep]: [...(prev[currentStep] || []), nextLevel],
      }));
    }
  };

  // Toggle reference solution (available only after 3 attempts)
  const toggleSolution = () => {
    if (attemptsCount < 3) return;
    setShowSolutionPerStep((prev) => ({
      ...prev,
      [currentStep]: !prev[currentStep],
    }));
  };

  // Request AI mentor evaluation and feedback
  const handleRequestAiReview = async () => {
    if (!activeMicroTask) return;
    setAiFeedbackPerStep((prev) => ({
      ...prev,
      [currentStep]: { loading: true, text: null },
    }));

    const prompt = `Ти — технічний ментор і Senior Python інженер. Оціни розв'язок студента до мікрозадачі.
Тема кроку: "${activeStep?.title}"
Умова мікрозадачі: "${activeMicroTask.prompt}"
Критерії успіху: ${JSON.stringify(activeMicroTask.acceptance_criteria || [])}
Еталонний зразок:
\`\`\`python
${activeMicroTask.solution_code || ""}
\`\`\`

Код студента:
\`\`\`python
${currentStepCode}
\`\`\`

Будь ласка:
1. Оціни правильність, чистоту коду та Pythonic-стиль (PEP 8, типізація).
2. Оціни абстрактне мислення та креативність у підході.
3. Якщо є помилки чи кращі альтернативи (наприклад, краща складність або вбудовані функції) — поясни зрозуміло українською мовою з коротким прикладом.
4. Похвали за сильні сторони та дай пораду на майбутнє.`;

    try {
      const res = await api.mentor({ prompt });
      setAiFeedbackPerStep((prev) => ({
        ...prev,
        [currentStep]: { loading: false, text: res.content },
      }));
    } catch (err: unknown) {
      const error = err as Error;
      setAiFeedbackPerStep((prev) => ({
        ...prev,
        [currentStep]: {
          loading: false,
          text: `Не вдалося отримати оцінку ШІ: ${error.message || "Сервіс тимчасово недоступний"}`,
        },
      }));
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
  const isLastStep = currentStep === totalSteps - 1 || totalSteps === 0;
  const progressPercent =
    totalSteps > 0 ? Math.round((completedSteps.length / totalSteps) * 100) : 0;

  const getSkillBadgeVariant = (skill?: string): "info" | "warning" | "success" | "neutral" => {
    switch (skill) {
      case "debugging":
        return "warning";
      case "soft_skills":
        return "info";
      case "abstract_thinking":
        return "success";
      default:
        return "neutral";
    }
  };

  const getSkillBadgeLabel = (skill?: string): string => {
    switch (skill) {
      case "debugging":
        return "🐛 Debugging & Пошук багів";
      case "soft_skills":
        return "💬 Soft Skill & Комунікація";
      case "abstract_thinking":
        return "🧠 Абстрактне мислення";
      case "architecture":
        return "🏛️ Архітектурний підхід";
      default:
        return "⚙️ Hard Skill & Практика";
    }
  };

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
          <Button
            variant="ghost"
            size="sm"
            className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-medium"
          >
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
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-3 tracking-tight">
          {lesson.title}
        </h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed">
          {lesson.outcome}
        </p>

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
            const hasPassedCheck = passedSteps[idx];

            return (
              <button
                key={s.id || idx}
                onClick={() => handleStepSelect(idx)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isCurrent
                    ? "bg-indigo-600 text-white shadow-xs font-semibold"
                    : hasPassedCheck || isStepDone
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100"
                    : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                {(hasPassedCheck || isStepDone) && !isCurrent && (
                  <Check className="w-3 h-3 text-emerald-600" />
                )}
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

          {/* Theory Markdown Content */}
          <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed text-sm sm:text-base">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {activeStep.content_markdown}
            </ReactMarkdown>
          </div>

          {/* INTERACTIVE MICRO-TASK OR PLAYGROUND */}
          {activeMicroTask ? (
            <div className="space-y-4 mt-8 pt-6 border-t border-stone-200">
              <div className="bg-gradient-to-br from-indigo-50/70 via-purple-50/30 to-white rounded-2xl border border-indigo-100 p-5 sm:p-6 space-y-5 shadow-xs">
                {/* Micro-task Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/90 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                      <Zap className="w-4 h-4 fill-current" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-stone-900">
                        Мікрозадача: Перевір себе на практиці
                      </h3>
                      <p className="text-xs text-indigo-700 font-medium">
                        Спробуйте написати та запустити код самостійно
                      </p>
                    </div>
                  </div>

                  <Badge variant={getSkillBadgeVariant(activeMicroTask.skill_category)}>
                    {getSkillBadgeLabel(activeMicroTask.skill_category)}
                  </Badge>
                </div>

                {/* Prompt & Acceptance Criteria */}
                <div className="space-y-3">
                  <div className="text-xs sm:text-sm text-stone-800 leading-relaxed font-medium bg-white/70 p-3.5 rounded-xl border border-indigo-100/80">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {activeMicroTask.prompt}
                    </ReactMarkdown>
                  </div>

                  {activeMicroTask.acceptance_criteria &&
                    activeMicroTask.acceptance_criteria.length > 0 && (
                      <div className="bg-white/90 rounded-xl p-3.5 border border-indigo-100 text-xs space-y-1.5 shadow-2xs">
                        <span className="font-semibold text-stone-800 block">
                          Критерії успішного виконання:
                        </span>
                        <ul className="space-y-1 text-stone-600">
                          {activeMicroTask.acceptance_criteria.map((crit, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-indigo-600 font-bold">•</span>
                              <span>{crit}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </div>

                {/* Code Workspace */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-stone-500 font-medium px-1">
                    <div className="flex items-center gap-1.5 text-stone-700 font-semibold">
                      <Terminal className="w-4 h-4 text-indigo-600" />
                      <span>Ваш розв'язок (Python 3.14):</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleResetCode}
                        className="flex items-center gap-1 text-stone-500 hover:text-stone-800 transition-colors"
                        title="Скинути до початкового шаблону"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Скинути</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(currentStepCode)}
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

                  <div className="rounded-xl overflow-hidden border border-stone-800 bg-stone-900 text-stone-100 p-1 shadow-inner">
                    <textarea
                      value={currentStepCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      rows={Math.max(6, currentStepCode.split("\n").length + 2)}
                      className="w-full bg-transparent p-3 font-mono text-xs sm:text-sm text-stone-100 focus:outline-none resize-y leading-relaxed"
                      spellCheck={false}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-stone-800/90 rounded-lg border-t border-stone-700">
                      <div className="flex items-center gap-2 text-xs text-stone-400">
                        <span>Зроблено спроб: <strong className="text-stone-200">{attemptsCount}</strong></span>
                        {isStepPassed && (
                          <span className="inline-flex items-center text-xs font-semibold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-md border border-emerald-800">
                            ✓ Перевірено
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          onClick={handleRunOnly}
                          disabled={isRunningCode}
                          size="sm"
                          variant="secondary"
                          className="bg-stone-700 hover:bg-stone-600 text-stone-200 border-stone-600 text-xs px-3 py-1.5"
                        >
                          <Play className="w-3.5 h-3.5 mr-1" />
                          Запустити
                        </Button>
                        <Button
                          onClick={handleVerifySolution}
                          disabled={isRunningCode}
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs px-3.5 py-1.5 shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" />
                          {isRunningCode ? "Перевірка..." : "Перевірити розв'язок"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Execution Output */}
                {codeOutput && (
                  <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2 animate-fadeIn shadow-xs">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-700 flex items-center gap-1.5">
                        {codeOutput.isVerification
                          ? "Результат автоматичної перевірки:"
                          : "Результат виконання коду:"}
                      </span>
                      <Badge
                        variant={
                          codeOutput.isVerification
                            ? codeOutput.verificationSuccess
                              ? "success"
                              : "danger"
                            : codeOutput.status === "success"
                            ? "success"
                            : "danger"
                        }
                      >
                        {codeOutput.isVerification
                          ? codeOutput.verificationSuccess
                            ? "✅ Усі перевірки пройдено!"
                            : "❌ Помилка перевірки критеріїв"
                          : codeOutput.status === "success"
                          ? "Виконано"
                          : "Помилка у коді"}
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

                {/* Hints & Solution Control Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  {/* Hints button */}
                  {activeMicroTask.hints && activeMicroTask.hints.length > 0 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={toggleHints}
                      className="text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200 text-xs font-medium"
                    >
                      <Lightbulb className="w-3.5 h-3.5 mr-1.5 text-amber-500 fill-amber-500" />
                      {showHints ? "Сховати підказки" : `Підказки (${revealedHints.length}/${activeMicroTask.hints.length})`}
                    </Button>
                  ) : (
                    <div></div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {/* AI Review button */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRequestAiReview}
                      disabled={aiFeedback?.loading}
                      className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 text-xs font-medium"
                    >
                      <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
                      {aiFeedback?.loading ? "Аналіз ШІ..." : "Оцінити через ШІ-наставника"}
                    </Button>

                    {/* Reference Solution: Locked until 3 attempts */}
                    {attemptsCount >= 3 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={toggleSolution}
                        className="bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-200 text-xs font-medium"
                      >
                        <Unlock className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                        {showSolution ? "Сховати еталон" : "Показати еталонне рішення"}
                      </Button>
                    ) : (
                      <div
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 text-stone-500 text-xs font-medium border border-stone-200 cursor-not-allowed select-none"
                        title="Зробіть щонайменше 3 спроби перевірити свій розв'язок, щоб відкрити еталонне рішення"
                      >
                        <Lock className="w-3.5 h-3.5 text-stone-400" />
                        <span>Еталонне рішення ({attemptsCount}/3 спроб)</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hints Drawer */}
                {showHints && activeMicroTask.hints && (
                  <div className="space-y-3 p-4 bg-amber-50/70 rounded-xl border border-amber-200/80 animate-fadeIn">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-900 border-b border-amber-200/60 pb-2">
                      <span className="flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        Підказки до мікрозадачі:
                      </span>
                      {revealedHints.length < activeMicroTask.hints.length && (
                        <button
                          type="button"
                          onClick={revealNextHint}
                          className="text-xs text-amber-950 underline hover:text-black font-semibold"
                        >
                          + Відкрити наступну підказку
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {activeMicroTask.hints.map((hint, idx) => {
                        const isRevealed = revealedHints.includes(hint.level);
                        if (!isRevealed) return null;

                        return (
                          <div
                            key={idx}
                            className="bg-white p-3.5 rounded-xl border border-amber-200 text-xs space-y-1.5 shadow-2xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-950">
                                {hint.title || (hint.type === "concept" ? "💡 Пояснення: як і чому це працює" : "⚡ Кодовий приклад підказки")}
                              </span>
                              <span className="text-[10px] text-stone-400 font-semibold uppercase">
                                Рівень {hint.level}
                              </span>
                            </div>
                            <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                              {hint.content}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* AI Review Output */}
                {aiFeedback?.text && (
                  <div className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-200 animate-fadeIn space-y-2 shadow-2xs">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Оцінка ШІ-наставника (Креативність, стиль та абстрактне мислення):</span>
                    </div>
                    <div className="text-xs sm:text-sm text-stone-700 prose prose-stone max-w-none leading-relaxed">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {aiFeedback.text}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}

                {/* Reference Solution Drawer (Locked until 3 attempts) */}
                {showSolution && activeMicroTask.solution_code && (
                  <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 animate-fadeIn space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-950 border-b border-emerald-200/60 pb-2">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Еталонний розв'язок (Production-grade рішення):
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(activeMicroTask.solution_code || "")}
                        className="text-emerald-800 hover:text-emerald-950 font-semibold"
                      >
                        Копіювати розв'язок
                      </button>
                    </div>

                    <pre className="p-3.5 bg-stone-900 text-emerald-300 font-mono text-xs rounded-xl overflow-x-auto leading-relaxed">
                      {activeMicroTask.solution_code}
                    </pre>

                    {activeMicroTask.solution_explanation && (
                      <div className="text-xs text-stone-700 bg-white/90 p-3.5 rounded-xl border border-emerald-100 leading-relaxed space-y-1">
                        <span className="font-bold text-emerald-950 block">
                          Розбір логіки та інженерний контекст:
                        </span>
                        <p className="text-stone-700">
                          {activeMicroTask.solution_explanation}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Fallback to Standard Playground if step only has code_example */
            activeStep.code_example && (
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
                        handleCodeChange(activeStep.code_example || "");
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
                      onClick={() => handleCopy(currentStepCode)}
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

                <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-50/70 p-1">
                  <textarea
                    value={currentStepCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    rows={Math.max(4, currentStepCode.split("\n").length + 1)}
                    className="w-full bg-transparent p-3 font-mono text-xs sm:text-sm text-stone-900 focus:outline-none resize-y leading-relaxed"
                    spellCheck={false}
                  />
                  <div className="flex items-center justify-between px-3 py-2 bg-white rounded-lg border-t border-stone-200">
                    <span className="text-xs text-stone-400">
                      Можна змінювати код та запускати перевірку наживо
                    </span>
                    <Button
                      onClick={handleRunOnly}
                      disabled={isRunningCode}
                      size="sm"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-3 py-1.5 shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 mr-1 fill-current" />
                      {isRunningCode ? "Виконання..." : "Запустити код"}
                    </Button>
                  </div>
                </div>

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
            )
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
