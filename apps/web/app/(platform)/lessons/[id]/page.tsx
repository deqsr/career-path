"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { LessonDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";

import { matchesSession, useLessonDraftIdentity, type DraftOwner } from "@/components/lessons/draftIdentity";
import { isLessonOffline, useLessonOffline } from "@/components/lessons/connection";
import { useLessonProgression } from "@/hooks/useLessonProgression";
import { StepTabs } from "@/components/lessons/StepTabs";
import { TheoryViewer } from "@/components/lessons/TheoryViewer";
import { MicroTaskEditor } from "@/components/lessons/MicroTaskEditor";
import { StepNavigationFooter } from "@/components/lessons/StepNavigationFooter";
import { AiStudyBrief } from "@/components/lessons/AiStudyBrief";
import { PracticeBridgeCard } from "@/components/lessons/PracticeBridgeCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export default function LessonPage() {
  const params = useParams();
  const id = params.id as string;
  const { locale } = useTranslation();
  const identity = useLessonDraftIdentity();
  if (!identity) return <p role="status" className="p-4 text-stone-600">{locale === "en" ? "Checking account identity…" : "Перевіряємо обліковий запис…"}</p>;
  if (identity.state === "changed") return <p role="alert" className="p-4 text-amber-900">{locale === "en" ? "Your session changed. Reload or sign in again before opening private drafts." : "Сесія змінилася. Оновіть сторінку або увійдіть знову перед відкриттям приватних чернеток."}</p>;
  return <LessonWorkspace key={id + ":" + identity.epoch} id={id} draftOwner={identity.owner} sessionToken={identity.token} sessionEpoch={identity.epoch} />;
}

function LessonWorkspace({ id, draftOwner, sessionToken, sessionEpoch }: { id: string; draftOwner: DraftOwner | null; sessionToken: string; sessionEpoch: number }) {
  const router = useRouter();

  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const offline = useLessonOffline();
  const sessionCurrent = React.useCallback(() => matchesSession(sessionToken, sessionEpoch), [sessionToken, sessionEpoch]);
  const [lessonRetry, setLessonRetry] = React.useState(0);
  const [translationRetry, setTranslationRetry] = React.useState(0);
  const [localized, setLocalized] = React.useState<LessonDetail | null>(null);
  const [localeStatus, setLocaleStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [lesson, setLesson] = React.useState<LessonDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    if (!sessionCurrent() || isLessonOffline()) { setIsLoading(false); return; }
    setIsLoading(true);
    api.getLesson(id)
      .then(data => { if (active && sessionCurrent()) { if (data.id !== id || !Array.isArray(data.steps)) throw new Error("Unexpected lesson"); setLesson(data); } })
      .catch(() => { if (active) setLesson(null); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [id, lessonRetry, sessionCurrent]);

  // Only fetch a separate read-only prose overlay. The source lesson instance
  // remains stable for the progression hook (including draft code, hints and gates).
  React.useEffect(() => {
    let active = true;
    setLocalized(null);
    if (locale === "uk") { setLocaleStatus("ready"); return; }
    if (!sessionCurrent() || isLessonOffline()) { setLocaleStatus("error"); return; }
    setLocaleStatus("loading");
    api.getLesson(id, locale).then(data => {
      if (active && sessionCurrent()) { setLocalized(data); setLocaleStatus("ready"); }
    }).catch(() => { if (active) setLocaleStatus("error"); });
    return () => { active = false; };
  }, [id, locale, translationRetry, sessionCurrent]);


  const progression = useLessonProgression(lesson, draftOwner, sessionCurrent);

  // --- All hooks MUST be called before any early return ---
  const sourceSteps = lesson?.steps || [];
  const translated = locale !== "uk" && localized?.lesson_text_locale === locale &&
    localized.id === lesson?.id && localized.steps.length === sourceSteps.length &&
    sourceSteps.every((step, index) => step.id === localized.steps[index]?.id)
    ? localized : null;
  const contentLocale = translated ? "en" : "uk";
  const steps = translated
    ? sourceSteps.map((step, index) => ({ ...step, title: translated.steps[index].title,
      content_markdown: translated.steps[index].content_markdown }))
    : sourceSteps;
  const showEnglish = locale === "en";
  const localeLabel = translated
    ? "English lesson text · Exercises and code remain in the original"
    : showEnglish
      ? localeStatus === "loading"
        ? "Checking for reviewed English text… Showing Ukrainian source."
        : localeStatus === "error"
          ? "Translation could not be loaded. Showing Ukrainian source."
          : "Reviewed English text unavailable. Showing Ukrainian source."
      : "Український оригінал · Умови вправ і код без змін";
  const totalSteps = steps.length;
  const currentStep = progression.currentStep;
  const activeStep = steps[currentStep];
  const activeMicroTask = progression.activeMicroTask;
  type StepFocusTarget = "lesson-active-step" | "theory-viewer-block" | "micro-task-editor";
  const stepFocus = React.useRef<StepFocusTarget | null>(null);
  const focusResumeTarget = React.useCallback((target: StepFocusTarget) => {
    const element = document.getElementById(target);
    if (!element) return;
    // Focus the region, not the textarea: on phones this avoids opening
    // the keyboard before the learner is ready to type.
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);
  React.useEffect(() => {
    const target = stepFocus.current;
    if (!target) return;
    stepFocus.current = null;
    if (target === "lesson-active-step") document.getElementById(target)?.focus();
    else focusResumeTarget(target);
  }, [currentStep, focusResumeTarget]);
  const retryFocus = React.useRef(false);
  React.useEffect(() => {
    if (isLoading || !retryFocus.current) return;
    retryFocus.current = false;
    if (document.activeElement === document.body) document.getElementById("lesson-page-title")?.focus();
  }, [isLoading]);

  const progressPercent =
    totalSteps > 0
      ? Math.round((progression.completedSteps.length / totalSteps) * 100)
      : 0;

  const isCurrentStepCompleted = progression.isStepCompleted(currentStep);
  const isTheoryRead = Boolean(progression.theoryReadPerStep[currentStep]);
  const isMicroTaskPassed = Boolean(progression.microTaskPassedPerStep[currentStep]);

  // Use the same lesson completion gates as the existing step controls.
  // This is a navigation cue, not a knowledge/evidence metric.
  const resumeIndex = steps.findIndex((_, index) => !progression.isStepCompleted(index));
  const resumeStep = resumeIndex >= 0 ? steps[resumeIndex] : undefined;
  const resumeTheoryRead = Boolean(progression.theoryReadPerStep[resumeIndex]);
  const resumeExercise = resumeTheoryRead && Boolean(resumeStep?.micro_task)
    && !progression.microTaskPassedPerStep[resumeIndex];
  const canResume = Boolean(resumeStep && !progression.isStepLocked(resumeIndex));

  const resumeUnfinished = () => {
    if (!sessionCurrent() || !canResume) return;
    const target: StepFocusTarget = resumeExercise ? "micro-task-editor" : "theory-viewer-block";
    if (resumeIndex === currentStep) focusResumeTarget(target);
    else {
      stepFocus.current = target;
      progression.goToStep(resumeIndex);
    }
  };

  const { markTheoryRead } = progression;
  const handleMarkTheoryRead = React.useCallback(() => {
    markTheoryRead(currentStep);
  }, [markTheoryRead, currentStep]);

  const practiceOptions = React.useRef<HTMLElement>(null);
  const workspaceActive = React.useRef(true);
  React.useEffect(() => {
    workspaceActive.current = true;
    return () => { workspaceActive.current = false; };
  }, []);
  const hasRecommendedTasks = Boolean(lesson?.recommended_tasks?.length);
  const handleCompleteLesson = React.useCallback(async () => {
    if (!sessionCurrent() || isLessonOffline() || !(await progression.completeLesson()) ||
        !workspaceActive.current || !sessionCurrent()) return;
    if (hasRecommendedTasks) {
      // A recommendation is not an access receipt. The existing bridge refreshes
      // the module's authoritative access/status when completion changes. Keep
      // the learner here and offer that choice rather than opening task[0].
      practiceOptions.current?.focus({ preventScroll: true });
      practiceOptions.current?.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (lesson?.node_id) {
      router.push(`/modules/${lesson.node_id}`);
    }
  }, [progression, lesson, router, sessionCurrent, hasRecommendedTasks]);

  // --- Early returns AFTER all hooks ---
  if (isLoading || (lesson && !progression.hydrated)) {
    return (
      <div className="space-y-6 motion-safe:animate-pulse p-3 sm:p-6 max-w-4xl mx-auto">
        <p role="status" className="sr-only">{tr("Завантажуємо урок…", "Loading lesson…")}</p>
        <div className="h-6 max-w-full w-48 bg-stone-200 rounded"></div>
        <div className="h-36 bg-stone-200 rounded-2xl"></div>
        <div className="h-64 bg-stone-200 rounded-2xl"></div>
      </div>
    );
  }

  if (!lesson || lesson.id !== id) {
    return (
      <div className="p-4 sm:p-12 text-center min-w-0 max-w-xl mx-auto space-y-4">
        <p id="lesson-page-title" tabIndex={-1} role="alert" className="text-stone-600 focus-visible:ring-2 focus-visible:ring-indigo-500">{offline ? tr("Браузер повідомляє про відсутність з’єднання. Урок не завантажено.", "Your browser reports no connection. Lesson not loaded.") : tr("Не вдалося завантажити урок. Повторіть запит.", "Could not load lesson. Retry the request.")}</p>
        <Button disabled={offline} onClick={() => { if (!isLessonOffline()) { retryFocus.current = true; setLessonRetry(value => value + 1); } }}>{tr("Повторити", "Retry")}</Button>
        <Link href="/roadmap" className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{tr("До карти знань", "View roadmap")}</Link>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-4xl mx-auto space-y-6">
      {draftOwner ? <p className="text-xs text-stone-500">{tr("Локальний прогрес прив’язано до підтвердженого облікового запису. Старі спільні чернетки не відкриваються автоматично.", "Local progress is tied to the confirmed account. Old shared drafts are not opened automatically.")}</p> : <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{tr("Не підтверджено власника локальної чернетки. Прогрес і текст доступні лише у відкритій вкладці; перед виходом скопіюйте код. Старі спільні чернетки не відкриваються.", "Local draft ownership was not confirmed. Progress and text remain in this open tab; copy code before leaving. Old shared drafts are not opened.")}</p>}
      {offline && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Браузер повідомляє про відсутність з’єднання. Можна читати завантажену теорію, редагувати код і переглядати наявні підказки. Нові запуски, перевірки, AI-запити та завершення уроку потребують зв’язку; повторіть їх вручну після відновлення. Автоматичного повторного надсилання немає; стан уже відправлених запитів може бути невідомим.", "Your browser reports no connection. You can read loaded theory, edit code and use available hints. New runs, checks, AI requests and lesson completion need connectivity; retry manually when connected. Nothing is resubmitted automatically; previously sent requests may have an unknown outcome.")}
      </p>}
      {progression.cacheReadIssue && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Не вдалося прочитати частину локальної чернетки цього уроку. Показано доступні локальні дані та збережені дані сервера; незбережені локальні зміни можуть бути відсутні.", "Some of this lesson's local draft could not be read. Showing recoverable local data and saved server data; unsaved local edits may be missing.")}
      </p>}
      {progression.progressSaveFailed && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Збереження прогресу на сервері не підтверджено. Поточний результат і чернетка залишаються тут. Після відновлення зв’язку можна повторно перевірити вправу або завершити урок, якщо всі кроки виконано.", "Server progress save was not confirmed. Your current result and draft remain here. When connected, you may verify again or complete the lesson if all steps are finished.")}
      </p>}
      {progression.completionFailed && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Сервер не підтвердив завершення уроку. Ваш прогрес залишився тут; повторіть завершення вручну.", "The server did not confirm lesson completion. Your progress remains here; retry completion manually.")}
      </p>}
      {/* Top Header & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/modules/${lesson.node_id}`}
          className="inline-flex min-h-11 max-w-full items-center text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> {tr("До списку уроків модуля", "Back to module lessons")}
        </Link>
        {!offline && <Link
          href={`/mentor?prompt=${encodeURIComponent(
            tr(`Поясни детальніше тему уроку: ${translated?.title ?? lesson.title}`, `Explain the lesson topic: ${translated?.title ?? lesson.title}`)
          )}`}
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-amber-500" aria-hidden="true" />
          {tr("Запитати наставника про урок", "Ask mentor about the lesson")}
        </Link>}
      </div>

      {/* Lesson Meta Banner */}
      <div className="min-w-0 bg-white p-4 sm:p-8 rounded-2xl border border-stone-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant="info">{tr("Теоретичний модуль", "Theory module")}</Badge>
          <span className="rounded-lg bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700" role="status">{localeLabel}</span>
          {showEnglish && localeStatus === "error" && <Button variant="secondary" size="sm" disabled={offline} onClick={() => { if (!isLessonOffline()) setTranslationRetry(value => value + 1); }}>Retry English text</Button>}
          {progression.isCompleted && (
            <Badge variant="success">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              {tr("Пройдено 100%", "100% completed")}
            </Badge>
          )}
        </div>
        <h1 id="lesson-page-title" lang={contentLocale} tabIndex={-1} className="[overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500 text-2xl sm:text-3xl font-bold text-stone-900 mb-3 tracking-tight">
          {translated?.title ?? lesson.title}
        </h1>
        <p lang={contentLocale} className="[overflow-wrap:anywhere] text-stone-600 text-sm sm:text-base leading-relaxed">
          {translated?.outcome ?? lesson.outcome}
        </p>

        {totalSteps > 1 && (
          <div className="mt-6 pt-6 border-t border-stone-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-500">
              <span>
                {tr(`Крок ${currentStep + 1} з ${totalSteps}`, `Step ${currentStep + 1} of ${totalSteps}`)}
              </span>
              <span>{tr(`Опрацьовано: ${progressPercent}%`, `Completed: ${progressPercent}%`)}</span>
            </div>
            <div role="progressbar" aria-label={tr("Опрацьовані кроки", "Completed steps")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent} aria-valuetext={tr(`${progression.completedSteps.length} з ${totalSteps}`, `${progression.completedSteps.length} of ${totalSteps}`)}><ProgressBar progress={progressPercent} /></div>
          </div>
        )}
        {resumeStep && canResume && !progression.isCompleted && (
          <section aria-label={tr("Продовжити цей урок", "Continue this lesson")}
            className="mt-5 min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 sm:p-4">
            <div>
              <p className="text-xs font-semibold text-indigo-800">
                {tr(`Крок ${resumeIndex + 1} з ${totalSteps} · наступна незавершена вимога`, `Step ${resumeIndex + 1} of ${totalSteps} · next unfinished requirement`)}
              </p>
              <h2 lang={contentLocale} className="mt-1 font-semibold text-stone-900 [overflow-wrap:anywhere]">{resumeStep.title}</h2>
              <p className="mt-1 text-sm text-stone-700">{resumeExercise
                ? tr("Теорію вже опрацьовано; вправа очікує розв’язку. Перейдіть прямо до редактора, не змінюючи його вміст.",
                  "Theory already reviewed; exercise still pending. Jump directly to the editor without changing its content.")
                : tr("Опрацюйте теорію цього кроку, перш ніж переходити далі.", "Review this step’s theory before continuing.")}</p>
              <p className="mt-1 text-xs text-stone-500">{tr("Це стан виконання уроку, а не підтвердження знань.", "This is lesson progress, not proof of mastery.")}</p>
            </div>
            <Button type="button" onClick={resumeUnfinished} className="min-h-11 w-full whitespace-normal sm:w-auto">
              {resumeExercise
                ? (resumeIndex === currentStep ? tr("Продовжити вправу", "Continue exercise") : tr(`Продовжити вправу кроку ${resumeIndex + 1}`, `Continue exercise in step ${resumeIndex + 1}`))
                : (resumeIndex === currentStep ? tr("Продовжити теорію", "Continue theory") : tr(`Повернутися до кроку ${resumeIndex + 1}`, `Return to step ${resumeIndex + 1}`))}
            </Button>
          </section>
        )}
      </div>

      {/* Interactive Step Tabs with Strict Gating & Lock Icons */}
      {totalSteps > 1 && (
        <StepTabs
          steps={steps}
          contentLocale={contentLocale}
          currentStep={currentStep}
          completedSteps={progression.completedSteps}
          partiallyCompletedSteps={progression.partiallyCompletedSteps}
          isStepLocked={progression.isStepLocked}
          onSelectStep={idx => { if (idx !== currentStep && !progression.isStepLocked(idx)) stepFocus.current = "lesson-active-step"; progression.goToStep(idx); }}
        />
      )}

      {/* Active Step Content */}
      {activeStep && (
        <div id="lesson-active-step" tabIndex={-1} role="region" aria-labelledby="lesson-active-step-label lesson-theory-title" className="min-w-0 space-y-6 focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span id="lesson-active-step-label" className="sr-only">{tr(`Крок ${currentStep + 1}:`, `Step ${currentStep + 1}:`)}</span>
          {/* Step Theory Viewer */}
          <TheoryViewer
            title={activeStep.title}
            contentLocale={contentLocale}
            content={activeStep.content_markdown}
            codeExample={activeStep.code_example}
            stepNumber={currentStep + 1}
            isTheoryRead={isTheoryRead}
            onMarkTheoryRead={handleMarkTheoryRead}
          />

          {/* Step Micro-Task Editor (if defined) */}
          {activeMicroTask && (
            <MicroTaskEditor
              microTask={activeMicroTask}
              stepTitle={activeStep.title}
              theoryContext={activeStep.content_markdown}
              nodeId={lesson.node_id}
              userCode={progression.currentStepCode}
              onChangeCode={progression.handleUpdateCode}
              onRunPlayground={progression.handleRunPlayground}
              onVerifySolution={progression.handleVerifySolution}
              onResetCode={progression.handleResetCode}
              isRunning={progression.isRunningCode}
              offline={offline}
              codeOutput={progression.codeOutput}
              attemptsCount={progression.attemptsPerStep[currentStep] || 0}
              showSolution={Boolean(progression.showSolutionPerStep[currentStep])}
              onToggleSolution={progression.toggleSolution}
              showHints={Boolean(progression.showHintsPerStep[currentStep])}
              onToggleHints={progression.toggleHints}
              revealedHints={progression.revealedHintsPerStep[currentStep] || []}
              onRevealNextHint={progression.revealNextHint}
              onToggleSelfCheck={progression.toggleSelfCheck}
              selfCheckOpen={Boolean(progression.selfCheckPerStep[currentStep])}
              isPassed={isMicroTaskPassed}
            />
          )}

          <AiStudyBrief key={`${lesson.id}:${activeStep.id}`} title={translated?.title ?? lesson.title} outcome={translated?.outcome ?? lesson.outcome}
            step={activeStep} editorCode={progression.currentStepCode} />

          {/* Step Bottom Navigation Bar */}
          <StepNavigationFooter
            currentStep={currentStep}
            totalSteps={totalSteps}
            isTheoryRead={isTheoryRead}
            hasMicroTask={Boolean(activeMicroTask)}
            isMicroTaskPassed={isMicroTaskPassed}
            isCurrentStepCompleted={isCurrentStepCompleted}
            isLessonCompleted={progression.isCompleted}
            hasRecommendedTasks={hasRecommendedTasks}
            onPrev={() => { if (currentStep > 0) stepFocus.current = "lesson-active-step"; progression.goToPrevStep(); }}
            onNext={() => { if (isCurrentStepCompleted && currentStep + 1 < totalSteps) stepFocus.current = "lesson-active-step"; progression.goToNextStep(); }}
            onCompleteLesson={handleCompleteLesson}
            isCompleting={progression.isCompleting}
            isRunnerBusy={progression.isRunningCode}
            offline={offline}
          />
        </div>
      )}

      {/* Practice Recommendation Bridge Card (unlocked upon completion or when available) */}
      {lesson.recommended_tasks && lesson.recommended_tasks.length > 0 && (
        <section ref={practiceOptions} tabIndex={-1} aria-label={tr("Варіанти практики після уроку", "Practice options after the lesson")}
          className="min-w-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
          <PracticeBridgeCard
            tasks={lesson.recommended_tasks}
            isLessonCompleted={progression.isCompleted}
            moduleId={lesson.node_id}
            offline={offline}
            sessionCurrent={sessionCurrent}
          />
        </section>
      )}

      {/* Reset Micro-Task Code Confirmation Dialog */}
      <ConfirmDialog
        isOpen={progression.isResetModalOpen}
        onClose={progression.closeResetModal}
        onConfirm={progression.confirmResetCode}
        title={tr("Скинути код кроку?", "Reset step code?")}
        description={tr("Ваш поточний код буде замінено на стартовий шаблон цієї мікрозадачі.", "Your current code will be replaced with the starter template for this exercise.")}
        confirmText={tr("Скинути код", "Reset code")}
        cancelText={tr("Скасувати", "Cancel")}
        variant="warning"
        iconType="reset"
      />
    </div>
  );
}
