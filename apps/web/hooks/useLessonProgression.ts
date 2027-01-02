"use client";

import * as React from "react";
import { lessonDraftKey, type DraftOwner } from "@/components/lessons/draftIdentity";
import { isLessonOffline } from "@/components/lessons/connection";
import { api } from "@/lib/api";
import { LessonDetail, LessonStep, StepMicroTask } from "@/lib/types";
import { resolveLessonDraftCode, firstIncompleteStep, LessonRunFence, hasConfirmedLessonCompletion } from "@/components/lessons/progressionGuards";
import { readLessonDraftCache } from "@/components/lessons/lessonDraftCache";

const EMPTY_LESSON_STEPS: LessonStep[] = [];

export function useLessonProgression(lesson: LessonDetail | null, draftOwner: DraftOwner | null, sessionCurrent: () => boolean) {
  const steps = lesson?.steps ?? EMPTY_LESSON_STEPS;
  const lessonId = lesson?.id || "";
  const runFence = React.useRef(new LessonRunFence());
  const completionLock = React.useRef(false);
  const lastResumeLesson = React.useRef<string | null>(null);
  React.useLayoutEffect(() => { runFence.current.invalidate(); }, [lesson]);

  const [currentStep, setCurrentStep] = React.useState(0);
  const [theoryReadPerStep, setTheoryReadPerStep] = React.useState<Record<number, boolean>>({});
  const [microTaskPassedPerStep, setMicroTaskPassedPerStep] = React.useState<Record<number, boolean>>({});
  const [userCodePerStep, setUserCodePerStep] = React.useState<Record<number, string>>({});
  const [attemptsPerStep, setAttemptsPerStep] = React.useState<Record<number, number>>({});
  const [revealedHintsPerStep, setRevealedHintsPerStep] = React.useState<Record<number, number[]>>({});
  const [showHintsPerStep, setShowHintsPerStep] = React.useState<Record<number, boolean>>({});
  const [showSolutionPerStep, setShowSolutionPerStep] = React.useState<Record<number, boolean>>({});
  const [selfCheckPerStep, setSelfCheckPerStep] = React.useState<Record<number, boolean>>({});

  const [isRunningCode, setIsRunningCode] = React.useState(false);
  const [codeOutput, setCodeOutput] = React.useState<{
    stdout: string;
    stderr: string;
    status: string;
    exit_code?: number | null;
    isVerification?: boolean;
    verificationSuccess?: boolean;
  } | null>(null);

  const [hydratedLesson, setHydratedLesson] = React.useState<LessonDetail | null>(null);
  const hydrated = Boolean(lesson && hydratedLesson === lesson);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [isCompleting, setIsCompleting] = React.useState(false);
  const [completionFailed, setCompletionFailed] = React.useState(false);
  const [progressSaveFailed, setProgressSaveFailed] = React.useState(false);
  const [cacheReadIssue, setCacheReadIssue] = React.useState(false);


  // Load from local storage on mount / lesson load with smart starter_code synchronization
  React.useEffect(() => {
    if (!lessonId || !lesson || !sessionCurrent()) return;
    // Do not persist a new key until all maps have been hydrated for that exact lesson.
    if (steps.length === 0) {
      setTheoryReadPerStep({}); setMicroTaskPassedPerStep({}); setAttemptsPerStep({}); setUserCodePerStep({});
      setIsCompleted(Boolean(lesson.is_completed));
      setCacheReadIssue(false);
      setHydratedLesson(lesson);
      return;
    }

    // Collect current official starter codes for all steps
    const currentStarterCodes: Record<number, string> = {};
    steps.forEach((step, idx) => {
      if (step.micro_task?.starter_code) {
        currentStarterCodes[idx] = step.micro_task.starter_code;
      } else if (step.code_example) {
        currentStarterCodes[idx] = step.code_example;
      } else {
        currentStarterCodes[idx] = "";
      }
    });

    // Cache failure must not discard the authenticated server's saved step data.
    const storageKey = lessonDraftKey(draftOwner, lessonId);
    const { cache: saved, unreadable } = readLessonDraftCache(() => storageKey ? localStorage.getItem(storageKey) : null);
    setCacheReadIssue(unreadable);
    try {
      const backendData = lesson.step_data;
      // A cached completion bit cannot override the server’s completion state.
      const isLessonDone = Boolean(lesson.is_completed);

      const resolvedTheory: Record<number, boolean> = {};
      const resolvedPassed: Record<number, boolean> = {};
      const resolvedAttempts: Record<number, number> = {};
      const resolvedUserCodes: Record<number, string> = {};

      // Preserve valid local edits and use server values only for missing or
      // malformed cache entries. The completion flag still comes from the server.
      const savedUserCodes: Record<number, string> = { ...backendData?.userCode, ...saved.userCode };
      const savedStarterCodes = saved.starterCode;
      const microTaskPassed: Record<number, boolean> = { ...backendData?.microTaskPassed, ...saved.microTaskPassed };
      const theoryRead: Record<number, boolean> = { ...backendData?.theoryRead, ...saved.theoryRead };
      const attempts: Record<number, number> = { ...backendData?.attempts, ...saved.attempts };

      steps.forEach((step, idx) => {
        const officialStarter = currentStarterCodes[idx] || "";
        const isPassed = Boolean(microTaskPassed[idx] || (isLessonDone && step.micro_task));
        const isRead = Boolean(theoryRead[idx] || isLessonDone);

        resolvedTheory[idx] = isRead;
        resolvedPassed[idx] = isPassed;
        resolvedAttempts[idx] = attempts[idx] || (isPassed ? 1 : 0);

        const savedUser = savedUserCodes[idx];
        const savedStarter = Object.prototype.hasOwnProperty.call(saved.userCode, idx)
          ? savedStarterCodes[idx] : undefined;
        const referenceSolution = step.micro_task?.solution_code || "";

        resolvedUserCodes[idx] = resolveLessonDraftCode({
          savedUser, savedStarter, officialStarter, referenceSolution, isPassed, isLessonDone,
        });
      });

      setTheoryReadPerStep(resolvedTheory);
      setMicroTaskPassedPerStep(resolvedPassed);
      setAttemptsPerStep(resolvedAttempts);
      setUserCodePerStep(resolvedUserCodes);
      setIsCompleted(isLessonDone);
      if (lastResumeLesson.current !== lessonId) {
        lastResumeLesson.current = lessonId;
        setCurrentStep(firstIncompleteStep(steps, resolvedTheory, resolvedPassed));
      }
      setHydratedLesson(lesson);
      return;
    } catch {
      // Keep the fallback for unexpected server/content hydration errors.
    }

    // Initialize only this lesson’s maps if its content cannot be resolved.
    setTheoryReadPerStep({}); setMicroTaskPassedPerStep({}); setAttemptsPerStep({});
    setUserCodePerStep(currentStarterCodes);
    setIsCompleted(Boolean(lesson.is_completed));
    setHydratedLesson(lesson);
  }, [lessonId, lesson, steps, draftOwner, sessionCurrent]);

  // Persist state to local storage with starterCode version tracking
  React.useEffect(() => {
    if (!lessonId || !hydrated || steps.length === 0 || !sessionCurrent()) return;
    const storageKey = lessonDraftKey(draftOwner, lessonId);
    if (!storageKey) return;
    try {
      const currentStarterCodes: Record<number, string> = {};
      steps.forEach((step, idx) => {
        currentStarterCodes[idx] =
          step.micro_task?.starter_code || step.code_example || "";
      });

      const payload = {
        theoryRead: theoryReadPerStep,
        microTaskPassed: microTaskPassedPerStep,
        userCode: userCodePerStep,
        starterCode: currentStarterCodes,
        attempts: attemptsPerStep,
        isCompleted,
        contentVersion: "2026-09-25",
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    lessonId,
    hydrated,
    steps,
    theoryReadPerStep,
    microTaskPassedPerStep,
    userCodePerStep,
    attemptsPerStep,
    isCompleted,
    draftOwner,
    sessionCurrent,
  ]);

  // Clear output on step change
  React.useEffect(() => {
    setCodeOutput(null);
  }, [currentStep]);

  // Helper: check if a step is 100% completed
  const isStepCompleted = React.useCallback(
    (idx: number): boolean => {
      const step = steps[idx];
      if (!step) return false;
      const isRead = Boolean(theoryReadPerStep[idx]);
      const hasMicroTask = Boolean(step.micro_task);
      if (!hasMicroTask) {
        return isRead;
      }
      return isRead && Boolean(microTaskPassedPerStep[idx]);
    },
    [steps, theoryReadPerStep, microTaskPassedPerStep]
  );

  // Helper: check if a step is partially completed (theory read, but microtask pending)
  const isStepPartiallyCompleted = React.useCallback(
    (idx: number): boolean => {
      const step = steps[idx];
      if (!step || !step.micro_task) return false;
      const isRead = Boolean(theoryReadPerStep[idx]);
      const isPassed = Boolean(microTaskPassedPerStep[idx]);
      return isRead && !isPassed;
    },
    [steps, theoryReadPerStep, microTaskPassedPerStep]
  );

  // Helper: check if step is locked
  const isStepLocked = React.useCallback(
    (idx: number): boolean => {
      if (idx === 0) return false; // First step is always unlocked
      // Step N is locked if Step N-1 is NOT completed
      for (let prevIdx = 0; prevIdx < idx; prevIdx++) {
        if (!isStepCompleted(prevIdx)) {
          return true;
        }
      }
      return false;
    },
    [isStepCompleted]
  );

  // Calculated arrays of indices
  const completedSteps = React.useMemo(() => {
    return steps
      .map((_, idx) => idx)
      .filter((idx) => isStepCompleted(idx));
  }, [steps, isStepCompleted]);

  const partiallyCompletedSteps = React.useMemo(() => {
    return steps
      .map((_, idx) => idx)
      .filter((idx) => isStepPartiallyCompleted(idx));
  }, [steps, isStepPartiallyCompleted]);

  const activeStep: LessonStep | undefined = steps[currentStep];
  const activeMicroTask: StepMicroTask | undefined = activeStep?.micro_task || undefined;

  const currentStepCode =
    userCodePerStep[currentStep] ??
    activeMicroTask?.starter_code ??
    activeStep?.code_example ??
    "";

  // Actions
  const markTheoryRead = React.useCallback(
    (idx = currentStep) => {
      setTheoryReadPerStep((prev) => ({
        ...prev,
        [idx]: true,
      }));
    },
    [currentStep]
  );

  const goToStep = React.useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= steps.length || idx === currentStep || isStepLocked(idx)) return;
      runFence.current.invalidate(); setCodeOutput(null);
      setCurrentStep(idx);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [isStepLocked, steps.length, currentStep]
  );

  const goToNextStep = React.useCallback(() => {
    if (!isStepCompleted(currentStep)) return;
    if (currentStep < steps.length - 1) {
      runFence.current.invalidate(); setCodeOutput(null);
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentStep, isStepCompleted, steps.length]);

  const goToPrevStep = React.useCallback(() => {
    if (currentStep > 0) {
      runFence.current.invalidate(); setCodeOutput(null);
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentStep]);

  const handleUpdateCode = React.useCallback(
    (code: string) => {
      runFence.current.invalidate(); setCodeOutput(null);
      setUserCodePerStep((prev) => ({
        ...prev,
        [currentStep]: code,
      }));
    },
    [currentStep]
  );

  const [isResetModalOpen, setIsResetModalOpen] = React.useState(false);

  const handleResetCode = React.useCallback(() => {
    setIsResetModalOpen(true);
  }, []);

  const closeResetModal = React.useCallback(() => {
    setIsResetModalOpen(false);
  }, []);

  const confirmResetCode = React.useCallback(() => {
    const starter = activeMicroTask?.starter_code || activeStep?.code_example || "";
    runFence.current.invalidate();
    setUserCodePerStep((prev) => ({
      ...prev,
      [currentStep]: starter,
    }));
    setCodeOutput(null);
    setIsResetModalOpen(false);
  }, [activeMicroTask?.starter_code, activeStep?.code_example, currentStep]);

  // Run playground code
  const handleRunPlayground = React.useCallback(async () => {
    if (!hydrated || !sessionCurrent() || isLessonOffline() || !currentStepCode.trim() || completionLock.current) return;
    const lease = runFence.current.begin();
    if (lease === null) return;
    const currentRun = () => runFence.current.current(lease) && sessionCurrent();
    setIsRunningCode(true);
    setCodeOutput(null);
    try {
      const res = await api.runCode(currentStepCode);
      if (!currentRun()) return;
      if (res.status === "success" || res.status === "error" || res.status === "timeout") {
        setAttemptsPerStep((prev) => ({
          ...prev,
          [currentStep]: (prev[currentStep] || 0) + 1,
        }));
      }
      setCodeOutput({
        ...res,
        isVerification: false,
      });
    } catch (err: unknown) {
      if (!currentRun()) return;
      const error = err as Error;
      setCodeOutput({
        stdout: "",
        stderr: error.message || "Помилка виконання коду",
        status: "runner_unavailable",
        isVerification: false,
      });
    } finally {
      if (runFence.current.finish(lease)) setIsRunningCode(false);
    }
  }, [hydrated, currentStep, currentStepCode, sessionCurrent]);

  // Run verification tests
  const handleVerifySolution = React.useCallback(async () => {
    if (!hydrated || !sessionCurrent() || isLessonOffline() || !currentStepCode.trim() || completionLock.current) return;
    const lease = runFence.current.begin();
    if (lease === null) return;
    const currentRun = () => runFence.current.current(lease) && sessionCurrent();
    setIsRunningCode(true);
    setCodeOutput(null);

    const codeToExecute = activeMicroTask?.test_code
      ? `${currentStepCode}\n\n# --- Вбудовані автоматичні тести перевірки ---\n${activeMicroTask.test_code}`
      : currentStepCode;

    try {
      const res = await api.runCode(codeToExecute);
      if (!currentRun()) return;
      if (res.status === "success" || res.status === "error" || res.status === "timeout") {
        setAttemptsPerStep((prev) => ({
          ...prev,
          [currentStep]: (prev[currentStep] || 0) + 1,
        }));
      }
      const isSuccess = res.status === "success" && (!res.exit_code || res.exit_code === 0);

      setCodeOutput({
        ...res,
        isVerification: true,
        verificationSuccess: isSuccess,
      });

      if (isSuccess) {
        const nextPassed = { ...microTaskPassedPerStep, [currentStep]: true };
        const nextRead = { ...theoryReadPerStep, [currentStep]: true };
        const nextCode = { ...userCodePerStep, [currentStep]: currentStepCode };
        setMicroTaskPassedPerStep(nextPassed);
        setTheoryReadPerStep(nextRead);
        if (!currentRun()) return;
        if (lessonId && isLessonOffline()) setProgressSaveFailed(true);
        else if (lessonId) {
          // Keep the lease until the confirmed snapshot has been saved, so a
          // following verification cannot send an older/newer snapshot out of order.
          try {
            await api.saveLessonProgress(lessonId, {
              theoryRead: nextRead,
              microTaskPassed: nextPassed,
              userCode: nextCode,
              attempts: {
                ...attemptsPerStep,
                [currentStep]: (attemptsPerStep[currentStep] || 0) + 1,
              },
            });
            if (sessionCurrent()) setProgressSaveFailed(false);
          } catch {
            if (sessionCurrent()) setProgressSaveFailed(true);
          }
        }
      }
    } catch (err: unknown) {
      if (!currentRun()) return;
      const error = err as Error;
      setCodeOutput({
        stdout: "",
        stderr: error.message || "Помилка перевірки розв'язку",
        status: "runner_unavailable",
        isVerification: true,
        verificationSuccess: false,
      });
    } finally {
      if (runFence.current.finish(lease)) setIsRunningCode(false);
    }
  }, [hydrated, sessionCurrent, activeMicroTask, currentStep, currentStepCode, lessonId, microTaskPassedPerStep, theoryReadPerStep, userCodePerStep, attemptsPerStep]);

  const toggleHints = React.useCallback(() => {
    setShowHintsPerStep((prev) => ({
      ...prev,
      [currentStep]: !prev[currentStep],
    }));
    const currentRevealed = revealedHintsPerStep[currentStep] || [];
    if (currentRevealed.length === 0 && activeMicroTask?.hints && activeMicroTask.hints.length > 0) {
      setRevealedHintsPerStep((prev) => ({
        ...prev,
        [currentStep]: [1],
      }));
    }
  }, [activeMicroTask, currentStep, revealedHintsPerStep]);

  const revealNextHint = React.useCallback(() => {
    if (!activeMicroTask?.hints) return;
    const currentRevealed = revealedHintsPerStep[currentStep] || [];
    const nextLevel = currentRevealed.length + 1;
    if (nextLevel <= activeMicroTask.hints.length) {
      setRevealedHintsPerStep((prev) => ({
        ...prev,
        [currentStep]: [...currentRevealed, nextLevel],
      }));
    }
  }, [activeMicroTask, currentStep, revealedHintsPerStep]);

  const toggleSolution = React.useCallback(() => {
    const attempts = attemptsPerStep[currentStep] || 0;
    if (attempts < 3) return; // Strict 3 attempts lock
    setShowSolutionPerStep((prev) => ({
      ...prev,
      [currentStep]: !prev[currentStep],
    }));
  }, [attemptsPerStep, currentStep]);

  // Local planning aid only. It does not inspect code, call a model, or
  // transmit the reference solution; the separate mentor drawer owns sends.
  const toggleSelfCheck = React.useCallback(() => {
    if (!hydrated || !sessionCurrent() || !activeMicroTask) return;
    setSelfCheckPerStep(previous => ({ ...previous, [currentStep]: !previous[currentStep] }));
  }, [hydrated, sessionCurrent, activeMicroTask, currentStep]);

  const completeLesson = React.useCallback(async () => {
    if (!lessonId || !hydrated || !sessionCurrent() || isLessonOffline() || runFence.current.busy() || completionLock.current) return false;
    if (isCompleted) return true; // Continue from a confirmed completed lesson without another mutation.
    completionLock.current = true;
    setCompletionFailed(false);
    setIsCompleting(true);
    try {
      const stepData = {
        theoryRead: theoryReadPerStep,
        microTaskPassed: microTaskPassedPerStep,
        userCode: userCodePerStep,
        attempts: attemptsPerStep,
      };
      const result = await api.completeLesson(lessonId, stepData);
      if (!sessionCurrent()) return false;
      if (!hasConfirmedLessonCompletion(result)) {
        setCompletionFailed(true);
        return false;
      }
      setIsCompleted(true);
      setProgressSaveFailed(false);
      return true;
    } catch {
      setCompletionFailed(true);
      return false;
    } finally {
      completionLock.current = false;
      setIsCompleting(false);
    }
  }, [lessonId, hydrated, sessionCurrent, isCompleted, theoryReadPerStep, microTaskPassedPerStep, userCodePerStep, attemptsPerStep]);

  return {
    hydrated,
    currentStep,
    steps,
    activeStep,
    activeMicroTask,
    currentStepCode,
    theoryReadPerStep,
    microTaskPassedPerStep,
    attemptsPerStep,
    revealedHintsPerStep,
    showHintsPerStep,
    showSolutionPerStep,
    selfCheckPerStep,
    isRunningCode,
    codeOutput,
    isCompleted,
    isCompleting,
    completionFailed,
    progressSaveFailed,
    cacheReadIssue,
    completedSteps,
    partiallyCompletedSteps,
    isStepCompleted,
    isStepPartiallyCompleted,
    isStepLocked,
    markTheoryRead,
    goToStep,
    goToNextStep,
    goToPrevStep,
    handleUpdateCode,
    handleResetCode,
    isResetModalOpen,
    closeResetModal,
    confirmResetCode,
    handleRunPlayground,
    handleVerifySolution,
    toggleHints,
    revealNextHint,
    toggleSolution,
    toggleSelfCheck,
    completeLesson,
  };
}
