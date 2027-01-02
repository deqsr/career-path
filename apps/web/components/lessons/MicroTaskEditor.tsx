"use client";

import { isLessonOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import {
  Sparkles,
  Play,
  RotateCcw,
  CheckCircle2,
  Lock,
  Unlock,
  Lightbulb,
  Terminal,
  Check,
  Copy,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StepMicroTask } from "@/lib/types";
import { HintsDrawer } from "./HintsDrawer";
import { AskAiDrawer } from "@/components/ai/AskAiDrawer";

interface MicroTaskEditorProps {
  microTask: StepMicroTask;
  stepTitle?: string;
  theoryContext?: string;
  nodeId?: string;
  userCode: string;
  onChangeCode: (val: string) => void;
  onRunPlayground: () => void;
  onVerifySolution: () => void;
  onResetCode: () => void;
  isRunning: boolean;
  offline?: boolean;
  codeOutput: {
    stdout: string;
    stderr: string;
    status: string;
    exit_code?: number | null;
    isVerification?: boolean;
    verificationSuccess?: boolean;
  } | null;
  attemptsCount: number;
  showSolution: boolean;
  onToggleSolution: () => void;
  showHints: boolean;
  onToggleHints: () => void;
  revealedHints: number[];
  onRevealNextHint: () => void;
  onRequestAiReview: () => void;
  aiReviewState: { loading: boolean; text: string | null };
  isPassed: boolean;
}

export function MicroTaskEditor({
  microTask,
  stepTitle,
  theoryContext,
  nodeId,
  userCode,
  onChangeCode,
  onRunPlayground,
  onVerifySolution,
  onResetCode,
  isRunning,
  offline = false,
  codeOutput,
  attemptsCount,
  showSolution,
  onToggleSolution,
  showHints,
  onToggleHints,
  revealedHints,
  onRevealNextHint,
  onRequestAiReview,
  aiReviewState,
  isPassed,
}: MicroTaskEditorProps) {
  const { locale } = useTranslation();
  const tr = React.useCallback((uk: string, en: string) => locale === "en" ? en : uk, [locale]);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [isAskAiOpen, setIsAskAiOpen] = React.useState(false);

  const getSkillBadge = (skill?: string) => {
    switch (skill) {
      case "debugging":
        return { variant: "warning" as const, label: tr("🐛 Debugging & Пошук багів", "🐛 Debugging") };
      case "soft_skills":
        return { variant: "info" as const, label: tr("💬 Soft Skill & Комунікація", "💬 Communication") };
      case "abstract_thinking":
        return { variant: "success" as const, label: tr("🧠 Абстрактне мислення", "🧠 Abstract reasoning") };
      default:
        return { variant: "neutral" as const, label: tr("⚙️ Hard Skill & Практика", "⚙️ Practical skills") };
    }
  };

  const skillInfo = getSkillBadge(microTask.skill_category);
  const isSolutionLocked = attemptsCount < 3;

  const handleCopyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div id="micro-task-editor" className="bg-white p-6 sm:p-8 rounded-2xl border-2 border-indigo-100 shadow-sm space-y-6">
      {/* Task Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-pulse"></span>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">
            {tr("Мікрозадача до кроку", "Step exercise")}
          </span>
          <Badge variant={skillInfo.variant}>{skillInfo.label}</Badge>
        </div>

        {isPassed ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {tr("Перевірку пройдено", "Check passed")}
          </div>
        ) : (
          <div className="text-xs text-stone-500 font-medium">
            {tr("Спроби:", "Attempts:")} <span className="font-bold text-stone-800">{attemptsCount}</span>
          </div>
        )}
      </div>

      {/* Task Prompt */}
      <div className="bg-indigo-50/50 p-4 sm:p-5 rounded-xl border border-indigo-100/80 space-y-3">
        <div className="text-xs font-semibold text-indigo-900 uppercase tracking-wide">
          {tr("Умова завдання:", "Exercise:")}
        </div>
        <div className="text-sm sm:text-base text-stone-900 font-medium leading-relaxed whitespace-pre-line">
          {microTask.prompt}
        </div>

        {microTask.acceptance_criteria && microTask.acceptance_criteria.length > 0 && (
          <div className="pt-2 border-t border-indigo-100/60 space-y-1.5">
            <div className="text-xs font-bold text-stone-600">{tr("Критерії прийомки:", "Acceptance criteria:")}</div>
            <ul className="text-xs text-stone-700 space-y-1 list-disc pl-4">
              {microTask.acceptance_criteria.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Progressive Hints Drawer */}
      {microTask.hints && microTask.hints.length > 0 && (
        <HintsDrawer
          hints={microTask.hints}
          revealedLevels={revealedHints}
          isOpen={showHints}
          onToggle={onToggleHints}
          onRevealNext={onRevealNextHint}
        />
      )}

      {/* Code Editor */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-stone-500">
          <span className="font-semibold text-stone-700">{tr("Ваш Python-код:", "Your Python code:")}</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleCopyCode(userCode)}
              className="hover:text-stone-900 transition-colors inline-flex items-center gap-1"
            >
              {copiedCode ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              {copiedCode ? tr("Скопійовано", "Copied") : tr("Копіювати", "Copy")}
            </button>
            <button
              onClick={onResetCode}
              className="hover:text-rose-600 transition-colors inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              {tr("Скинути до шаблону", "Reset to starter")}
            </button>
          </div>
        </div>

        <div className="relative rounded-xl border border-stone-800 bg-stone-950 overflow-hidden shadow-inner">
          <div className="px-4 py-2 bg-stone-900/80 border-b border-stone-800 flex items-center justify-between text-xs text-stone-400">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
              <span className="ml-2 font-mono text-[11px] text-stone-400">solution.py</span>
            </div>
            <span className="text-[11px] text-stone-500">Python 3.14 Sandbox</span>
          </div>

          <textarea
            value={userCode}
            onChange={(e) => onChangeCode(e.target.value)}
            rows={Math.max(6, Math.min(18, userCode.split("\n").length + 2))}
            className="w-full bg-transparent p-4 font-mono text-xs sm:text-sm text-stone-100 focus:outline-none resize-y leading-relaxed"
            placeholder={tr("# Напишіть ваш код тут...", "# Write your code here...")}
            spellCheck={false}
          />
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Verify Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={onVerifySolution}
            disabled={isRunning || offline || !userCode.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            {isRunning ? tr("Перевіряємо...", "Checking...") : tr("Перевірити розв'язок", "Verify solution")}
          </Button>

          {/* Playground Run Button */}
          <Button
            variant="secondary"
            size="sm"
            onClick={onRunPlayground}
            disabled={isRunning || offline || !userCode.trim()}
            className="text-stone-700"
          >
            <Play className="w-3.5 h-3.5 mr-1.5 text-stone-500" />
            {tr("Запустити код", "Run code")}
          </Button>

          {/* Hints Toggle */}
          {microTask.hints && microTask.hints.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleHints}
              className="text-amber-800 hover:bg-amber-50"
            >
              <Lightbulb className="w-3.5 h-3.5 mr-1 text-amber-600" />
              {tr(`Підказки (${revealedHints.length}/${microTask.hints.length})`, `Hints (${revealedHints.length}/${microTask.hints.length})`)}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Ask AI Contextual Mentor Button */}
          <Button
            variant="secondary"
            size="sm"
            disabled={offline}
            onClick={() => { if (!isLessonOffline()) setIsAskAiOpen(true); }}
            className="text-indigo-700 bg-indigo-50 border-indigo-200/90 hover:bg-indigo-100 font-semibold"
            title={tr("Поставити конкретне запитання ШІ-наставнику з повним контекстом задачі та вашого коду", "Ask the mentor a question with your exercise and code context")}
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            {tr("Спитати ШІ", "Ask AI")}
          </Button>

          {/* AI Mentor Review Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onRequestAiReview}
            disabled={aiReviewState.loading || offline || !userCode.trim()}
            className="text-stone-600 hover:bg-stone-100"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-stone-400" />
            {aiReviewState.loading ? tr("ШІ думає...", "AI is thinking...") : tr("Оцінити через ШІ", "Review with AI")}
          </Button>

          {/* Solution Locked / Unlocked Button */}
          {microTask.solution_code && (
            <Button
              variant={isSolutionLocked ? "ghost" : "secondary"}
              size="sm"
              onClick={onToggleSolution}
              disabled={isSolutionLocked}
              title={
                isSolutionLocked
                  ? tr(`Еталонний розв'язок відкриється після 3 спроб (залишилось: ${3 - attemptsCount})`, `Reference solution unlocks after 3 attempts (${3 - attemptsCount} remaining)`)
                  : tr("Показати авторський розв'язок", "Show reference solution")
              }
              className={
                isSolutionLocked
                  ? "text-stone-400 cursor-not-allowed text-xs"
                  : "text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100 text-xs"
              }
            >
              {isSolutionLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5 mr-1" />
                  {tr(`Розв'язок (${attemptsCount}/3)`, `Solution (${attemptsCount}/3)`)}
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                  {showSolution ? tr("Сховати розв'язок", "Hide solution") : tr("Показати розв'язок", "Show solution")}
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* AI Mentor Feedback Box */}
      {aiReviewState.text && (
        <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2 text-xs sm:text-sm text-stone-800">
          <div className="flex items-center gap-2 font-bold text-indigo-900">
            <Sparkles className="w-4 h-4 text-amber-500" />
            {tr("Аналіз ШІ-наставника:", "AI mentor feedback:")}
          </div>
          <div className="whitespace-pre-wrap leading-relaxed">
            {aiReviewState.text}
          </div>
        </div>
      )}

      {/* Reference Solution Drawer */}
      {showSolution && microTask.solution_code && !isSolutionLocked && (
        <div className="p-5 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {tr("Еталонний авторський розв'язок", "Authored reference solution")}
            </div>
            <button
              onClick={() => handleCopyCode(microTask.solution_code || "")}
              className="text-xs text-emerald-800 hover:underline inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              {tr("Копіювати код розв'язку", "Copy solution code")}
            </button>
          </div>
          <pre className="p-4 bg-stone-900 text-stone-100 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed border border-stone-800">
            <code>{microTask.solution_code}</code>
          </pre>
          {microTask.solution_explanation && (
            <div className="text-xs text-emerald-950 leading-relaxed font-normal bg-white/70 p-3 rounded-lg border border-emerald-100">
              <span className="font-bold">{tr("Пояснення архітектури:", "Architecture explanation:")} </span>
              {microTask.solution_explanation}
            </div>
          )}
        </div>
      )}

      {/* Code Execution / Test Output Terminal */}
      {codeOutput && (
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-stone-700">
              <Terminal className="w-3.5 h-3.5" />
              <span>{tr("Результат виконання:", "Execution output:")}</span>
            </div>
            {codeOutput.status === "runner_unavailable" ? (
              <span className="font-bold flex items-center gap-1 text-amber-600">
                <AlertCircle className="w-3.5 h-3.5" />
                {tr("Середовище виконання недоступне, це не помилка розв’язку. Спробуйте ще раз.", "Runner unavailable, not a failed solution. Try again.")}
              </span>
            ) : codeOutput.isVerification && (
              <span
                className={`font-bold flex items-center gap-1 ${
                  codeOutput.verificationSuccess
                    ? "text-emerald-600"
                    : "text-rose-600"
                }`}
              >
                {codeOutput.verificationSuccess ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {tr("Усі тести пройдено успішно!", "All tests passed!")}
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5" />
                    {tr("Тести не пройдено", "Tests failed")}
                  </>
                )}
              </span>
            )}
          </div>

          <div
            className={`p-4 rounded-xl border text-xs font-mono leading-relaxed overflow-x-auto ${
              codeOutput.status === "runner_unavailable"
                ? "bg-amber-950 text-amber-100 border-amber-800"
                : codeOutput.isVerification
                ? codeOutput.verificationSuccess
                  ? "bg-emerald-950 text-emerald-100 border-emerald-800"
                  : "bg-rose-950 text-rose-100 border-rose-800"
                : "bg-stone-950 text-stone-100 border-stone-800"
            }`}
          >
            {codeOutput.stdout && (
              <pre className="whitespace-pre-wrap">{codeOutput.stdout}</pre>
            )}
            {codeOutput.stderr && (
              <pre className="text-rose-400 whitespace-pre-wrap mt-1">
                {codeOutput.stderr}
              </pre>
            )}
            {!codeOutput.stdout && !codeOutput.stderr && (
              <span className="text-stone-400 italic">
                {tr(`Програма завершилася без виводу (exit code: ${codeOutput.exit_code ?? 0})`, `Program exited without output (exit code: ${codeOutput.exit_code ?? 0})`)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Ask AI Contextual Slide-over Drawer */}
      <AskAiDrawer
        isOpen={isAskAiOpen && !offline}
        onClose={() => setIsAskAiOpen(false)}
        context={{
          taskTitle: tr("Мікрозадача до кроку", "Step exercise"),
          taskPrompt: microTask.prompt,
          stepTitle,
          theoryContext,
          currentCode: userCode,
          codeOutput: codeOutput ? `${codeOutput.status}: ${codeOutput.stderr || codeOutput.stdout}` : undefined,
          nodeId,
        }}
      />
    </div>
  );
}
