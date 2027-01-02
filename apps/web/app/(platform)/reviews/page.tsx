"use client";

import * as React from "react";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import type { RetentionAnswer, RetentionFeedback, RetentionSnapshot, RetentionStep, RetentionQuiz } from "@/lib/types";
import { isCurrentAuthSession, useAuthStore, useMentorStore } from "@/lib/store";
import LegacyReviewsPage from "@/components/review/LegacyReviewsPage";
import { SessionStart } from "@/components/review/SessionStart";
import { SessionPlayer } from "@/components/review/SessionPlayer";
import { buildReviewAiPayload, validReviewAiConnection, type ReviewAiConsent } from "@/components/review/aiConsent";
import { ReviewFeedback } from "@/components/review/ReviewFeedback";
import { SessionSummary } from "@/components/review/SessionSummary";
import { MarkdownView } from "@/components/ui/MarkdownView";
import { GapPracticePanel } from "./GapPracticePanel";
import { CodeCheckStatus } from "./CodeCheckStatus";
import { BudgetRecommendation } from "./BudgetRecommendation";
import { PracticeFormatChooser } from "./PracticeFormatChooser";
import { isBrowserOffline, useReviewOffline } from "@/components/review/connection";

type Home = Awaited<ReturnType<typeof api.retentionHome>>;
type CoverageSuggestion = Awaited<ReturnType<typeof api.getObjectiveCoverage>>["suggestions"][number];
type CoverageHandoff = "unchecked" | "checking" | "ready" | "unavailable" | "active" | "error";
type SavedFeedbackReadback = { sessionId: string; attemptId: string };
const englishErrors: Record<string, string> = {
  "Не вдалося завантажити повторення.": "Could not load reviews.",
  "Не вдалося почати практику.": "Could not start practice.",
  "Сесія змінилася в іншій вкладці. Перевірте завдання; вашу локальну відповідь збережено нижче.": "Session changed in another tab. Check the task; your local answer is preserved below.",
  "Сесія змінилася в іншій вкладці. Перевірте поточне завдання.": "Session changed in another tab. Check the current task.",
  "Спробу не збережено. Відповідь залишилася тут; повторіть надсилання.": "Attempt was not saved. Your answer is still here; retry submission.",
  "Тимчасова помилка. Спробуйте ще раз.": "Temporary error. Try again.",
  "Для повторної AI-перевірки налаштуйте модель у меню ментора.": "Configure your model in mentor settings before repeating an AI check.",
  "AI-перевірка поки недоступна. Ваша відповідь збережена.": "AI check unavailable. Your answer is saved.",
  "Не вдалося відкрити квіз.": "Could not open quiz.",
  "Не вдалося перевірити квіз.": "Could not check quiz.",
  "Потрібне окреме підтвердження AI-перевірки.": "Separate AI-check consent is required."
};

export default function ReviewsPage() {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const offline = useReviewOffline();
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const [coverageObjective, setCoverageObjective] = React.useState<string | null>(null);
  const [coverageChoice, setCoverageChoice] = React.useState<CoverageSuggestion | null>(null);
  const [coverageStatus, setCoverageStatus] = React.useState<CoverageHandoff>("unchecked");
  const coverageSequence = React.useRef(0);
  const [coverageEpoch, setCoverageEpoch] = React.useState(sessionEpoch);
  const coveragePending = React.useRef(false);
  const [homeRetry, setHomeRetry] = React.useState(0);
  const [home, setHome] = React.useState<Home | null>(null);
  const [snapshot, setSnapshot] = React.useState<RetentionSnapshot | null>(null);
  const [answer, setAnswer] = React.useState<RetentionAnswer | null>(null);
  const [feedback, setFeedback] = React.useState<RetentionFeedback | null>(null);
  const [pendingFeedback, setPendingFeedback] = React.useState<SavedFeedbackReadback | null>(null);
  const feedbackReadLock = React.useRef<SavedFeedbackReadback | null>(null);
  const readback = pendingFeedback?.sessionId === snapshot?.id ? pendingFeedback : null;
  const [lastStep, setLastStep] = React.useState<RetentionStep | null>(null);
  const [legacy, setLegacy] = React.useState(false);
  const [quiz, setQuiz] = React.useState<RetentionQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [conflictAnswer, setConflictAnswer] = React.useState<RetentionAnswer | null>(null);
  const keyRef = React.useRef<string | null>(null);
  const leavingSummaryRef = React.useRef(false);
  const stepStartedRef = React.useRef<number>(0);
  const lastStepIdRef = React.useRef<string | null>(null);
  const hydrateMentor = useMentorStore((state) => state.hydrate);
  const mentor = useMentorStore();
  const stage = readback ? `feedback-readback:${readback.attemptId}` : feedback ? `feedback:${feedback.attempt_id}` : snapshot?.status === "completed" ? `summary:${snapshot.id}` : snapshot?.status === "paused" ? `paused:${snapshot.id}` : snapshot?.next_step ? `step:${snapshot.next_step.id}` : snapshot ? `finish:${snapshot.id}` : quiz ? `quiz:${quiz.id}:${quiz.status}` : "home";
  const previousStage = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (loading || busy) return;
    const previous = previousStage.current;
    previousStage.current = stage;
    if (previous !== null && previous !== stage && document.activeElement === document.body) {
      const target = stage.startsWith("quiz:") ? "review-quiz-heading" : stage.startsWith("feedback-readback:") ? "review-feedback-recovery-heading" : stage.startsWith("feedback:") ? "review-feedback-heading" : stage.startsWith("step:") ? "review-step-heading" : stage.startsWith("paused:") ? "review-paused-heading" : stage.startsWith("finish:") ? "review-finish-heading" : stage.startsWith("summary:") ? "review-summary-heading" : "review-home-anchor";
      document.getElementById(target)?.focus();
    }
  }, [stage, loading, busy]);

  React.useEffect(() => { hydrateMentor(); }, [hydrateMentor]);
  React.useEffect(() => {
    setCoverageEpoch(sessionEpoch);
    setCoverageChoice(null);
    setCoverageStatus("unchecked");
    const values = new URLSearchParams(window.location.search).getAll("objective");
    setCoverageObjective(values.length === 1 && values[0].length > 0 && values[0].length <= 128 ? values[0] : null);
    const invalidate = () => {
      coverageSequence.current += 1;
      if (coveragePending.current) setBusy(false);
      coveragePending.current = false;
      setCoverageChoice(null);
      setCoverageStatus("unchecked");
    };
    window.addEventListener("offline", invalidate);
    return () => {
      coverageSequence.current += 1;
      coveragePending.current = false;
      window.removeEventListener("offline", invalidate);
    };
  }, [sessionEpoch]);
  React.useEffect(() => {
    let cancelled = false;
    if (isBrowserOffline()) {
      setLoading(false);
      setError("Не вдалося завантажити повторення.");
      return;
    }
    setLoading(true);
    setError(null);
    api.retentionHome().then((result) => { if (!cancelled) setHome(result); })
      .catch((failure: unknown) => {
        if (cancelled) return;
        if (failure instanceof ApiError && failure.code === "retention_not_enabled") setLegacy(true);
        else setError(failure instanceof Error ? failure.message : "Не вдалося завантажити повторення.");
      }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [homeRetry]);
  React.useEffect(() => {
    if (!snapshot?.next_step || lastStepIdRef.current === snapshot.next_step.id) return;
    lastStepIdRef.current = snapshot.next_step.id;
    stepStartedRef.current = Date.now();
    setAnswer(snapshot.next_step.draft ?? (snapshot.next_step.kind === "code" && snapshot.next_step.starter_code
      ? { kind: "code", code: snapshot.next_step.starter_code } : null));
    keyRef.current = null;
  }, [snapshot?.next_step]);

  const handleError = React.useCallback(async (failure: unknown, sessionId?: string) => {
    if (failure instanceof ApiError && ["version_conflict", "step_out_of_order", "step_already_answered", "step_not_answerable"].includes(failure.code ?? "") && sessionId && !isBrowserOffline()) {
      try {
        setConflictAnswer(answer);
        keyRef.current = null;
        setSnapshot(await api.getRetentionSession(sessionId));
        setError(answer
          ? "Сесія змінилася в іншій вкладці. Перевірте завдання; вашу локальну відповідь збережено нижче."
          : "Сесія змінилася в іншій вкладці. Перевірте поточне завдання.");
        return;
      } catch { /* show the original error */ }
    }
    if (failure instanceof ApiError && ["ai_consent_required", "ai_consent_scope_invalid"].includes(failure.code ?? "")) {
      setError("Потрібне окреме підтвердження AI-перевірки."); return;
    }
    if (failure instanceof ApiError && failure.code === "attempt_not_saved") {
      setError("Спробу не збережено. Відповідь залишилася тут; повторіть надсилання.");
      return;
    }
    setError(failure instanceof Error ? failure.message : "Тимчасова помилка. Спробуйте ще раз.");
  }, [answer]);

  const start = async (budget: 600 | 900) => {
    if (isBrowserOffline()) return;
    setBusy(true); setError(null);
    try { setSnapshot(await api.startRetentionSession(budget)); }
    catch (failure) { await handleError(failure); }
    finally { setBusy(false); }
  };
  const startPractice = async () => {
    setBusy(true); setError(null);
    try { setSnapshot(await api.startRetentionPractice()); }
    catch (failure) { await handleError(failure); }
    finally { setBusy(false); }
  };
  const startGapPractice = async (objectiveId: string) => {
    if (isBrowserOffline()) return;
    if (busy) return;
    setBusy(true); setError(null);
    try {
      let current = await api.startObjectivePractice(objectiveId);
      if (current.status === "paused") current = await api.changeRetentionSession(current.id, "resume", current.version);
      setSnapshot(current);
    } catch (failure) { await handleError(failure); }
    finally { setBusy(false); }
  };
  const startSelectedPractice = async (objectiveIds: string[]) => {
    if (!home || snapshot || quiz || busy || coveragePending.current || isBrowserOffline() ||
        !isCurrentAuthSession(sessionEpoch) || objectiveIds.length < 2 || objectiveIds.length > 5 ||
        new Set(objectiveIds).size !== objectiveIds.length) return;
    coveragePending.current = true;
    const ticket = ++coverageSequence.current;
    const valid = () => coverageSequence.current === ticket && isCurrentAuthSession(sessionEpoch) && !isBrowserOffline();
    setBusy(true); setError(null);
    try {
      const freshHome = await api.retentionHome();
      if (!valid()) return;
      setHome(freshHome);
      if (freshHome.active_session_id || freshHome.active_practice_session_id) {
        setError(t("Є активна сесія. Продовжіть її перед початком нового набору.", "An active session exists. Resume it before starting a new set."));
        return;
      }
      const formats = await api.practiceFormats();
      if (!valid()) return;
      const available = new Set(formats.formats.flatMap(format => format.choices.map(choice => choice.objective_id)));
      if (!objectiveIds.every(id => available.has(id))) {
        setError(t("Одна з обраних цілей більше недоступна. Оновіть формати й перевірте набір.", "A selected objective is no longer available. Refresh formats and check the set."));
        return;
      }
      const actual = await api.startSelectedPractice(objectiveIds);
      if (valid()) setSnapshot(actual);
    } catch (failure) {
      if (valid()) {
        if (failure instanceof ApiError && failure.code === "selected_practice_unavailable")
          setError(t("Набір більше недоступний. Часткова практика не почалася; оновіть формати.", "The set is no longer available. No partial practice started; refresh formats."));
        else await handleError(failure);
      }
    } finally {
      if (coverageSequence.current === ticket) {
        coveragePending.current = false;
        if (isCurrentAuthSession(sessionEpoch)) setBusy(false);
      }
    }
  };
  const checkCoverageChoice = async (startSelected: boolean) => {
    if (!coverageObjective || !home || snapshot || quiz || busy || coveragePending.current ||
        isBrowserOffline() || !isCurrentAuthSession(sessionEpoch)) return;
    if (startSelected && (coverageStatus !== "ready" || coverageChoice?.objective_id !== coverageObjective)) return;
    coveragePending.current = true;
    const ticket = ++coverageSequence.current;
    const objective = coverageObjective;
    const valid = () => coverageSequence.current === ticket && isCurrentAuthSession(sessionEpoch) && !isBrowserOffline();
    setBusy(true); setCoverageChoice(null); setCoverageStatus("checking");
    try {
      const freshHome = await api.retentionHome();
      if (!valid()) return;
      setHome(freshHome);
      if (freshHome.active_session_id || freshHome.active_practice_session_id) {
        setCoverageStatus("active"); return;
      }
      const report = await api.getObjectiveCoverage();
      if (!valid()) return;
      const choice = report.suggestions.find(item => item.objective_id === objective);
      if (!choice) { setCoverageStatus("unavailable"); return; }
      if (!startSelected) {
        setCoverageChoice(choice); setCoverageStatus("ready"); return;
      }
      // Explicit click only. Backend rechecks eligibility and may return an
      // existing practice session; show that actual receipt, never infer it.
      const actual = await api.startObjectivePractice(choice.objective_id);
      if (!valid()) return;
      setSnapshot(actual);
      setCoverageObjective(null);
      setCoverageStatus("unchecked");
    } catch {
      if (valid()) setCoverageStatus("error");
    } finally {
      if (coverageSequence.current === ticket) {
        coveragePending.current = false;
        if (isCurrentAuthSession(sessionEpoch)) setBusy(false);
      }
    }
  };
  const resume = async (practice = false) => {
    if (isBrowserOffline()) return;
    const sessionId = snapshot?.id ?? (practice ? home?.active_practice_session_id : home?.active_session_id);
    if (!sessionId) return;
    setBusy(true); setError(null);
    try {
      let current = await api.getRetentionSession(sessionId);
      if (current.status === "paused") current = await api.changeRetentionSession(current.id, "resume", current.version);
      setSnapshot(current);
    } catch (failure) { await handleError(failure, sessionId); }
    finally { setBusy(false); }
  };
  const leaveSummary = async (practice: boolean) => {
    if (isBrowserOffline()) return;
    if (snapshot?.status !== "completed" || busy || leavingSummaryRef.current) return;
    leavingSummaryRef.current = true;
    setBusy(true); setError(null);
    try {
      const fresh = await api.retentionHome();
      let next: RetentionSnapshot | null = null;
      if (practice) {
        if (fresh.active_practice_session_id) {
          next = await api.getRetentionSession(fresh.active_practice_session_id);
          if (next.status === "paused")
            next = await api.changeRetentionSession(next.id, "resume", next.version);
        } else {
          next = await api.startRetentionPractice();
        }
      }
      // Do not discard the finished session when fetching the next one fails.
      // Start a new UI lifecycle only after the server confirms the new state.
      setHome(fresh);
      setAnswer(null);
      setFeedback(null);
      setPendingFeedback(null);
      setLastStep(null);
      setConflictAnswer(null);
      setQuiz(null);
      setQuizAnswers({});
      lastStepIdRef.current = null;
      keyRef.current = null;
      setSnapshot(next);
    } catch (failure) { await handleError(failure); }
    finally { leavingSummaryRef.current = false; setBusy(false); }
  };
  const openHistory = async () => {
    if (!home?.recent_completed_session_id) return;
    setBusy(true); setError(null);
    try { setSnapshot(await api.getRetentionSession(home.recent_completed_session_id)); }
    catch (failure) { await handleError(failure, home.recent_completed_session_id); }
    finally { setBusy(false); }
  };
  const openAttempt = async (attemptId: string) => {
    if (isBrowserOffline()) return;
    setBusy(true); setError(null);
    try { setFeedback(await api.getRetentionFeedback(attemptId)); }
    catch (failure) { await handleError(failure, snapshot?.id); }
    finally { setBusy(false); }
  };
  // An accepted attempt and its explanation are two separate HTTP operations.
  // A failed feedback GET must not turn a confirmed POST into a save failure,
  // advance the learner silently, or replay a potentially graded submission.
  const readSavedFeedback = async (target: SavedFeedbackReadback) => {
    if (feedbackReadLock.current || !isCurrentAuthSession(sessionEpoch)) return;
    feedbackReadLock.current = target;
    setPendingFeedback(target);
    setFeedback(null);
    try {
      if (isBrowserOffline()) return;
      const receipt = await api.getRetentionFeedback(target.attemptId);
      if (feedbackReadLock.current !== target || !isCurrentAuthSession(sessionEpoch) || receipt?.attempt_id !== target.attemptId) return;
      setFeedback(receipt);
      setPendingFeedback(null);
    } catch { /* Keep the exact saved attempt available for a read-only retry. */ }
    finally { if (feedbackReadLock.current === target) feedbackReadLock.current = null; }
  };
  const retrySavedFeedback = async () => {
    if (!readback || busy || feedbackReadLock.current || isBrowserOffline() || !isCurrentAuthSession(sessionEpoch)) return;
    setBusy(true); setError(null);
    try { await readSavedFeedback(readback); }
    finally { setBusy(false); }
  };

  const submit = async (kind: "answer" | "dont_remember" | "skip", aiPreview?: ReviewAiConsent) => {
    if (isBrowserOffline()) return;
    const current = snapshot;
    const step = current?.next_step;
    if (!current || !step || busy || readback) return;
    // Undefined is an ordinary non-AI attempt; null is stale/invalid consent.
    const aiPayload = buildReviewAiPayload(kind, step, answer, aiPreview, mentor);
    if (aiPayload === null) return;
    setBusy(true); setError(null);
    const key = keyRef.current ?? crypto.randomUUID();
    keyRef.current = key;
    const duration = Math.max(0, Math.min(3600, Math.floor((Date.now() - stepStartedRef.current) / 1000)));
    try {
      const result = await api.submitRetentionAttempt(current.id, step.id, key, {
        expected_version: current.version, attempt_kind: kind,
        answer_payload: kind === "answer" ? answer ?? undefined : undefined,
        active_duration_seconds: duration, ...(aiPayload ?? {}),
      });
      if (!isCurrentAuthSession(sessionEpoch)) return;
      if (result?.snapshot?.id !== current.id || typeof result.attempt_id !== "string" || !result.attempt_id.trim()) {
        throw new Error(t("Збереження спроби не підтверджено. Відповідь залишилася тут.", "Attempt receipt not confirmed. Your answer remains here."));
      }
      keyRef.current = null;
      setConflictAnswer(null);
      setLastStep(step);
      setSnapshot(result.snapshot);
      if (kind === "skip") { setFeedback(null); setAnswer(null); return; }
      await readSavedFeedback({ sessionId: current.id, attemptId: result.attempt_id });
    } catch (failure) { await handleError(failure, current.id); }
    finally { setBusy(false); }
  };
  const pause = async () => {
    if (!snapshot) return;
    setBusy(true); setError(null);
    try {
      let current = snapshot;
      if (current.next_step && answer && (
        answer.kind === "choice" || ("no_output" in answer && answer.no_output === true) ||
        ("text" in answer && answer.text.trim().length > 0) ||
        ("stdout" in answer && !!answer.stdout?.trim()) ||
        ("code" in answer && answer.code.trim().length > 0)
      )) {
        current = await api.saveRetentionDraft(current.id, current.next_step.id,
          current.version, answer, Math.min(3600, Math.floor((Date.now() - stepStartedRef.current) / 1000)));
      }
      setSnapshot(await api.changeRetentionSession(current.id, "pause", current.version));
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const finish = async () => {
    if (!snapshot) return;
    setBusy(true); setError(null);
    try { setSnapshot(await api.changeRetentionSession(snapshot.id, "finish", snapshot.version)); }
    catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const selfCheck = async (decisions: { criterion_id: string; status: "met" | "partial" | "missed" }[]) => {
    if (isBrowserOffline()) return;
    if (!snapshot || !feedback) return;
    setBusy(true); setError(null);
    try {
      const result = await api.selfCheckRetentionAttempt(feedback.attempt_id, snapshot.version, decisions);
      setSnapshot(result.snapshot);
      setFeedback(await api.getRetentionFeedback(feedback.attempt_id));
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const setReviewedEffort = async (value: "hard" | "good" | "easy") => {
    if (isBrowserOffline()) return;
    if (!snapshot || !feedback) return;
    setBusy(true); setError(null);
    try {
      const result = await api.setRetentionEffort(feedback.attempt_id, snapshot.version, value);
      setSnapshot(result.snapshot);
      setFeedback(await api.getRetentionFeedback(feedback.attempt_id));
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const recheck = async () => {
    if (!feedback || !snapshot) return;
    setBusy(true); setError(null);
    try {
      const result = await api.recheckRetentionCode(feedback.attempt_id);
      setSnapshot(result.snapshot);
      setFeedback(await api.getRetentionFeedback(feedback.attempt_id));
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const dispute = async (reason: string) => {
    if (isBrowserOffline()) return;
    if (!feedback || !snapshot) return;
    setBusy(true); setError(null);
    try {
      const result = await api.disputeRetentionAttempt(feedback.attempt_id, snapshot.version, reason);
      setSnapshot(result.snapshot);
      setFeedback(await api.getRetentionFeedback(feedback.attempt_id));
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };
  const reevaluate = async () => {
    if (isBrowserOffline() || busy || !feedback || !snapshot) return;
    const configured = validReviewAiConnection(mentor);
    if (!configured) { setError("Для повторної AI-перевірки налаштуйте модель у меню ментора."); return; }
    setBusy(true); setError(null);
    try {
      const result = await api.reevaluateRetentionAttempt(feedback.attempt_id, snapshot.version, {
        api_base_url: mentor.apiBaseUrl.trim(), model: mentor.model.trim(), api_key: mentor.apiKey,
        fallback_models: mentor.fallbacks.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 1),
      }, true);
      setSnapshot(result.snapshot);
      setFeedback(await api.getRetentionFeedback(feedback.attempt_id));
      if (["disputed", "unavailable"].includes(result.evaluation_status))
        setError("AI-перевірка поки недоступна. Ваша відповідь збережена.");
    } catch (failure) { await handleError(failure, snapshot.id); }
    finally { setBusy(false); }
  };

  const startQuiz = async (moduleId: string) => {
    if (isBrowserOffline()) return;
    setBusy(true); setError(null);
    try { setQuiz(await api.startRetentionQuiz(moduleId)); setQuizAnswers({}); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося відкрити квіз."); }
    finally { setBusy(false); }
  };
  const submitQuiz = async () => {
    if (!quiz) return;
    setBusy(true); setError(null);
    try {
      setQuiz(await api.submitRetentionQuiz(quiz.id, quiz.version,
        Object.entries(quizAnswers).map(([item_id, option_id]) => ({ item_id, option_id }))));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося перевірити квіз."); }
    finally { setBusy(false); }
  };

  if (loading) return <p className="p-6 text-stone-600" role="status">{t("Завантажуємо повторення…", "Loading reviews…")}</p>;
  if (legacy) return <><p className="rounded-xl bg-stone-100 p-3 text-sm text-stone-600">{t("Картки й авторські відповіді показано мовою оригіналу; оцінка пригадування є самооцінкою.", "Cards and authored reference answers stay in their source language; recall ratings are self-assessments.")}</p><LegacyReviewsPage /></>;
  return (
    <section aria-label={t("Повторення", "Reviews")} className="mx-auto w-full min-w-0 max-w-4xl space-y-5 pb-12">
      <p id="review-home-anchor" tabIndex={-1} className="text-xs text-stone-500 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Запитання, відповіді й матеріали банку показано мовою оригіналу.", "Questions, reference answers, feedback and authored bank content are shown in their source language (usually Ukrainian).")}</p>
      {offline && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {t("Браузер повідомляє, що немає з’єднання. Введені відповіді залишаються в цій відкритій вкладці; не оновлюйте сторінку. Після відновлення з’єднання повторіть потрібну дію вручну. Автоматичного повторного надсилання немає; стан уже відправлених запитів може бути невідомим.", "Your browser reports no connection. Answers stay in this open tab; do not reload. When connectivity returns, retry the action yourself. There is no automatic retry; previously sent requests may have an unknown outcome.")}
      </p>}
      {!home && !snapshot && error && <button type="button" disabled={offline || busy} onClick={() => setHomeRetry((value) => value + 1)}
        className="min-h-11 rounded-lg border border-control-border bg-surface-raised px-4 py-2 text-sm font-semibold text-primary-ink focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">{t("Повторити завантаження", "Retry loading reviews")}</button>}
      {error && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900">{locale === "en" ? englishErrors[error] ?? error : error}</div>}
      {conflictAnswer && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold">{t("Локальна відповідь до зміни сесії", "Local answer before the session changed")}</p>
        <pre tabIndex={0} aria-label={t("Локальна відповідь", "Local answer")} className="mt-2 max-w-full overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500">{
          "text" in conflictAnswer ? conflictAnswer.text : "stdout" in conflictAnswer ? conflictAnswer.stdout :
            "code" in conflictAnswer ? conflictAnswer.code : "option_id" in conflictAnswer ? conflictAnswer.option_id : t("Немає виводу", "No output")
        }</pre>
        <button type="button" onClick={() => { setConflictAnswer(null); document.getElementById("review-home-anchor")?.focus(); }} className="mt-2 min-h-11 text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Приховати", "Hide")}</button>
      </div>}
      {!snapshot && home && !quiz && coverageObjective && coverageEpoch === sessionEpoch && isCurrentAuthSession(sessionEpoch) && <section className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
        <h2 className="font-semibold">{t("Перевірка, обрана в охопленні", "Check selected from coverage")}</h2>
        <p className="text-sm">{t("Перевіримо, чи ціль ще доступна. Нова сесія не запускається без вашого натискання.", "Check whether the objective is still available. No new session starts without your click.")}</p>
        {coverageStatus === "ready" && coverageChoice && <p className="break-words font-medium">{coverageChoice.title}</p>}
        <p role="status" className="text-sm text-stone-600">{coverageStatus === "checking" ? t("Перевіряємо актуальну доступність…", "Checking current eligibility…") : coverageStatus === "unavailable" ? t("Ціль більше не входить до доступного перегляду. Оберіть іншу в охопленні.", "The objective is no longer in the available preview. Choose another in coverage.") : coverageStatus === "active" ? t("Є активна сесія. Продовжіть її перед початком нової.", "An active session exists. Resume it before starting a new one.") : coverageStatus === "error" ? t("Не вдалося підтвердити доступність. Повторіть вручну.", "Could not confirm eligibility. Retry manually.") : ""}</p>
        {coverageStatus === "ready" ? <button type="button" disabled={busy || offline || Boolean(home.active_session_id || home.active_practice_session_id)} onClick={() => checkCoverageChoice(true)} className="min-h-11 rounded-lg bg-indigo-700 px-3 font-semibold text-white disabled:opacity-50">{t("Почати обрану практику", "Start selected practice")}</button> : <button type="button" disabled={busy || offline} onClick={() => checkCoverageChoice(false)} className="min-h-11 rounded-lg border border-indigo-300 px-3 font-semibold text-indigo-800 disabled:opacity-50">{t("Перевірити доступність", "Check eligibility")}</button>}
        <button type="button" disabled={busy} onClick={() => { setCoverageObjective(null); setCoverageChoice(null); setCoverageStatus("unchecked"); }} className="ml-2 min-h-11 text-sm text-stone-600 underline disabled:opacity-50">{t("Приховати вибір", "Dismiss selection")}</button>
      </section>}
      {!snapshot && home && !quiz && <SessionStart home={home} busy={busy || offline} onStart={start}
        onResume={() => resume()} onPractice={startPractice} onResumePractice={() => resume(true)} onHistory={openHistory} />}
      {!snapshot && home && !quiz && !home.active_session_id && home.due_count + home.new_count > 0 && <BudgetRecommendation offline={offline} />}
      {((!snapshot && home && !quiz) || (snapshot?.status === "active" && snapshot.next_step?.kind === "code") || feedback?.item_kind === "code") &&
        <CodeCheckStatus english={locale === "en"} offline={offline} />}
      {!snapshot && home && !quiz && <h2 className="border-t border-border pt-5 text-lg font-semibold text-text-primary">{t("Додаткова практика", "Additional practice")}</h2>}
      {!snapshot && home && !quiz && <GapPracticePanel offline={offline} busy={busy || offline}
        hasActivePractice={Boolean(home.active_practice_session_id)} hasActiveReview={Boolean(home.active_session_id)}
        onStart={startGapPractice} onResume={() => resume(true)} />}
      {!snapshot && home && !quiz && <PracticeFormatChooser offline={offline} busy={busy || offline}
        hasActivePractice={Boolean(home.active_practice_session_id)} onStart={startGapPractice} onStartSelected={startSelectedPractice} onResume={() => resume(true)} />}
      {!snapshot && home && <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 sm:p-6">
        <h2 className="text-xl font-bold text-stone-900">{t("Квізи за пройденими темами", "Quizzes for completed topics")}</h2>
        <p className="mt-1 text-sm text-stone-600">{t("Конкретні питання з опублікованого банку. Новий запуск змінює порядок відповідей.", "Questions from the published bank. Starting again changes option order.")}</p>
        {!quiz && <div className="mt-4 flex flex-wrap gap-2">{home.quiz_modules.length > 0 ? home.quiz_modules.map((module) =>
          <button key={module.module_id} type="button" disabled={busy || offline} onClick={() => startQuiz(module.module_id)}
            className="min-h-11 max-w-full [overflow-wrap:anywhere] rounded-lg border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            {module.title} · {module.question_count} {t("у банку · до 10 у квізі", "in bank · up to 10 per quiz")}
          </button>) : <p className="text-sm text-stone-500">{t("Для пройдених тем ще немає опублікованих квізів.", "No published quizzes for completed topics yet.")}</p>}</div>}
        {quiz && <div className="mt-5 space-y-5">
          <p id="review-quiz-heading" tabIndex={-1} role="status" className="font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{quiz.status === "completed" ? `${t("Результат:", "Result:")} ${quiz.correct_count} ${t("з", "of")} ${quiz.assigned_count}` : `${quiz.assigned_count} ${t("питань", "questions")}`}</p>
          {quiz.questions.map((question, questionIndex) => {
            const result = quiz.feedback?.find((item) => item.item_id === question.item_id);
            return <fieldset key={question.item_id} aria-describedby={`review-prompt-${question.item_id}`} className="min-w-0 space-y-2 rounded-xl border border-stone-200 p-3 sm:p-4">
              <legend className="px-1 text-sm font-semibold">{t("Питання", "Question")} {questionIndex + 1}</legend>
              <div id={`review-prompt-${question.item_id}`} tabIndex={0} role="region" aria-label={t("Текст запитання", "Question text")} className="min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere] font-semibold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">
                <MarkdownView content={question.prompt_markdown} className="review-prompt min-w-0" />
              </div>
              {question.options.map((option) => <label key={option.option_id}
                className={`flex min-h-11 min-w-0 w-full items-start gap-2 rounded-lg border p-2 text-left has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 ${quizAnswers[question.item_id] === option.option_id
                  ? "border-indigo-500 bg-indigo-50" : "border-stone-200"}`}>
                <input type="radio" name={`review-quiz-${question.item_id}`} checked={quizAnswers[question.item_id] === option.option_id} disabled={quiz.status === "completed"} onChange={() => setQuizAnswers((current) => ({ ...current, [question.item_id]: option.option_id }))} className="mt-0.5 size-5 shrink-0 accent-indigo-600" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{option.text}</span>
              </label>)}
              {result && <p className={`rounded-lg p-2 text-sm ${result.correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
                {result.correct ? t("Правильно. ", "Correct. ") : t("Помилка. ", "Incorrect. ")}{result.explanation}
              </p>}
            </fieldset>;
          })}
          <div className="flex flex-wrap gap-2">{quiz.status === "active" && <button type="button" disabled={busy || offline} onClick={submitQuiz}
            className="min-h-11 max-w-full rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">{t("Перевірити відповіді", "Check answers")}</button>}
            <button type="button" onClick={() => { setQuiz(null); setQuizAnswers({}); }} className="min-h-11 max-w-full rounded-lg border px-4 py-2 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("До списку тем", "Back to topics")}</button>
          </div>
        </div>}
      </section>}
      {snapshot?.status === "paused" && <section className="min-w-0 rounded-2xl border bg-white p-3 sm:p-6">
        <h1 id="review-paused-heading" tabIndex={-1} className="text-xl font-bold focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Сесію призупинено", "Session paused")}</h1>
        <button type="button" disabled={busy || offline} onClick={() => resume()} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-white">{t("Продовжити", "Resume")}</button>
      </section>}
      {readback && <section aria-labelledby="review-feedback-recovery-heading" className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-6">
        <h2 id="review-feedback-recovery-heading" tabIndex={-1} className="text-lg font-bold text-amber-950 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Спробу збережено; пояснення не завантажено", "Attempt saved; feedback not loaded")}</h2>
        {lastStep && <p className="text-sm font-semibold text-stone-700 [overflow-wrap:anywhere]">{lastStep.source_label}</p>}
        <p role="status" className="text-sm text-amber-950">{busy
          ? t("Завантажуємо збережене пояснення…", "Loading saved feedback…")
          : t("Повторіть лише завантаження пояснення. Спробу вже збережено, повторно відповідати або запускати AI-перевірку не потрібно.", "Retry loading the explanation only. This attempt is already saved; there is no need to submit the answer or run an AI check again.")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || offline} onClick={() => void retrySavedFeedback()}
            className="min-h-11 rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Повторити завантаження пояснення", "Retry feedback")}</button>
          <button type="button" disabled={busy} onClick={() => { if (!feedbackReadLock.current) { setPendingFeedback(null); setLastStep(null); } }}
            className="min-h-11 rounded-lg border border-amber-400 bg-white px-3 py-2 font-semibold text-amber-950 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Продовжити без пояснення", "Continue without feedback")}</button>
        </div>
        <p className="text-xs text-stone-600">{t("Збережену спробу можна відкрити в історії після завершення сесії.", "You can open the saved attempt from session history after finishing.")}</p>
      </section>}
      {snapshot && feedback && (
        <div className="space-y-4">
          {lastStep && <p className="text-sm font-semibold text-stone-700">{lastStep.source_label}</p>}
          <ReviewFeedback key={feedback.attempt_id} result={feedback} busy={busy || offline} onNext={() => setFeedback(null)} onSelfCheck={selfCheck} onRecheck={recheck}
            onDispute={dispute} onReevaluate={reevaluate} onEffortChange={setReviewedEffort} />
        </div>
      )}
      {snapshot?.status === "active" && !feedback && !readback && snapshot.next_step && (
        <SessionPlayer snapshot={snapshot} step={snapshot.next_step} answer={answer} busy={busy} offline={offline}
          onChange={setAnswer} onSubmit={() => submit("answer")}
          aiModel={validReviewAiConnection(mentor) ? mentor.model.trim() : null}
          aiEndpoint={mentor.apiBaseUrl.trim()}
          aiFallback={mentor.fallbacks.split(",").map(value => value.trim()).filter(Boolean)[0] ?? null}
          onSubmitAI={preview => submit("answer", preview)}
          onDontRemember={() => submit("dont_remember")} onSkip={() => submit("skip")} onPause={pause} />
      )}
      {snapshot?.status === "active" && !feedback && !readback && !snapshot.next_step && (
        <section className="rounded-2xl border bg-white p-6">
          <p id="review-finish-heading" tabIndex={-1} className="text-stone-700 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Початковий маршрут завершено. Завершіть сесію, щоб побачити збережені результати.", "The initial route is complete. Finish the session to view saved results.")}</p>
          <button type="button" disabled={busy || offline} onClick={finish} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{t("Завершити сесію", "Finish session")}</button>
        </section>
      )}
      {snapshot?.status === "completed" && snapshot.summary &&
        <SessionSummary retention={snapshot.summary} />}
      {snapshot?.status === "completed" && snapshot.attempt_history && snapshot.attempt_history.length > 0 && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-bold text-stone-900">{t("Відповіді цієї сесії", "Answers in this session")}</h2>
          <div className="mt-3 flex flex-wrap gap-2">{snapshot.attempt_history.map((attempt, index) => (
            <button key={attempt.attempt_id} type="button" disabled={busy || offline} onClick={() => openAttempt(attempt.attempt_id)}
              className="min-h-11 max-w-full [overflow-wrap:anywhere] rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
              {t("Відповідь", "Answer")} {index + 1} · {attempt.evaluation_status}
            </button>
          ))}</div>
        </section>
      )}
      {snapshot?.status === "completed" && !snapshot.summary &&
        <p className="rounded-xl bg-white p-5 text-stone-600">{t("Сесію завершено. Підсумок можна переглянути в історії.", "Session complete. The summary is available in history.")}</p>}
      {snapshot?.status === "completed" && !feedback && !readback && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 sm:p-6">
          <h2 className="text-lg font-bold text-indigo-950">{t("Що далі?", "What next?")}</h2>
          <p className="mt-2 text-sm text-stone-700">
            {t("Спробуйте застосувати знання на іншому прикладі: передбачте поведінку коду, знайдіть крайовий випадок або перевірте припущення.", "Apply your knowledge to another example: predict code behavior, find an edge case, or test a hypothesis.")}
            {t("Вільна практика не переносить дату планового повторення і не дає XP.", "Free practice does not move scheduled reviews or award XP.")}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {snapshot.mode === "daily" && (
              <button type="button" disabled={busy || offline} onClick={() => void leaveSummary(true)}
                className="rounded-xl bg-indigo-700 px-4 py-3 font-semibold text-white disabled:opacity-50">
                {t("Перевірити на іншому прикладі", "Check on another example")}
              </button>
            )}
            <button type="button" disabled={busy || offline} onClick={() => void leaveSummary(false)}
              className="rounded-xl border border-indigo-200 bg-white px-4 py-3 font-semibold text-indigo-900 disabled:opacity-50">
              {t("До повторень", "Back to reviews")}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
