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
  onToggleSelfCheck: () => void;
  selfCheckOpen: boolean;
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
  onToggleSelfCheck,
  selfCheckOpen,
  isPassed,
}: MicroTaskEditorProps) {
  const { locale } = useTranslation();
  const tr = React.useCallback((uk: string, en: string) => locale === "en" ? en : uk, [locale]);
  const [copyStatus, setCopyStatus] = React.useState<{ kind: "copied" | "failed"; target: "editor" | "solution"; text: string } | null>(null);
  const editorRef = React.useRef<HTMLTextAreaElement>(null);
  const solutionRef = React.useRef<HTMLPreElement>(null);
  const copyVersion = React.useRef(0);
  const visibleCopy = copyStatus && (copyStatus.target === "editor" ? copyStatus.text === userCode : copyStatus.text === microTask.solution_code) ? copyStatus : null;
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
  // Progress remembers earlier completion, while the progression hook clears
  // codeOutput on editing, reset and step changes. Only that current check
  // result can describe the editor revision shown here.
  const latestCheckPassed = codeOutput?.isVerification === true &&
    codeOutput.status === "success" && codeOutput.verificationSuccess === true;
  const earlierCompletionOnly = isPassed && !latestCheckPassed;

  const handleCopyCode = async (text: string, target: "editor" | "solution") => {
    const version = ++copyVersion.current;
    const trigger = document.activeElement;
    setCopyStatus(null);
    try {
      await navigator.clipboard.writeText(text);
      if (version === copyVersion.current) setCopyStatus({ kind: "copied", target, text });
    } catch {
      if (version !== copyVersion.current) return;
      const element = target === "editor" ? editorRef.current : solutionRef.current;
      const currentText = element instanceof HTMLTextAreaElement ? element.value : element?.textContent;
      if (!element || currentText !== text) return;
      if (document.activeElement === trigger || document.activeElement === document.body) {
        element.focus();
        if (element instanceof HTMLTextAreaElement) element.select();
        else {
          const selection = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(element);
          selection?.removeAllRanges();
          selection?.addRange(range);
        }
      }
      setCopyStatus({ kind: "failed", target, text });
    }
  };

  return (
    <div id="micro-task-editor" tabIndex={-1} role="region" aria-label={tr("Мікрозадача до кроку", "Step exercise")} className="scroll-mt-24 min-w-0 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-white p-3 sm:p-8 rounded-2xl border-2 border-indigo-100 shadow-sm space-y-6">
      {/* Task Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 motion-safe:animate-pulse"></span>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">
            {tr("Мікрозадача до кроку", "Step exercise")}
          </span>
          <Badge variant={skillInfo.variant}>{skillInfo.label}</Badge>
        </div>

        {isPassed ? (
          <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${latestCheckPassed
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-900"}`}>
            {latestCheckPassed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />}
            {latestCheckPassed ? tr("Останню перевірку пройдено", "Latest check passed") : tr("Вправу завершено раніше", "Exercise completed earlier")}
          </div>
        ) : (
          <div className="text-xs text-stone-500 font-medium">
            {tr("Спроби:", "Attempts:")} <span className="font-bold text-stone-800">{attemptsCount}</span>
          </div>
        )}
      </div>

      {earlierCompletionOnly && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        {codeOutput?.isVerification && codeOutput.status === "runner_unavailable"
          ? tr("Результат останньої перевірки не підтверджено.", "The latest check could not be confirmed.")
          : codeOutput?.isVerification && codeOutput.verificationSuccess === false
            ? tr("Останню перевірку не пройдено.", "The latest check did not pass.")
            : tr("Для коду у поточному редакторі тут не відображено успішної перевірки.", "No successful check is shown for the current editor here.")}{" "}
        {tr("Попереднє завершення вправи збережено. Щоб підтвердити поточну версію коду, знову натисніть «Перевірити розв'язок».", "Earlier exercise completion remains recorded. Select Verify solution to check this revision before relying on it.")}
      </p>}

      {/* Task Prompt */}
      <div className="bg-indigo-50/50 p-4 sm:p-5 rounded-xl border border-indigo-100/80 space-y-3">
        <div className="text-xs font-semibold text-indigo-900 uppercase tracking-wide">
          {tr("Умова завдання:", "Exercise:")}
        </div>
        <div lang="uk" className="[overflow-wrap:anywhere] text-sm sm:text-base text-stone-900 font-medium leading-relaxed whitespace-pre-line">
          {microTask.prompt}
        </div>

        {microTask.acceptance_criteria && microTask.acceptance_criteria.length > 0 && (
          <div className="pt-2 border-t border-indigo-100/60 space-y-1.5">
            <div className="text-xs font-bold text-stone-600">{tr("Критерії прийомки:", "Acceptance criteria:")}</div>
            <ul lang="uk" className="text-xs text-stone-700 space-y-1 list-disc pl-4">
              {microTask.acceptance_criteria.map((c, i) => (
                <li key={i} className="[overflow-wrap:anywhere]">{c}</li>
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <label htmlFor="lesson-python-code" className="font-semibold text-stone-700">{tr("Ваш Python-код:", "Your Python code:")}</label>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <button
              type="button" onClick={() => void handleCopyCode(userCode, "editor")}
              className="min-h-11 hover:text-stone-900 transition-colors inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {visibleCopy?.kind === "copied" && visibleCopy.target === "editor" ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              {visibleCopy?.kind === "copied" && visibleCopy.target === "editor" ? tr("Скопійовано", "Copied") : tr("Копіювати", "Copy")}
            </button>
            <button
              type="button" onClick={onResetCode}
              className="min-h-11 hover:text-rose-600 transition-colors inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <RotateCcw className="w-3 h-3" />
              {tr("Скинути до шаблону", "Reset to starter")}
            </button>
          </div>
        </div>

        <div className="relative rounded-xl border border-stone-800 bg-stone-950 overflow-hidden shadow-inner">
          <div className="px-3 py-2 bg-stone-900/80 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
              <span className="ml-2 font-mono text-[11px] text-stone-400">solution.py</span>
            </div>
            <span className="text-[11px] text-stone-500">Python 3.14 Sandbox</span>
          </div>

          <textarea
            id="lesson-python-code" ref={editorRef} value={userCode}
            onChange={(e) => { copyVersion.current += 1; setCopyStatus(null); onChangeCode(e.target.value); }}
            rows={Math.max(6, Math.min(18, userCode.split("\n").length + 2))}
            className="w-full min-w-0 max-w-full bg-transparent p-3 sm:p-4 font-mono text-xs sm:text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-300 resize-y leading-relaxed"
            placeholder={tr("# Напишіть ваш код тут...", "# Write your code here...")}
            spellCheck={false}
          />
        </div>
      </div>

      <p role="status" aria-atomic="true" className="text-xs text-stone-600">{visibleCopy?.kind === "copied" ? tr("Код скопійовано.", "Code copied.") : visibleCopy?.kind === "failed" ? tr("Буфер обміну недоступний. Виділіть і скопіюйте код вручну.", "Clipboard unavailable. Select and copy the code manually.") : ""}</p>
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Verify Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={onVerifySolution}
            disabled={isRunning || offline || !userCode.trim()}
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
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
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-stone-700"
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
              className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-amber-800 hover:bg-amber-50"
            >
              <Lightbulb className="w-3.5 h-3.5 mr-1 text-amber-600" />
              {tr(`Підказки (${revealedHints.length}/${microTask.hints.length})`, `Hints (${revealedHints.length}/${microTask.hints.length})`)}
            </Button>
          )}
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {/* Ask AI Contextual Mentor Button */}
          <Button
            variant="secondary"
            size="sm"
            disabled={offline}
            onClick={() => { if (!isLessonOffline()) setIsAskAiOpen(true); }}
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-indigo-700 bg-indigo-50 border-indigo-200/90 hover:bg-indigo-100 font-semibold"
            title={tr("Відкрити наставника та обрати контекст перед надсиланням", "Open the mentor and choose context before sending")}
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            {tr("Спитати наставника", "Ask mentor")}
          </Button>

          {/* Local self-check planning: deliberately no mentor request */}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onToggleSelfCheck}
            aria-expanded={selfCheckOpen}
            aria-controls={selfCheckOpen ? "lesson-local-self-check" : undefined}
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-stone-700"
          >
            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-indigo-600" aria-hidden="true" />
            {selfCheckOpen ? tr("Сховати план самоперевірки", "Hide self-check plan") : tr("План самоперевірки", "Self-check plan")}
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
                  ? "h-auto min-h-11 max-w-full whitespace-normal py-2 text-stone-400 cursor-not-allowed text-xs"
                  : "h-auto min-h-11 max-w-full whitespace-normal py-2 text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100 text-xs"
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

      <p role="status" aria-atomic="true" className="sr-only">{isRunning ? tr("Виконуємо код…", "Running code…") : codeOutput?.status === "runner_unavailable" ? tr("Середовище виконання недоступне.", "Runner unavailable.") : codeOutput?.isVerification ? codeOutput.verificationSuccess ? tr("Перевірку пройдено.", "Verification passed.") : tr("Перевірку не пройдено.", "Verification did not pass.") : codeOutput ? tr("Результат виконання доступний.", "Execution output available.") : ""}</p>
      {selfCheckOpen && (
        <section id="lesson-local-self-check" aria-labelledby="lesson-self-check-title" className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-stone-800">
          <h3 id="lesson-self-check-title" className="font-bold text-indigo-950">
            {tr("Самоперевірка · локальний план, не ШІ", "Self-check · local plan, not AI")}
          </h3>
          <p className="text-xs text-stone-600">
            {tr("Цей план не аналізує й не надсилає код. Він не є оцінкою, результатом тестів чи доказом знань.", "This plan does not inspect or send code. It is not a grade, a test result or evidence of mastery.")}
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>{tr("Обери один критерій приймання. Запиши очікуваний результат для найпростішого прикладу до запуску.", "Choose an acceptance criterion. Write the expected result for the smallest example before running it.")}</li>
            <li>{tr("Додай граничний або помилковий вхід, якщо він має сенс для умови. Передбач результат і поясни припущення.", "Choose a boundary or invalid input if relevant. Predict the result and explain your assumption.")}</li>
            <li>{tr("Коли є з’єднання, запусти код і порівняй фактичне з очікуваним. Якщо є розбіжність, перевір одне припущення й повтори перевірку вправи.", "When connected, run the code and compare observed with expected behavior. If they differ, check one assumption and repeat the exercise verification.")}</li>
          </ol>
          <p className="text-xs text-stone-600">
            {tr("Для окремої консультації відкрий наставника. Переглянь обраний контекст і прибери секрети перед явним надсиланням; підказка наставника не замінює перевірку.", "For separate guidance, open the mentor. Review selected context and remove secrets before explicitly sending; mentor guidance does not replace verification.")}
          </p>
        </section>
      )}

      {/* Reference Solution Drawer */}
      {showSolution && microTask.solution_code && !isSolutionLocked && (
        <div className="p-5 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {tr("Еталонний авторський розв'язок", "Authored reference solution")}
            </div>
            <button
              type="button" onClick={() => void handleCopyCode(microTask.solution_code || "", "solution")}
              className="min-h-11 text-xs text-emerald-800 hover:underline inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Copy className="w-3 h-3" />
              {tr("Копіювати код розв'язку", "Copy solution code")}
            </button>
          </div>
          <pre ref={solutionRef} tabIndex={0} aria-label={tr("Еталонний код", "Reference code")} className="max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 p-4 bg-stone-900 text-stone-100 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed border border-stone-800">
            <code>{microTask.solution_code}</code>
          </pre>
          {microTask.solution_explanation && (
            <div className="text-xs text-emerald-950 leading-relaxed font-normal bg-white/70 p-3 rounded-lg border border-emerald-100">
              <span className="font-bold">{tr("Пояснення архітектури:", "Architecture explanation:")} </span>
              <span lang="uk">{microTask.solution_explanation}</span>
            </div>
          )}
        </div>
      )}

      {/* Code Execution / Test Output Terminal */}
      {codeOutput?.status === "runner_unavailable" ? (
        <section aria-labelledby="lesson-runner-unavailable-title" className="min-w-0 space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 [overflow-wrap:anywhere]">
          <h3 id="lesson-runner-unavailable-title" className="flex items-start gap-2 font-semibold">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-800" aria-hidden="true" />
            {tr("Немає підтвердженого результату запуску", "No confirmed runner result")}
          </h3>
          <p>
            {tr("Середовище виконання недоступне, це не помилка розв’язку. Цей запит не зараховано як спробу, і він не підтверджує правильність коду та не додає нового навчального результату.", "Runner unavailable, not a failed solution. This request did not count as an attempt, confirm code correctness, or record a new learning result.")}
          </p>
          <p className="font-medium">
            {isPassed
              ? tr("Попереднє завершення вправи залишається зафіксованим; поточну версію коду не перевірено.", "Earlier exercise completion remains recorded; the current code has not been verified.")
              : tr("Для завершення цієї вправи все ще потрібна успішна перевірка розв’язку.", "Completing this exercise still requires a successful solution check.")}
          </p>
          <p>
            {tr("Ваш код залишається у відкритому редакторі. Скористайтеся «Копіювати» перед виходом, а поки можете опрацювати критерії за допомогою плану самоперевірки. Це не замінює перевірку.", "Your code remains in the open editor. Use Copy before leaving; meanwhile, the self-check plan can help you work through the criteria. It does not replace verification.")}
          </p>
          <p>
            {codeOutput.isVerification
              ? tr("Коли середовище знову буде доступне, вручну натисніть «Перевірити розв’язок».", "When the runner is available again, select Verify solution manually.")
              : tr("Коли середовище знову буде доступне, вручну натисніть «Запустити код».", "When the runner is available again, select Run code manually.")}{" "}
            {tr("Якщо проблема повторюється, повідомте відповідального за навчальне середовище. Не змінюйте код лише через цю помилку сервісу.", "If this persists, report it to the person responsible for the learning environment. Do not change your code because of this service failure alone.")}
          </p>
          <p className="text-[13px] font-medium">{tr("Вивід програми та код виходу не підтверджено.", "Program output and exit code were not confirmed.")}</p>
          {(codeOutput.stdout || codeOutput.stderr) && (
            <details className="min-w-0 rounded-md border border-amber-200 bg-surface-raised px-3">
              <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:ring-2 focus-visible:ring-primary-focus">
                {tr("Непідтверджені відомості сервісу", "Unconfirmed service details")}
              </summary>
              <div className="max-h-48 min-w-0 space-y-2 overflow-auto pb-3 font-mono text-xs text-text-secondary">
                {codeOutput.stdout && <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{codeOutput.stdout}</pre>}
                {codeOutput.stderr && <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{codeOutput.stderr}</pre>}
              </div>
            </details>
          )}
        </section>
      ) : codeOutput && (
        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-stone-700">
              <Terminal className="w-3.5 h-3.5" />
              <span>{tr("Результат виконання:", "Execution output:")}</span>
            </div>
            {codeOutput.isVerification && (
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
            tabIndex={0} role="region" aria-label={tr("Результат виконання", "Execution output")} className={`max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 p-4 rounded-xl border text-xs font-mono leading-relaxed overflow-x-auto ${
              codeOutput.isVerification
                ? codeOutput.verificationSuccess
                  ? "bg-emerald-950 text-emerald-100 border-emerald-800"
                  : "bg-rose-950 text-rose-100 border-rose-800"
                : "bg-stone-950 text-stone-100 border-stone-800"
            }`}
          >
            {codeOutput.stdout && (
              <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{codeOutput.stdout}</pre>
            )}
            {codeOutput.stderr && (
              <pre className="text-rose-400 whitespace-pre-wrap [overflow-wrap:anywhere] mt-1">
                {codeOutput.stderr}
              </pre>
            )}
            {!codeOutput.stdout && !codeOutput.stderr && (
              <span className="text-stone-300">
                {tr("Вивід у stdout/stderr не отримано.", "No stdout/stderr was returned.")}{" "}
                {typeof codeOutput.exit_code === "number"
                  ? tr(`Код виходу: ${codeOutput.exit_code}.`, `Exit code: ${codeOutput.exit_code}.`)
                  : tr("Код виходу не повідомлено.", "No exit code was reported.")}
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
