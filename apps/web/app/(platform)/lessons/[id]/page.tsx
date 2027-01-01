"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { LessonDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";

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
  const router = useRouter();
  const id = params.id as string;

  const [lesson, setLesson] = React.useState<LessonDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    setIsLoading(true);
    api
      .getLesson(id)
      .then((data) => {
        setLesson(data);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  const progression = useLessonProgression(lesson);

  // --- All hooks MUST be called before any early return ---
  const steps = lesson?.steps || [];
  const totalSteps = steps.length;
  const currentStep = progression.currentStep;
  const activeStep = progression.activeStep;
  const activeMicroTask = progression.activeMicroTask;

  const progressPercent =
    totalSteps > 0
      ? Math.round((progression.completedSteps.length / totalSteps) * 100)
      : 0;

  const isCurrentStepCompleted = progression.isStepCompleted(currentStep);
  const isTheoryRead = Boolean(progression.theoryReadPerStep[currentStep]);
  const isMicroTaskPassed = Boolean(progression.microTaskPassedPerStep[currentStep]);

  const { markTheoryRead } = progression;
  const handleMarkTheoryRead = React.useCallback(() => {
    markTheoryRead(currentStep);
  }, [markTheoryRead, currentStep]);

  const handleCompleteLesson = React.useCallback(async () => {
    await progression.completeLesson();
    if (lesson?.recommended_tasks && lesson.recommended_tasks.length > 0) {
      router.push(`/tasks/${lesson.recommended_tasks[0].id}`);
    } else if (lesson?.node_id) {
      router.push(`/modules/${lesson.node_id}`);
    }
  }, [progression, lesson, router]);

  // --- Early returns AFTER all hooks ---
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
      <div className="p-12 text-center max-w-xl mx-auto space-y-4">
        <p className="text-stone-600">Урок не знайдено або він недоступний.</p>
        <Link href="/roadmap">
          <Button variant="secondary">До карти знань</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href={`/modules/${lesson.node_id}`}
          className="inline-flex items-center text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> До списку уроків модуля
        </Link>
        <Link
          href={`/mentor?prompt=${encodeURIComponent(
            `Поясни детальніше тему уроку: ${lesson.title}`
          )}`}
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

      {/* Lesson Meta Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant="info">Теоретичний модуль</Badge>
          {progression.isCompleted && (
            <Badge variant="success">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              Пройдено 100%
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

      {/* Interactive Step Tabs with Strict Gating & Lock Icons */}
      {totalSteps > 1 && (
        <StepTabs
          steps={steps}
          currentStep={currentStep}
          completedSteps={progression.completedSteps}
          partiallyCompletedSteps={progression.partiallyCompletedSteps}
          isStepLocked={progression.isStepLocked}
          onSelectStep={progression.goToStep}
        />
      )}

      {/* Active Step Content */}
      {activeStep && (
        <div className="space-y-6">
          {/* Step Theory Viewer */}
          <TheoryViewer
            title={activeStep.title}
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
              codeOutput={progression.codeOutput}
              attemptsCount={progression.attemptsPerStep[currentStep] || 0}
              showSolution={Boolean(progression.showSolutionPerStep[currentStep])}
              onToggleSolution={progression.toggleSolution}
              showHints={Boolean(progression.showHintsPerStep[currentStep])}
              onToggleHints={progression.toggleHints}
              revealedHints={progression.revealedHintsPerStep[currentStep] || []}
              onRevealNextHint={progression.revealNextHint}
              onRequestAiReview={progression.requestAiReview}
              aiReviewState={
                progression.aiFeedbackPerStep[currentStep] || {
                  loading: false,
                  text: null,
                }
              }
              isPassed={isMicroTaskPassed}
            />
          )}

          <AiStudyBrief key={`${lesson.id}:${activeStep.id}`} title={lesson.title} outcome={lesson.outcome}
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
            onPrev={progression.goToPrevStep}
            onNext={progression.goToNextStep}
            onCompleteLesson={handleCompleteLesson}
            isCompleting={progression.isCompleting}
          />
        </div>
      )}

      {/* Practice Recommendation Bridge Card (unlocked upon completion or when available) */}
      {lesson.recommended_tasks && lesson.recommended_tasks.length > 0 && (
        <PracticeBridgeCard
          tasks={lesson.recommended_tasks}
          isLessonCompleted={progression.isCompleted}
          lessonTitle={lesson.title}
          lessonId={lesson.id}
        />
      )}

      {/* Reset Micro-Task Code Confirmation Dialog */}
      <ConfirmDialog
        isOpen={progression.isResetModalOpen}
        onClose={progression.closeResetModal}
        onConfirm={progression.confirmResetCode}
        title="Скинути код кроку?"
        description="Ваш поточний код буде замінено на стартовий шаблон цієї мікрозадачі."
        confirmText="Скинути код"
        cancelText="Скасувати"
        variant="warning"
        iconType="reset"
      />
    </div>
  );
}
