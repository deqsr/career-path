"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { api } from "@/lib/api";
import { TaskDetail, TaskStatus } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CodeEditor } from "@/components/ui/CodeEditor";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Play,
  RotateCcw,
  Sparkles,
  CheckCircle,
  Lightbulb,
  CheckSquare,
  Square,
  Terminal,
  Clock,
  Code2,
  Lock,
  Unlock,
  Copy,
} from "lucide-react";
import { TaskPrerequisitesCard } from "@/components/tasks/TaskPrerequisitesCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MarkdownView } from "@/components/ui/MarkdownView";
import { SubmissionReview } from "@/components/tasks/SubmissionReview";
import { TaskAIBrief } from "@/components/tasks/TaskAIBrief";
import { TaskCodeDiff } from "@/components/tasks/TaskCodeDiff";
import { TaskCandidateReview } from "@/components/tasks/TaskCandidateReview";
import { canRestoreCandidate, type CandidateRestore } from "@/components/tasks/candidateReview";
import { TaskDraftSaveStatus } from "@/components/tasks/TaskDraftSaveStatus";
import { TaskRunCoach, type TaskRunSnapshot } from "@/components/tasks/TaskRunCoach";
import { TaskKindBadge } from "@/components/tasks/TaskKindBadge";
import { TaskDecompositionCard } from "@/components/tasks/TaskDecompositionCard";
import { StudentCriteriaManager } from "@/components/tasks/StudentCriteriaManager";
import { Brain } from "lucide-react";
import { matchesSession, taskDraftKey, useTaskDraftIdentity, type DraftOwner, type TaskDraftKind } from "./draftIdentity";
import { isTaskOffline, useTaskOffline } from "@/components/tasks/connection";
import { AskAiDrawer } from "@/components/ai/AskAiDrawer";
import { useTaskStatement } from "./statementLocale";
import { resolveTaskDraft } from "./resolveTaskDraft";
import { RunnerInputReceiptCard } from "./RunnerInputReceipt";
import { TaskRunReceiptExport } from "./TaskRunReceiptExport";
import { TaskRunSaveRecovery } from "./TaskRunSaveRecovery";
import { TaskRunnerRecovery } from "./TaskRunnerRecovery";
import { nextHintSnapshot, readHintSnapshot, type HintSnapshot } from "./hintSnapshot";
import { readTaskProgressAck, type TaskProgressAck } from "./taskProgressAck";
import type { UnconfirmedRunSave } from "./runSaveSnapshotUtils";
import { TaskStdoutPractice } from "./TaskStdoutPractice";
import { captureStdoutExpectation, MAX_EXPECTED_STDOUT, type StdoutExpectation } from "./stdoutPracticeUtils";
import { isRunnerInputReceipt, verifyRunnerInput, type RunnerInputReceipt } from "./runnerInputReceiptUtils";

function WorkspaceKindBadge({ kind, english }: { kind?: string; english: boolean }) {
  if (!english) return <TaskKindBadge kind={kind} />;
  const label = kind === "thinking" ? "Reasoning" : kind === "cognitive" || kind === "abstract_thinking" ? "Cognitive practice"
    : kind === "system_design" || kind === "architecture" ? "System design" : kind === "creativity" || kind === "lateral" ? "Creativity" : "Code";
  return <Badge variant={kind === "thinking" ? "warning" : "neutral"}>{label}</Badge>;
}

const TaskBrief = React.memo(function TaskBrief({ title, brief, actualLocale }: { title: string; brief: string; actualLocale: string }) {
  return (
    <div lang={actualLocale}>
      <h1 id="task-page-title" tabIndex={-1} className="[overflow-wrap:anywhere] text-xl font-bold text-stone-900 mb-2 focus-visible:ring-2 focus-visible:ring-indigo-500">{title}</h1>
      <div className="min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere]"><MarkdownView content={brief} /></div>
    </div>
  );
});

const TaskHintsList = React.memo(function TaskHintsList({
  hints,
}: {
  hints: { hint_level: number; content: string }[];
}) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  if (hints.length === 0) {
    return (
      <p className="text-xs text-stone-400">
        {tr("Застрягли? Відкрийте підказку, щоб отримати спрямування без спойлерів.", "Stuck? Reveal a hint for guidance without spoilers.")}
      </p>
    );
  }
  return (
    <div className="space-y-2.5">
      {hints.map((hint, idx) => (
        <div
          key={idx}
          className="min-w-0 [overflow-wrap:anywhere] p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-stone-800 leading-relaxed"
        >
          <span className="font-bold text-amber-900 block mb-1">
            {tr(`Підказка ${hint.hint_level}:`, `Hint ${hint.hint_level}:`)}
          </span>
          <div lang="uk"><MarkdownView content={hint.content} /></div>
        </div>
      ))}
    </div>
  );
});

export default function TaskPage() {
  const params = useParams();
  const id = params.id as string;
  const { locale } = useTranslation();
  const identity = useTaskDraftIdentity();
  if (!identity) return <p role="status" className="p-4 text-stone-600">{locale === "en" ? "Checking account identity…" : "Перевіряємо обліковий запис…"}</p>;
  if (identity.state === "changed") return <p role="alert" className="p-4 text-amber-900">{locale === "en" ? "Your session changed. Reload or sign in again before opening private drafts." : "Сесія змінилася. Оновіть сторінку або увійдіть знову перед відкриттям приватних чернеток."}</p>;
  return <TaskWorkspace key={id + ":" + identity.epoch} id={id} draftOwner={identity.owner} sessionToken={identity.token} sessionEpoch={identity.epoch} />;
}

function TaskWorkspace({ id, draftOwner, sessionToken, sessionEpoch }: { id: string; draftOwner: DraftOwner | null; sessionToken: string; sessionEpoch: number }) {
  const router = useRouter();
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;

  const offline = useTaskOffline();
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [actionFailure, setActionFailure] = React.useState<"completion" | null>(null);
  const [unconfirmedRunSave, setUnconfirmedRunSave] = React.useState<UnconfirmedRunSave | null>(null);
  const sessionCurrent = React.useCallback(() => matchesSession(sessionToken, sessionEpoch), [sessionToken, sessionEpoch]);
  const transientDrafts = React.useRef<Partial<Record<TaskDraftKind, string>>>({});
  const [draftWriteReceipt, setDraftWriteReceipt] = React.useState<{ code: string; stored: boolean } | null>(null);
  const storedCodeMatches = React.useCallback((value: string): boolean => {
    const key = taskDraftKey(draftOwner, id, "code");
    if (!key || !sessionCurrent()) return false;
    try { return localStorage.getItem(key) === value; } catch { return false; }
  }, [draftOwner, id, sessionCurrent]);
  const readDraft = React.useCallback((kind: TaskDraftKind) => {
    if (!sessionCurrent()) return null;
    if (transientDrafts.current[kind] !== undefined) return transientDrafts.current[kind] ?? null;
    const key = taskDraftKey(draftOwner, id, kind);
    if (!key) return null;
    try { return localStorage.getItem(key); } catch { return null; }
  }, [draftOwner, id, sessionCurrent]);
  const writeDraft = React.useCallback((kind: TaskDraftKind, value: string): boolean => {
    if (!sessionCurrent()) return false;
    transientDrafts.current[kind] = value;
    const key = taskDraftKey(draftOwner, id, kind);
    let stored = false;
    if (key) {
      try {
        localStorage.setItem(key, value);
        stored = kind !== "code" || localStorage.getItem(key) === value;
      } catch { /* Keep the transient draft. */ }
    }
    if (kind === "code") setDraftWriteReceipt({ code: value, stored });
    return stored;
  }, [draftOwner, id, sessionCurrent]);
  const [task, setTask] = React.useState<TaskDetail | null>(null);
  const [acknowledgedStatus, setAcknowledgedStatus] = React.useState<TaskProgressAck["status"] | null>(null);
  const taskStatus = acknowledgedStatus ?? task?.status;
  const statement = useTaskStatement(task, locale, sessionCurrent);
  const [code, setCode] = React.useState("");
  const latestEditorCode = React.useRef(code);
  React.useLayoutEffect(() => { latestEditorCode.current = code; }, [code]);
  const draftStored = draftWriteReceipt?.code === code && draftWriteReceipt.stored;
  const draftStarter = task?.starter_code || "# Напишіть ваше рішення тут\n";
  const draftBaseline = task ? (taskStatus === "completed"
    ? task.submitted_code ?? task.solution_code ?? draftStarter
    : draftStarter) : null;
  const shouldWarnDraftDeparture = React.useCallback(() => {
    if (!sessionCurrent() || draftBaseline === null) return false;
    const current = latestEditorCode.current;
    return current !== draftBaseline && !storedCodeMatches(current);
  }, [draftBaseline, sessionCurrent, storedCodeMatches]);
  React.useEffect(() => {
    const key = taskDraftKey(draftOwner, id, "code");
    if (!key) return;
    // Another tab may overwrite or clear this same scoped key. Never mistake
    // an earlier successful write for proof that the current buffer is saved.
    const onStorage = (event: StorageEvent) => {
      if ((event.key !== key && event.key !== null) || !sessionCurrent()) return;
      const current = latestEditorCode.current;
      setDraftWriteReceipt({ code: current, stored: storedCodeMatches(current) });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [draftOwner, id, sessionCurrent, storedCodeMatches]);
  React.useEffect(() => {
    // Browser reload/close only: keep normal saved-draft and unchanged
    // starter navigation frictionless. Task links have their own guard.
    if (draftStored || draftBaseline === null || code === draftBaseline) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!shouldWarnDraftDeparture()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [draftStored, draftBaseline, code, shouldWarnDraftDeparture]);
  const confirmDraftDeparture = () => !shouldWarnDraftDeparture() || window.confirm(tr(
    "Збереження цього коду в браузері не підтверджено. Якщо вийти, чернетку можна втратити. Вийти без локального збереження?",
    "This code has not been confirmed saved in your browser. Leaving may lose your draft. Leave without a local save?",
  ));
  const guardTaskNavigation = (event: { preventDefault: () => void }) => {
    if (!confirmDraftDeparture()) event.preventDefault();
  };

  const [retainedLocal, setRetainedLocal] = React.useState(false);
  const [checkedCriteria, setCheckedCriteria] = React.useState<Record<number, boolean>>({});
  const [hintSnapshot, setHintSnapshot] = React.useState<HintSnapshot | null>(null);
  const hintSnapshotRef = React.useRef<HintSnapshot | null>(null);
  const [hintReadIssue, setHintReadIssue] = React.useState<"unconfirmed" | "check_failed" | null>(null);
  const hintReadIssueRef = React.useRef<typeof hintReadIssue>(null);
  const hintOperation = React.useRef(false);
  const hintRevision = React.useRef(0);
  const markHintReadIssue = React.useCallback((issue: typeof hintReadIssue) => {
    hintReadIssueRef.current = issue;
    setHintReadIssue(issue);
  }, []);
  const acceptHintSnapshot = React.useCallback((snapshot: HintSnapshot) => {
    hintSnapshotRef.current = snapshot;
    setHintSnapshot(snapshot);
    markHintReadIssue(null);
  }, [markHintReadIssue]);
  const hints = hintSnapshot?.revealed ?? [];
  const hintsUsed = hintSnapshot?.used ?? 0;
  const totalHints = hintSnapshot?.total ?? 0;
  const [isLoading, setIsLoading] = React.useState(true);

  // Execution state
  const [isRunning, setIsRunning] = React.useState(false);
  const progressAction = React.useRef(false);
  // Any attempted server code write can obsolete a prepared review excerpt,
  // even when its response is lost. Local edits/outages without a write do not.
  const reviewSourceRevision = React.useRef(0);
  const [reviewSourceVersion, setReviewSourceVersion] = React.useState(0);
  const invalidateSavedReview = () => setReviewSourceVersion(++reviewSourceRevision.current);
  const [isSavingRun, setIsSavingRun] = React.useState(false);
  const [output, setOutput] = React.useState<(TaskRunSnapshot & Partial<RunnerInputReceipt>) | null>(null);
  const [recordedStdout, setRecordedStdout] = React.useState<StdoutExpectation | null>(null);
  const recordedStdoutRef = React.useRef<StdoutExpectation | null>(null);
  const [capturedStdout, setCapturedStdout] = React.useState<StdoutExpectation | null>(null);
  const clearStdoutExpectation = () => {
    if (!sessionCurrent()) return;
    recordedStdoutRef.current = null;
    setRecordedStdout(null);
  };
  const recordStdoutExpectation = (expectedCode: string, stdout: string): boolean => {
    if (!sessionCurrent() || progressAction.current || latestEditorCode.current !== expectedCode ||
        stdout.length > MAX_EXPECTED_STDOUT) return false;
    const expectation = { code: expectedCode, stdout };
    recordedStdoutRef.current = expectation;
    setRecordedStdout(expectation);
    return true;
  };

  // Hints state
  const [hintBusy, setHintBusy] = React.useState<"reveal" | "check" | null>(null);

  // Completion modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isCelebrationOpen, setIsCelebrationOpen] = React.useState(false);
  const [completionAck, setCompletionAck] = React.useState<{ xpAwarded: number | null; submittedRating: number } | null>(null);
  const [rating, setRating] = React.useState<number>(4);
  const [isSubmittingRating, setIsSubmittingRating] = React.useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = React.useState(false);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = React.useState(false);
  const [failedAttempts, setFailedAttempts] = React.useState(0);
  const [showSolution, setShowSolution] = React.useState(false);
  const [pendingReference, setPendingReference] = React.useState<CandidateRestore | null>(null);
  const [referenceRestore, setReferenceRestore] = React.useState<CandidateRestore | null>(null);
  const [referenceChanged, setReferenceChanged] = React.useState(false);
  const editorHost = React.useRef<HTMLDivElement>(null);
  const terminalHost = React.useRef<HTMLDivElement>(null);
  const ratingHost = React.useRef<HTMLDivElement>(null);
  const celebrationHost = React.useRef<HTMLDivElement>(null);
  const modalTrigger = React.useRef<HTMLElement | null>(null);
  const retryFocus = React.useRef(false);
  React.useEffect(() => {
    const host = editorHost.current;
    if (!host) return;
    const label = () => {
      const editor = host.querySelector<HTMLElement>(".cm-content");
      if (!editor) return;
      const name = locale === "en" ? "Python code editor" : "Редактор Python-коду";
      if (editor.getAttribute("aria-label") !== name) editor.setAttribute("aria-label", name);
      if (editor.getAttribute("aria-describedby") !== "task-editor-keyboard-help") {
        editor.setAttribute("aria-describedby", "task-editor-keyboard-help");
      }
    };
    // CodeMirror can refresh its content DOM attributes after mounting or
    // editing. Keep the task-local keyboard help connected to that textbox.
    const observer = new MutationObserver(label);
    observer.observe(host, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["aria-label", "aria-describedby"],
    });
    label();
    return () => observer.disconnect();
  }, [task?.id, locale, isLoading]);
  React.useEffect(() => {
    if (isLoading || !retryFocus.current) return;
    retryFocus.current = false;
    if (document.activeElement === document.body) document.getElementById("task-page-title")?.focus();
  }, [isLoading]);
  React.useEffect(() => {
    const host = isCelebrationOpen ? celebrationHost.current : isModalOpen ? ratingHost.current : null;
    if (!host) { modalTrigger.current?.focus(); modalTrigger.current = null; return; }
    const dialog = host.closest<HTMLElement>('[role="dialog"]');
    if (!dialog) return;
    dialog.setAttribute("aria-label", isCelebrationOpen ? (locale === "en" ? "Task completion confirmed" : "Завершення завдання підтверджено") : (locale === "en" ? "Task completion and self-rating" : "Завершення завдання та самооцінка"));
    dialog.querySelector<HTMLButtonElement>('button[aria-label="Закрити"], button[aria-label="Close dialog"]')?.setAttribute("aria-label", locale === "en" ? "Close dialog" : "Закрити");
    if (!dialog.contains(document.activeElement)) host.focus();
    function keepTab(event: KeyboardEvent) {
      if (event.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter(el => el.getClientRects().length > 0);
      const first = items[0], last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === host)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    dialog.addEventListener("keydown", keepTab);
    return () => dialog.removeEventListener("keydown", keepTab);
  }, [isModalOpen, isCelebrationOpen, locale]);

  React.useEffect(() => {
    try {
      const saved = readDraft("failed");
      if (saved) setFailedAttempts(Number(saved) || 0);
    } catch {
      // ignore localStorage errors
    }
  }, [readDraft]);

  const fetchTask = React.useCallback((preserveDraft = false) => {
    if (!sessionCurrent() || isTaskOffline()) {
      setLoadFailed(true);
      setIsLoading(false);
      return;
    }
    setLoadFailed(false);
    if (!preserveDraft) setIsLoading(true);
    const readHintRevision = hintRevision.current;
    const hintReadIdle = !hintOperation.current;
    const readProgressRevision = reviewSourceRevision.current;
    const progressReadIdle = !progressAction.current;
    api.getTask(id)
      .then((data) => {
        if (!sessionCurrent()) return;
        if (data?.id !== id) throw new Error("Unexpected task identity");
        setTask(data);
        // Only a fresh canonical read outside a save may supersede its status
        // receipt. An older read must not erase acknowledged task progress.
        if (progressReadIdle && !progressAction.current && readProgressRevision === reviewSourceRevision.current &&
            ["not_started", "in_progress", "completed"].includes(data.status)) {
          setAcknowledgedStatus(null);
        }
        if (!preserveDraft) {
          const officialStarter = data.starter_code || "# Напишіть ваше рішення тут\n";
          const isTaskCompleted = data.status === "completed";

          const savedCode = readDraft("code");
          const savedStarter = readDraft("starter");
          const resolved = resolveTaskDraft({
            starter: officialStarter, completed: isTaskCompleted,
            submitted: data.submitted_code, solution: data.solution_code,
            savedCode, savedStarter,
          });
          // Establish the current starter once. Do not rewrite this identical
          // string on every editor keystroke; keep current code saved immediately.
          if (savedCode !== resolved.code) writeDraft("code", resolved.code);
          else setDraftWriteReceipt({ code: resolved.code, stored: storedCodeMatches(resolved.code) });
          if (savedStarter !== officialStarter) writeDraft("starter", officialStarter);
          setCode(resolved.code);
          setRetainedLocal(resolved.retainedLocal);
        }
        // A read begun before a hint action must never overwrite its newer result.
        if (hintReadIdle && !hintOperation.current && hintRevision.current === readHintRevision) {
          const snapshot = readHintSnapshot(id, data);
          if (snapshot) acceptHintSnapshot(snapshot);
          else markHintReadIssue("unconfirmed");
        }
        if (!preserveDraft && data.self_rating) setRating(data.self_rating);
      })
      .catch(() => setLoadFailed(true))
      .finally(() => setIsLoading(false));
  }, [id, readDraft, writeDraft, sessionCurrent, storedCodeMatches, acceptHintSnapshot, markHintReadIssue]);

  React.useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  const runDisabled = isRunning || isSubmittingRating || offline;
  const handleRunCode = async () => {
    if (runDisabled || !sessionCurrent() || isTaskOffline() || progressAction.current) return;
    progressAction.current = true;
    const submittedCode = code;
    const submittedStdin = "";
    // Snapshot a prediction once, before the existing explicit runner request.
    // It remains in this workspace only and never enters a request payload.
    setCapturedStdout(captureStdoutExpectation(recordedStdoutRef.current, submittedCode, latestEditorCode.current));
    clearStdoutExpectation();
    setUnconfirmedRunSave(null);
    setActionFailure(null);
    setIsRunning(true);
    setOutput(null);
    try {
      const res = await api.runCode(submittedCode, { receipt: true, stdin: submittedStdin });
      if (!sessionCurrent()) return;
      if (isRunnerInputReceipt(res)) {
        const identity = await verifyRunnerInput(res, submittedCode, submittedStdin);
        if (!sessionCurrent()) return;
        if (identity === "mismatch") {
          setOutput({
            status: "runner_unavailable", stdout: "", exit_code: null, executedCode: submittedCode,
            stderr: tr("Квитанція runner не відповідає надісланому коду та вводу. Результат не підтверджено; повторіть запуск вручну.", "The runner receipt does not match the submitted code and input. Result not confirmed; retry manually."),
          });
          return;
        }
        if (!res.runner_response_received && res.status !== "runner_unavailable") {
          setOutput({
            status: "runner_unavailable", stdout: "", exit_code: null, executedCode: submittedCode,
            stderr: tr("Прийняту квитанцію runner не отримано. Результат не підтверджено; повторіть запуск вручну.", "No accepted runner receipt was returned. Result not confirmed; retry manually."),
          });
          return;
        }
      }
      setOutput({ ...res, executedCode: submittedCode });
      const isCodeFailure = res.status !== "runner_unavailable" && (
        res.status === "error" || res.status === "timeout" ||
        (typeof res.exit_code === "number" && res.exit_code !== 0));
      if (isCodeFailure) {
        setFailedAttempts((prev) => {
          const next = prev + 1;
          try {
            writeDraft("failed", String(next));
          } catch {}
          return next;
        });
      }

      // A runner outage must not create an attempt or advance task progress.
      if (task && (res.status === "success" || isCodeFailure)) {
        if (!sessionCurrent()) return;
        if (isTaskOffline()) setUnconfirmedRunSave({ submittedCode, reason: "offline_before_save" });
        else {
          setIsSavingRun(true);
          invalidateSavedReview();
          try {
            const saved = await api.updateTask(task.id, "in_progress", undefined, submittedCode);
            if (sessionCurrent()) {
              const ack = readTaskProgressAck(task.id, saved);
              if (ack) setAcknowledgedStatus(ack.status);
              else setUnconfirmedRunSave({ submittedCode, reason: "unconfirmed_response" });
            }
          } catch {
            if (sessionCurrent()) setUnconfirmedRunSave({ submittedCode, reason: "unconfirmed_response" });
          }
        }
      }
    } catch {
      if (!sessionCurrent()) return;
      setOutput({
        stdout: "",
        stderr: tr("Не вдалося отримати результат середовища виконання. Це технічний збій, а не помилка вашого рішення.", "Could not obtain a runner result. This is a technical failure, not a failure of your solution."),
        status: "runner_unavailable",
        executedCode: submittedCode,
      });
    } finally {
      progressAction.current = false;
      setIsSavingRun(false);
      setIsRunning(false);
    }
  };

  // CodeMirror already uses Mod+Enter to insert a blank line. Reserve the
  // shifted chord only within the actual editor, without a document listener.
  const handleEditorRunShortcut = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing ||
        event.key !== "Enter" || !event.shiftKey || event.altKey ||
        event.ctrlKey === event.metaKey) return;
    const content = event.target instanceof HTMLElement
      ? event.target.closest<HTMLElement>(".cm-content") : null;
    if (!content || !editorHost.current?.contains(content) ||
        document.activeElement !== content || content.closest("[inert]") ||
        isModalOpen || isCelebrationOpen || isResetConfirmOpen || isAiDrawerOpen || pendingReference !== null) return;
    // A busy or unavailable runner must not turn the reserved chord into an
    // editor mutation, nor can holding the chord trigger another run.
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat || runDisabled || progressAction.current ||
        !sessionCurrent() || isTaskOffline()) return;
    void handleRunCode();
  };

  const handleGetHint = async () => {
    const before = hintSnapshotRef.current;
    if (!task || !sessionCurrent() || isTaskOffline() || hintOperation.current || hintReadIssueRef.current ||
        !before || before.used >= before.total) return;
    hintOperation.current = true;
    hintRevision.current += 1;
    setHintBusy("reveal");
    try {
      const result = await api.getTaskHint(task.id);
      if (!sessionCurrent()) return;
      const next = nextHintSnapshot(before, result);
      if (next) acceptHintSnapshot(next);
      else markHintReadIssue("unconfirmed");
    } catch {
      // A lost response may still have revealed a hint on the server.
      if (sessionCurrent()) markHintReadIssue("unconfirmed");
    } finally {
      hintOperation.current = false;
      setHintBusy(null);
    }
  };

  const handleCheckHints = async () => {
    if (!task || !sessionCurrent() || isTaskOffline() || hintOperation.current) return;
    hintOperation.current = true;
    hintRevision.current += 1;
    setHintBusy("check");
    try {
      // Read only the revealed hints from the exact task. Do not reload or
      // replace the editor, replay a reveal, or infer a missing hint.
      const result = await api.getTask(id);
      if (!sessionCurrent()) return;
      const snapshot = readHintSnapshot(id, result);
      if (snapshot) acceptHintSnapshot(snapshot);
      else markHintReadIssue("check_failed");
    } catch {
      if (sessionCurrent()) markHintReadIssue("check_failed");
    } finally {
      hintOperation.current = false;
      setHintBusy(null);
    }
  };

  const handleCodeChange = (newCode: string) => {
    if (!sessionCurrent()) return;
    // The temporary reference backup only applies to the exact inserted revision.
    // Editor updates from typing, candidate apply, or undo invalidate it on change.
    setReferenceRestore(previous => previous?.after === newCode ? previous : null);
    latestEditorCode.current = newCode;
    setCode(newCode);
    try {
      writeDraft("code", newCode);
    } catch {
      // ignore localStorage errors
    }
  };

  const applyReviewedCandidate = (expected: string, next: string): boolean => {
    if (!sessionCurrent() || progressAction.current || latestEditorCode.current !== expected) return false;
    handleCodeChange(next);
    return true;
  };

  const prepareReferenceInsert = () => {
    if (!sessionCurrent() || progressAction.current || isRunning || isSubmittingRating ||
        !task?.solution_code || !isSolutionUnlocked || !showSolution || latestEditorCode.current !== code ||
        task.solution_code === code) return;
    setReferenceChanged(false);
    setPendingReference({ before: code, after: task.solution_code });
  };

  const confirmReferenceInsert = () => {
    const pending = pendingReference;
    setPendingReference(null);
    if (!pending || !sessionCurrent()) return;
    if (progressAction.current || isRunning || isSubmittingRating || !isSolutionUnlocked || !showSolution ||
        task?.solution_code !== pending.after || latestEditorCode.current !== pending.before) {
      setReferenceChanged(true);
      return;
    }
    handleCodeChange(pending.after);
    setReferenceRestore(pending);
    setReferenceChanged(false);
  };

  const restoreBeforeReference = () => {
    if (!sessionCurrent() || progressAction.current || isRunning || isSubmittingRating ||
        !canRestoreCandidate(referenceRestore, latestEditorCode.current)) return;
    handleCodeChange(referenceRestore.before);
    setReferenceRestore(null);
    // Keep focus in the editor after the one-step restore control disappears.
    editorHost.current?.querySelector<HTMLElement>(".cm-content")?.focus();
  };

  const handleResetCode = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetCode = () => {
    if (!task) return;
    const starter = task.starter_code || "# Напишіть ваше рішення тут\n";
    latestEditorCode.current = starter;
    setCode(starter);
    setReferenceRestore(null);
    setPendingReference(null);
    setReferenceChanged(false);
    setRetainedLocal(false);
    try {
      writeDraft("code", starter);
      writeDraft("starter", starter);
    } catch {
      // ignore localStorage errors
    }
    clearStdoutExpectation();
    setCapturedStdout(null);
    setUnconfirmedRunSave(null);
    setOutput(null);
    setIsResetConfirmOpen(false);
  };

  const handleToggleCriteria = (idx: number) => {
    setCheckedCriteria((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleCompleteTask = async () => {
    if (!task || !sessionCurrent() || isTaskOffline() || progressAction.current) return;
    progressAction.current = true;
    setActionFailure(null);
    setCompletionAck(null);
    setIsSubmittingRating(true);
    const submittedRating = rating;
    invalidateSavedReview();
    try {
      const saved = await api.updateTask(task.id, "completed", submittedRating, code);
      if (!sessionCurrent()) return;
      const ack = readTaskProgressAck(task.id, saved);
      if (!ack || ack.status !== "completed") { setActionFailure("completion"); return; }
      setAcknowledgedStatus(ack.status);
      setCompletionAck({ xpAwarded: ack.xpAwarded, submittedRating });
      setUnconfirmedRunSave(null);
      setRetainedLocal(false);
      setIsModalOpen(false);
      setIsCelebrationOpen(true);
      fetchTask(true);
    } catch {
      setActionFailure("completion");
    } finally {
      progressAction.current = false;
      setIsSubmittingRating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-8 w-48 bg-stone-200 rounded"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-96 bg-stone-200 rounded-2xl"></div>
          <div className="h-96 bg-stone-200 rounded-2xl"></div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="p-12 text-center">
        <p id="task-page-title" tabIndex={-1} role="alert" className="text-stone-600 mb-4 focus-visible:ring-2 focus-visible:ring-indigo-500">{offline ? tr("Браузер повідомляє про відсутність з’єднання. Завдання не завантажено.", "Your browser reports no connection. Task not loaded.") : tr("Не вдалося завантажити завдання. Повторіть запит.", "Could not load task. Retry the request.")}</p>
        <Button className="mb-3 mr-2" disabled={offline} onClick={() => { retryFocus.current = true; fetchTask(); }}>{tr("Повторити", "Retry")}</Button>
        <Link href="/roadmap" className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{tr("До карти знань", "View roadmap")}</Link>
      </div>
    );
  }

  const isCompleted = taskStatus === "completed";
  const isSolutionUnlocked = isCompleted || failedAttempts >= 3 || (totalHints > 0 && hintsUsed >= totalHints);

  return (
    <div className="w-full min-w-0 space-y-6">
      {draftOwner && <p className="text-xs text-stone-500">{tr("Локальні чернетки прив’язані до підтвердженого облікового запису; старі спільні чернетки не відкриваються автоматично.", "Local drafts are tied to the confirmed account; old shared drafts are not opened automatically.")}</p>}
      {!draftOwner && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{tr("Не підтверджено власника локальної чернетки. Редагування доступне лише у відкритій вкладці; скопіюйте код перед виходом. Старі спільні чернетки не відкриваються.", "Local draft ownership was not confirmed. Editing is available only in this open tab; copy your code before leaving. Old shared drafts are not opened.")}</p>}
      {offline && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Браузер повідомляє про відсутність з’єднання. Редактор та локальні чернетки доступні у відкритій вкладці. Запуск коду, підказки, збереження результатів та AI-запити призупинено. Після відновлення зв’язку повторіть дію вручну; автоматичного надсилання немає. Стан уже відправлених запитів може бути невідомим.", "Your browser reports no connection. The editor and local drafts remain available in this open tab. Code runs, hints, result saves and AI requests are paused. Retry manually when connected; nothing is resubmitted automatically. Previously sent requests may have an unknown outcome.")}
      </p>}
      {loadFailed && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Не вдалося оновити стан завдання. Відображені дані можуть бути застарілими; текст редактора не замінено.", "Could not refresh task status. Visible data may be stale; editor text was not replaced.")}
        <Button type="button" variant="secondary" size="sm" className="ml-2" disabled={offline} onClick={() => fetchTask(true)}>{tr("Оновити стан", "Refresh status")}</Button>
      </p>}
      {actionFailure && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {tr("Завершення завдання не підтверджено сервером. Ваша робота та оцінка залишилися у відкритій вкладці.", "Task completion was not confirmed by the server. Your work and rating remain in this open tab.")}
      </p>}
      {unconfirmedRunSave && <TaskRunSaveRecovery run={unconfirmedRunSave} taskId={task.id} code={code}
        locale={locale} offline={offline} busy={isRunning || isSubmittingRating} sessionCurrent={sessionCurrent} />}
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/modules/${task.node_id}`} onNavigate={guardTaskNavigation}
            className="inline-flex min-h-11 max-w-full items-center text-xs sm:text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> {tr("Модуль", "Module")}
          </Link>
          {task.target_lesson_id && (
            <>
              <span className="text-stone-300">/</span>
              <Link
                href={`/lessons/${task.target_lesson_id}`} onNavigate={guardTaskNavigation}
                className="inline-flex items-center text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 hover:text-indigo-900 border border-indigo-200/70 px-2.5 py-1 rounded-lg transition-colors min-h-11 min-w-0 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500"
                title={task.target_lesson_title || tr("Перейти до уроку", "Open lesson")}
              >
                <BookOpen className="w-3.5 h-3.5 mr-1.5 text-indigo-600 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{task.target_lesson_title || tr("Урок", "Lesson")}</span>
              </Link>
            </>
          )}
          <span className="text-stone-300">/</span>
          <Badge variant={isCompleted ? "success" : taskStatus === "in_progress" ? "warning" : "neutral"}>
            {isCompleted ? tr("Виконано", "Completed") : taskStatus === "in_progress" ? tr("В процесі", "In progress") : tr("Не розпочато", "Not started")}
          </Badge>
          <WorkspaceKindBadge kind={task.task_kind} english={locale === "en"} />
          <span className="flex items-center text-xs text-stone-500">
            <Clock className="w-3.5 h-3.5 mr-1" /> {tr(`~${task.estimated_minutes} хв`, `~${task.estimated_minutes} min`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {task.prev_task && (
            <Link href={`/tasks/${task.prev_task.id}`} onNavigate={guardTaskNavigation} aria-label={tr(`Попередня: ${task.prev_task.title}`, `Previous: ${task.prev_task.title}`)} className="inline-flex min-h-11 max-w-full items-center rounded-md px-3 py-2 text-xs text-stone-600 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                <span className="">{tr("Попередня", "Previous")}</span>
              </Link>
          )}
          {task.next_task && (
            <Link href={`/tasks/${task.next_task.id}`} onNavigate={guardTaskNavigation} aria-label={tr(`Наступна: ${task.next_task.title}`, `Next: ${task.next_task.title}`)} className="inline-flex min-h-11 max-w-full items-center rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 focus-visible:ring-2 focus-visible:ring-indigo-500">
                <span className="">{tr("Наступна", "Next")}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={offline}
            onClick={() => { if (sessionCurrent() && !isTaskOffline()) setIsAiDrawerOpen(true); }}
            className="text-indigo-600 hover:bg-indigo-50 border border-indigo-200/80 shadow-2xs min-h-11"
          >
            <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
            {tr("Спитати ШІ", "Ask AI")}
          </Button>
          <Button
            disabled={offline || isRunning || isSubmittingRating}
            onClick={() => { if (sessionCurrent() && !isTaskOffline() && !progressAction.current) { modalTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setIsModalOpen(true); } }}
            variant={isCompleted ? "secondary" : "primary"}
            className={isCompleted ? "border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 min-h-11" : "bg-emerald-600 hover:bg-emerald-500 text-white min-h-11"}
          >
            <CheckCircle className="w-4 h-4 mr-1.5" />
            {isCompleted ? tr("Оновити оцінку", "Update self-rating") : tr("Завершити завдання", "Mark task complete")}
          </Button>
        </div>
      </div>

      {/* Completed celebration banner on page */}
      {isCompleted && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50/70 border border-emerald-300/80 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <span>{tr("Завдання позначено виконаним!", "Task marked complete!")}</span>

              </div>
              <p className="text-xs text-emerald-800/90 mt-0.5">
                {tr("Перейдіть до наступної задачі або повторіть урок. Завершення не є незалежним підтвердженням знань.", "Continue to the next task or review the relevant lesson. Completion is not independent proof of mastery.")}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {task.target_lesson_id && (
              <Link href={`/lessons/${task.target_lesson_id}`} onNavigate={guardTaskNavigation} className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-white border-emerald-300 text-emerald-900 hover:bg-emerald-100/60 text-xs font-semibold min-h-11">
                  <BookOpen className="w-3.5 h-3.5 mr-1.5 text-emerald-700" />
                  {tr("До уроку", "Open lesson")}
                </Link>
            )}
            {task.next_task ? (
              <Link href={`/tasks/${task.next_task.id}`} onNavigate={guardTaskNavigation} className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs min-h-11 shadow-xs">
                  <span>{tr("Наступна задача", "Next task")}</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
            ) : (
              <Link href={`/modules/${task.node_id}`} onNavigate={guardTaskNavigation} className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs min-h-11 shadow-xs">
                  <span>{tr("До списку завдань", "View tasks")}</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
            )}
          </div>
        </div>
      )}

      {/* Main Grid: Left Spec, Right Editor */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Brief, Criteria & Hints */}
        <div className="min-w-0 lg:col-span-5 space-y-6">
          <Card className="min-w-0 p-3 sm:p-6 space-y-5">
            <p role="status" className="mb-3 text-xs font-medium text-stone-600">
              {statement.actualLocale === "en"
                ? tr("Назва й умова — перевірений англійський переклад; критерії, підказки й код залишаються оригінальними.", "Title and statement: reviewed English. Criteria, hints and code remain canonical.")
                : locale === "en"
                  ? statement.status === "loading"
                    ? "Checking for reviewed English; displaying the Ukrainian source."
                    : "Title and statement: Ukrainian source. Reviewed English has not been confirmed."
                  : "Назва й умова — український оригінал."}
            </p>
            {locale === "en" && statement.actualLocale !== "en" && statement.status !== "loading" && (
              <Button type="button" variant="secondary" size="sm" className="mb-3" disabled={offline} onClick={statement.retryStatement}>
                {tr("Перевірити переклад", "Check translation")}
              </Button>
            )}
            <TaskBrief title={statement.title} brief={statement.brief} actualLocale={statement.actualLocale} />
            <TaskAIBrief authored={{ task_id: task.id, title: task.title, brief: task.brief, task_kind: task.task_kind, acceptance_criteria: task.acceptance_criteria, starter_code: task.starter_code }} offline={offline} sessionCurrent={sessionCurrent} />

            {/* Prerequisites & Required Competencies */}
            {task.prerequisites && task.prerequisites.length > 0 && (
              <div className="pt-2">
                <TaskPrerequisitesCard prerequisites={task.prerequisites} offline={offline} sessionCurrent={sessionCurrent} onNavigate={guardTaskNavigation} />
              </div>
            )}

            {/* Acceptance Criteria (DoD) for standard coding tasks */}
            {task.task_kind !== "thinking" && task.acceptance_criteria && task.acceptance_criteria.length > 0 && (
              <div className="pt-4 border-t border-stone-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  {tr("Критерії прийомки (DoD)", "Acceptance criteria (DoD)")}
                </h3>
                <div className="space-y-2">
                  {task.acceptance_criteria.map((criterion, idx) => {
                    const isChecked = !!checkedCriteria[idx];
                    return (
                      <label
                        key={idx}
                        className={`flex min-h-11 min-w-0 items-start gap-2.5 p-2.5 rounded-lg cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 transition-all border text-xs sm:text-sm ${
                          isChecked
                            ? "bg-emerald-50/60 border-emerald-200 text-emerald-950"
                            : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100/70"
                        }`}
                      >
                        <input type="checkbox" checked={isChecked} onChange={() => handleToggleCriteria(idx)} className="mt-0.5 size-5 shrink-0 accent-emerald-600" />
                        <span lang="uk" className={`min-w-0 [overflow-wrap:anywhere] ${isChecked ? "line-through text-stone-500" : ""}`}>{criterion}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Progressive Hints Section */}
            <div className="pt-4 border-t border-stone-100">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  {hintSnapshot ? tr(`Підказки (${hintsUsed}/${totalHints})`, `Hints (${hintsUsed}/${totalHints})`) : tr("Підказки (не підтверджено)", "Hints (unconfirmed)")}
                </h3>
                {!hintReadIssue && hintsUsed < totalHints && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleGetHint}
                    disabled={hintBusy !== null || offline}
                    className="text-xs text-amber-700 hover:bg-amber-50 h-auto min-h-11 max-w-full whitespace-normal py-2 px-2"
                  >
                    {hintBusy === "reveal" ? tr("Завантаження...", "Loading...") : tr(`Відкрити підказку #${hintsUsed + 1}`, `Reveal hint #${hintsUsed + 1}`)}
                  </Button>
                )}
              </div>

              {hintReadIssue && <div className="mb-3 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <p role="status">{hintReadIssue === "check_failed"
                  ? tr("Не вдалося підтвердити відкриті підказки. Повторіть перевірку, а не відкриття нової підказки.", "Could not confirm revealed hints. Retry the check, not a new reveal.")
                  : tr("Стан підказок не підтверджено: сервер міг уже відкрити підказку. Перевірте відкриті підказки, перш ніж запитувати наступну.", "Hint state is unconfirmed: the server may already have revealed a hint. Check revealed hints before requesting another.")}</p>
                <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 whitespace-normal py-2" disabled={offline || hintBusy !== null} onClick={handleCheckHints}>
                  {hintBusy === "check" ? tr("Перевіряємо підказки…", "Checking revealed hints…") : tr("Перевірити відкриті підказки", "Check revealed hints")}
                </Button>
                {hintSnapshot && <p>{tr("Нижче показано останні підтверджені підказки.", "Last confirmed hints are shown below.")}</p>}
              </div>}
              {hintReadIssue && !hints.length
                ? <p className="text-xs text-stone-500">{tr("Ще немає підтверджених відкритих підказок.", "No revealed hints have been confirmed yet.")}</p>
                : hintSnapshot && totalHints === 0 && !hintReadIssue
                  ? <p className="text-xs text-stone-500">{tr("Для цього завдання немає підказок.", "No hints are available for this task.")}</p>
                  : <TaskHintsList hints={hints} />}
            </div>

            {/* Gated Canonical Solution Section */}
            {task.solution_code && (
              <div className="pt-4 border-t border-stone-100">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                    {isSolutionUnlocked ? (
                      <Unlock className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Lock className="w-4 h-4 text-stone-400" />
                    )}
                    {tr("Еталонний розв'язок", "Reference solution")}
                  </h3>
                  {isSolutionUnlocked ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={showSolution} onClick={() => setShowSolution((prev) => !prev)}
                      className="text-xs text-indigo-700 hover:bg-indigo-50 h-auto min-h-11 max-w-full whitespace-normal py-2 px-2"
                    >
                      {showSolution ? tr("Сховати", "Hide") : tr("Переглянути", "View")}
                    </Button>
                  ) : (
                    <span className="text-[11px] text-stone-400 font-mono">
                      {tr(`Спроби: ${failedAttempts}/3`, `Attempts: ${failedAttempts}/3`)}
                    </span>
                  )}
                </div>

                {!isSolutionUnlocked && (
                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-500 leading-relaxed">
                    <p className="flex items-center gap-1.5 text-stone-600 font-medium mb-1">
                      <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      {tr("Розв'язок заблоковано", "Solution locked")}
                    </p>
                    {tr("Спробуйте розв'язати задачу самостійно. Еталонний код стане доступним після", "Try the task independently. The reference solution unlocks after")}{" "}
                    <strong>{tr("3 невдалих запусків коду", "3 failed runs")}</strong> ({failedAttempts}/3) {tr("або після вичерпання всіх підказок.", "or after all hints have been revealed.")}
                  </div>
                )}

                {isSolutionUnlocked && showSolution && (
                  <div className="space-y-3 mt-3 animate-in fade-in duration-200">
                    <div className="p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-200 text-xs text-indigo-950 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          {tr("Зразок інженерного рішення", "Reference engineering solution")}
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isRunning || isSubmittingRating || code === task.solution_code}
                          onClick={prepareReferenceInsert}
                          className="h-auto min-h-11 max-w-full whitespace-normal py-2 px-2 text-[11px] bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50 shadow-2xs"
                        >
                          <Copy className="w-3 h-3 mr-1" />
                          {code === task.solution_code ? tr("Еталонний код у редакторі", "Reference is in editor") : tr("Вставити в редактор", "Insert into editor")}
                        </Button>
                      </div>
                      {referenceChanged && <p role="status" className="text-amber-900">{tr("Код, еталон або стан запуску змінився. Перегляньте та підтвердьте заміну ще раз.", "The code, reference or run state changed. Review and confirm replacement again.")}</p>}

                      <div tabIndex={0} role="region" aria-label={tr("Еталонний код", "Reference code")} className="relative min-w-0 max-w-full overflow-auto focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg bg-[#1e1e1e] border border-stone-800 text-stone-200 font-mono text-[11px] p-3 leading-relaxed max-h-60 overflow-y-auto">
                        <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{task.solution_code}</pre>
                      </div>

                      {task.solution_explanation && (
                        <div className="pt-2 border-t border-indigo-200/60 text-xs text-stone-700">
                          <span className="font-semibold text-indigo-950 block mb-1">
                            {tr("Чому це працює саме так:", "Why this works:")}
                          </span>
                          <div lang="uk"><MarkdownView content={task.solution_explanation} /></div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Code Editor & Console */}
        <div className="min-w-0 lg:col-span-7 space-y-4">
          {/* Quick Theory & Syntax Guidelines Panel (Above Editor) */}
          {task.prerequisites && task.prerequisites.length > 0 && (
            <div className="bg-gradient-to-r from-indigo-50/90 via-white to-sky-50/80 border border-indigo-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                    {tr("💡 Що потрібно знати для вирішення цієї задачі:", "💡 What you need to know:")}
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-100/70 px-2.5 py-0.5 rounded-full border border-indigo-200/70">
                  {tr("Шпаргалка до коду", "Code reference")}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {task.prerequisites.map((p, idx) => (
                  <div
                    key={idx}
                    className="bg-white/95 p-3 rounded-xl border border-indigo-100/80 shadow-2xs flex flex-col sm:flex-row sm:items-start gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-indigo-950 shrink-0 sm:min-w-[150px] sm:max-w-[220px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                      <span className="break-words">{p.topic}:</span>
                    </div>
                    <div className="min-w-0 [overflow-wrap:anywhere] text-stone-700 leading-relaxed font-normal">
                      {p.what_to_know || tr("Базові конструкції та правила, описані в теоретичному уроці.", "Basic concepts and rules from the lesson.")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Card className="min-w-0 bg-[#1e1e1e] border-stone-800 overflow-hidden shadow-lg">
            {/* Editor Toolbar */}
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[#252526] border-b border-stone-800 text-xs">
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-stone-300">
                {task.task_kind === "cognitive" || task.task_kind === "abstract_thinking" ? (
                  <>
                    <Brain className="w-4 h-4 text-purple-400" />
                    <span className="font-mono font-medium text-purple-200">cognitive_canvas.py</span>
                    <span className="text-[10px] font-semibold text-purple-300 bg-purple-950/80 border border-purple-800/60 px-2 py-0.5 rounded">
                      {tr("Когнітивна лабораторія", "Reasoning lab")}
                    </span>
                  </>
                ) : (
                  <>
                    <Code2 className="w-4 h-4 text-emerald-400" />
                    <span className="font-mono font-medium">solution.py</span>
                    <span className="text-stone-500">Python 3.14</span>
                  </>
                )}
              </div>
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={offline}
                  onClick={() => { if (sessionCurrent() && !isTaskOffline()) setIsAiDrawerOpen(true); }}
                  className="text-amber-400 hover:text-amber-300 hover:bg-amber-950/40 border border-amber-500/30 h-auto min-h-11 max-w-full whitespace-normal py-2 px-2.5 text-xs font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-400" /> {tr("Спитати ШІ", "Ask AI")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetCode}
                  className="text-stone-400 hover:text-stone-200 hover:bg-stone-800 h-auto min-h-11 max-w-full whitespace-normal py-2 px-2.5 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" /> {tr("Скинути", "Reset")}
                </Button>
                <Button
                  size="sm"
                  onClick={handleRunCode}
                  disabled={runDisabled}
                  aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium h-auto min-h-11 max-w-full whitespace-normal py-2 px-3 text-xs"
                >
                  <Play className="w-3.5 h-3.5 mr-1 fill-current" />
                  {isSavingRun ? tr("Збереження...", "Saving...") : isRunning ? tr("Виконання...", "Running...") : tr("Запустити код", "Run code")}
                </Button>
              </div>
            </div>

            {retainedLocal && <p role="status" className="border-b border-amber-700/40 bg-amber-950/40 px-3 py-2 text-sm text-amber-100">{tr("Локальну чернетку збережено: шаблон або рішення на сервері відрізняється. Перевірте свої зміни перед надсиланням; скидання поверне поточний стартовий шаблон.", "Your local draft was kept because the starter or server solution differs. Review your changes before submitting; Reset restores the current starter template.")}</p>}
            {/* CodeMirror Workspace */}
            <p id="task-editor-keyboard-help" className="px-3 pt-2 text-xs text-stone-300">
              {tr("Tab додає відступ. Щоб вийти з редактора клавіатурою, натисніть Escape, потім Tab.", "Tab indents. To leave the editor by keyboard, press Escape, then Tab.")}{" "}
              {tr("Запустити код із редактора:", "Run code from the editor:")}{" "}
              <kbd className="font-semibold text-emerald-200">Ctrl+Shift+Enter</kbd>{" / "}
              <kbd className="font-semibold text-emerald-200">Cmd+Shift+Enter</kbd>{" (Mac)."}
            </p>
            <div ref={editorHost} onKeyDownCapture={handleEditorRunShortcut} className="min-w-0 p-1">
              <CodeEditor
                value={code}
                onChange={handleCodeChange}
                className="h-[min(55vh,420px)] min-h-[240px] max-w-full border-none rounded-none sm:h-[420px] [&_.cm-editor]:h-full [&_.cm-scroller]:overflow-auto [&_.cm-focused]:ring-2 [&_.cm-focused]:ring-inset [&_.cm-focused]:ring-indigo-500"
              />
            </div>

            <TaskDraftSaveStatus
              code={code}
              saved={draftStored}
              ownerConfirmed={draftOwner !== null}
              sessionCurrent={sessionCurrent}
              editorStillCurrent={() => latestEditorCode.current === code}
              onRetry={() => { if (sessionCurrent() && latestEditorCode.current === code) writeDraft("code", code); }}
            />

            {canRestoreCandidate(referenceRestore, code) && (
              <section aria-label={tr("Відновлення чернетки після еталону", "Restore draft after reference")} className="space-y-2 border-t border-amber-500/50 bg-amber-950/30 px-3 py-3 text-sm text-amber-100">
                <p role="status">{tr("Еталон вставлено локально. Ваш попередній код можна відновити лише до наступної зміни редактора або виходу з цієї сторінки.", "Reference inserted locally. You can restore your previous code until the next editor change or leaving this page.")}</p>
                <Button type="button" variant="secondary" size="sm" disabled={isRunning || isSubmittingRating}
                  className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={restoreBeforeReference}>
                  {tr("Відновити мій попередній код", "Restore my previous code")}
                </Button>
              </section>
            )}

            <TaskCodeDiff
              starter={task.starter_code || "# Напишіть ваше рішення тут\n"}
              code={code}
              sessionCurrent={sessionCurrent}
            />

            <TaskCandidateReview taskId={task.id} code={code} sessionCurrent={sessionCurrent} busy={isRunning || isSubmittingRating} onApply={applyReviewedCandidate} />

            <TaskStdoutPractice code={code} locale={locale} recorded={recordedStdout}
              captured={capturedStdout} output={output} running={isRunning}
              sessionCurrent={sessionCurrent} onRecord={recordStdoutExpectation} onClear={clearStdoutExpectation} />

            {/* Console Output Terminal */}
            <div ref={terminalHost} tabIndex={-1} className="bg-[#18181b] border-t border-stone-800 p-4 font-mono text-xs focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-300">
              <div className="flex flex-wrap items-center justify-between gap-2 text-stone-400 mb-2">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4" />
                  <span className="font-semibold uppercase tracking-wider text-[11px]">{tr("Термінал / Вивід", "Terminal / output")}</span>
                </div>
                {output && output.status !== "runner_unavailable" && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      typeof output.exit_code !== "number" ? "bg-stone-800 text-stone-300"
                        : output.exit_code === 0 ? "bg-emerald-900/60 text-emerald-400"
                          : "bg-rose-900/60 text-rose-400"
                    }`}
                  >
                    {typeof output.exit_code === "number" ? `${tr("Код виходу", "Exit code")}: ${output.exit_code}` : tr("Код виходу не отримано", "No exit code reported")}
                  </span>
                )}
              </div>

            <p role="status" aria-atomic="true" className="sr-only">{isSavingRun ? tr("Зберігаємо результат…", "Saving run result…") : isRunning ? tr("Виконуємо код…", "Running code…") : output?.status === "runner_unavailable" ? tr("Середовище не повернуло результат.", "Runner returned no result.") : output ? tr("Вивід запуску доступний.", "Run output available.") : ""}</p>
            {output?.status === "runner_unavailable" ? (
                <TaskRunnerRecovery run={output} earlierRevision={code !== output.executedCode}
                  locale={locale} offline={offline} busy={isRunning || isSubmittingRating}
                  lessonId={task.target_lesson_id} moduleId={task.node_id}
                  onRetry={() => {
                    if (!sessionCurrent() || isTaskOffline() || runDisabled || progressAction.current || latestEditorCode.current !== code) return;
                    terminalHost.current?.focus();
                    void handleRunCode();
                  }} onNavigate={event => {
                    if (!sessionCurrent() || isTaskOffline()) event.preventDefault();
                    else guardTaskNavigation(event);
                  }} />
              ) : output ? (
                <div tabIndex={0} role="region" aria-label={tr("Вивід термінала", "Terminal output")} className="min-w-0 max-w-full space-y-1.5 max-h-48 overflow-auto focus-visible:ring-2 focus-visible:ring-indigo-300">
                  {output.stdout && (
                    <pre className="text-emerald-300 whitespace-pre-wrap [overflow-wrap:anywhere]">{output.stdout}</pre>
                  )}
                  {output.stderr && (
                    <pre className="text-rose-400 whitespace-pre-wrap [overflow-wrap:anywhere]">{output.stderr}</pre>
                  )}
                  {!output.stdout && !output.stderr && (
                    <p className="text-stone-500 italic">{tr("Код завершився без виводу в stdout/stderr.", "Code ended without output in stdout/stderr.")}</p>
                  )}
                </div>
              ) : (
                <p className="text-stone-500 italic">
                  {tr("Натисніть «Запустити код», щоб скомпілювати та перевірити роботу програми.", "Select Run code to execute the program.")}
                </p>
              )}

              {output && <div className="mt-3">
                {isRunnerInputReceipt(output) ? <div className="space-y-2">
                  <RunnerInputReceiptCard receipt={output} code={code} stdin="" locale={locale} />
                  {output.status !== "runner_unavailable" && <TaskRunReceiptExport
                    run={output}
                    currentCode={code}
                    taskId={task.id}
                    locale={locale}
                    busy={isRunning}
                    sessionCurrent={sessionCurrent}
                    editorStillCurrent={() => latestEditorCode.current === code && !progressAction.current}
                  />}
                </div>
                  : <p className="text-stone-400 text-xs" role="status">{tr("Точна ідентифікація вводу недоступна для цієї відповіді.", "Exact input identity is unavailable for this response.")}</p>}
              </div>}

              {/* Success feedback banner */}
              {output && code === output.executedCode && !isCompleted && output.exit_code === 0 && output.status === "success" && !output.stderr?.trim() && (
                <div className="mt-3 p-3 bg-emerald-900/50 border border-emerald-600/50 rounded-xl text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-3 motion-safe:animate-in motion-safe:fade-in">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      <strong className="text-emerald-100">{tr("Код запущено без помилок.", "Code ran without errors.")}</strong>{" "}
                      {tr("Звірте результат із критеріями зліва. Запуск не перевіряє їх автоматично.", "Compare the result against the criteria. Running code does not check them automatically.")}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={offline || isRunning || isSubmittingRating}
                    onClick={() => { if (sessionCurrent() && !isTaskOffline() && !progressAction.current) { modalTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setIsModalOpen(true); } }}
                    className="min-h-11 max-w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {tr("Завершити ✓", "Mark complete ✓")}
                  </button>
                </div>
              )}
              {/* Failed attempt feedback */}
              {output && !isCompleted && (output.status === "error" || output.status === "timeout") && failedAttempts > 0 && (
                <div className="mt-3 p-2.5 bg-rose-900/40 border border-rose-600/40 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                  <span className="text-rose-400 font-mono text-[11px]">×{failedAttempts}</span>
                  <span>
                    {failedAttempts < 3
                      ? tr(`Невдалий запуск (${failedAttempts}/3). Після 3 спроб відкриється еталонне рішення.`, `Failed run (${failedAttempts}/3). Reference solution unlocks after 3 attempts.`)
                      : tr("Еталонний розв'язок тепер доступний у панелі зліва ↙", "Reference solution is now available in the left panel ↙")}
                  </span>
                </div>
              )}
            </div>
          </Card>

          {output && output.status !== "runner_unavailable" && (output.status !== "success" || (output.exit_code ?? 0) !== 0) && (
            <TaskRunCoach
              run={output}
              editedSinceRun={code !== output.executedCode}
              taskTitle={task.title}
              criteria={task.acceptance_criteria ?? []}
            />
          )}

          <SubmissionReview key={`${task.id}:${reviewSourceVersion}`} taskId={task.id} offline={offline}
            sourceBusy={isRunning || isSubmittingRating} sourceChanged={reviewSourceVersion > 0}
            sessionCurrent={() => sessionCurrent() && reviewSourceRevision.current === reviewSourceVersion}
            sourceActionReady={() => !progressAction.current} />

          {/* Below Terminal: Student Subtasks Checklist & Algorithmic Hints for Thinking Tasks */}
          {task.task_kind === "thinking" && (
            <div className="space-y-4 pt-1">
              <StudentCriteriaManager
                taskId={task.id} readDraft={readDraft} writeDraft={writeDraft}
                referenceCriteria={task.acceptance_criteria}
              />
              <TaskDecompositionCard
                taskId={task.id} readDraft={readDraft} writeDraft={writeDraft}
                decompositionSteps={task.decomposition_steps}
              />
            </div>
          )}
        </div>
      </div>

      {/* Completion & SM-2 Self-Rating Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={tr("Завершення завдання та оцінка засвоєння", "Task completion and self-rating")}
        className="min-w-0 max-w-[calc(100%_-_1rem)] p-3 sm:max-w-lg sm:p-6"
      >
        <div ref={ratingHost} tabIndex={-1} className="min-w-0 [overflow-wrap:anywhere] p-2 sm:p-6 space-y-6 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{tr("Немає з’єднання. Оцінка залишиться у відкритій формі; підтвердьте вручну після відновлення.", "No connection. Your rating stays in this open form; confirm manually when connected.")}</p>}
          {actionFailure === "completion" && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{tr("Збереження не підтверджено. Перевірте зв’язок перед повторною спробою.", "Save not confirmed. Check connectivity before retrying.")}</p>}
          <p className="text-sm text-stone-600 leading-relaxed">
            {tr("Оцініть складність завдання. Самооцінка для планування повторення не підтверджує знання.", "Rate the task difficulty. This self-rating helps plan review; it does not verify knowledge.")}
          </p>

          <div className="space-y-2.5">
            {[
              { val: 1, label: tr("1 — Дуже важко", "1 — Very hard"), desc: tr("Підглядав готовий розв'язок, треба повторити завтра", "Consulted reference solution; review tomorrow") },
              { val: 2, label: tr("2 — Важко", "2 — Hard"), desc: tr("Використав кілька підказок, писав із зусиллями", "Used several hints, struggled") },
              { val: 3, label: tr("3 — Нормально", "3 — Moderate"), desc: tr("Витратив багато часу, але впорався сам", "Took time but solved independently") },
              { val: 4, label: tr("4 — Добре", "4 — Good"), desc: tr("Написав розв'язок самостійно без підказок", "Wrote a solution without hints") },
              { val: 5, label: tr("5 — Ідеально", "5 — Easy"), desc: tr("Впевнено орієнтуюсь у темі, написав легко і чисто", "Felt confident and completed easily") },
            ].map((option) => (
              <label
                key={option.val}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  rating === option.val
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-medium shadow-xs"
                    : "bg-white border-stone-200 hover:bg-stone-50 text-stone-700"
                }`}
              >
                <input
                  type="radio"
                  name="sm2_rating"
                  value={option.val}
                  checked={rating === option.val}
                  onChange={() => setRating(option.val)}
                  className="mt-1 size-5 shrink-0 accent-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-semibold block text-sm">{option.label}</span>
                  <span className="text-xs text-stone-500 font-normal">{option.desc}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-stone-100">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {tr("Скасувати", "Cancel")}
            </Button>
            <Button
              onClick={handleCompleteTask}
              disabled={isSubmittingRating || isRunning || offline}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {isSubmittingRating ? tr("Збереження...", "Saving...") : tr("Підтвердити та запланувати", "Confirm and schedule")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Rewarding Celebration Modal */}
      <Modal
        isOpen={isCelebrationOpen}
        onClose={() => setIsCelebrationOpen(false)}
        title={tr("Завершення завдання підтверджено", "Task completion confirmed")}
        className="min-w-0 max-w-[calc(100%_-_1rem)] p-3 sm:max-w-lg sm:p-6"
      >
        <div ref={celebrationHost} tabIndex={-1} className="min-w-0 [overflow-wrap:anywhere] p-2 sm:p-6 space-y-6 text-center focus-visible:ring-2 focus-visible:ring-indigo-500">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-8 h-8 fill-current" />
          </div>

          <div className="space-y-2">
            <h3 className="text-xl font-bold text-stone-900">
              {tr("Чудова робота! Завдання зараховано", "Task marked complete")}
            </h3>
            <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
              {tr("Завдання позначено виконаним:", "Task marked complete:")} <strong lang="uk">«{task.title}»</strong>. {tr("Це не підтвердження правильності всіх критеріїв.", "This does not independently verify every criterion.")}
            </p>
          </div>

          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200/80 flex flex-wrap items-center justify-around gap-2">
            <div className="text-center">
              <span className="text-[11px] text-emerald-700 font-semibold block uppercase tracking-wider">{tr("Нові XP за цей запит", "New XP from this request")}</span>
              <span className="text-2xl font-black text-emerald-800">{completionAck?.xpAwarded == null
                ? tr("Не підтверджено", "Unconfirmed") : completionAck.xpAwarded === 0 ? "0 XP" : `+${completionAck.xpAwarded} XP`}</span>
              {completionAck?.xpAwarded === 0 && <p className="text-xs text-emerald-800">{tr("Нові XP не нараховано.", "No new XP awarded.")}</p>}
            </div>
            <div className="hidden sm:block h-8 w-px bg-emerald-200" />
            <div className="text-center">
              <span className="text-[11px] text-emerald-700 font-semibold block uppercase tracking-wider">{tr("Надіслана самооцінка", "Submitted self-rating")}</span>
              <span className="text-2xl font-black text-emerald-800">{completionAck?.submittedRating ?? "—"}/5</span>
            </div>
            <div className="hidden sm:block h-8 w-px bg-emerald-200" />
            <div className="text-center">
              <span className="text-[11px] text-emerald-700 font-semibold block uppercase tracking-wider">{tr("Статус", "Status")}</span>
              <span className="text-xs font-bold text-emerald-700 mt-1 block">{tr("Виконано ✓", "Completed ✓")}</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-left">
            {task.next_task && (
              <Button
                onClick={() => {
                  if (!confirmDraftDeparture()) return;
                  setIsCelebrationOpen(false);
                  router.push(`/tasks/${task.next_task!.id}`);
                }}
                className="h-auto min-h-11 max-w-full whitespace-normal w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <span>{tr("Наступне завдання: «", "Next task: “")}<span lang="uk">{task.next_task.title}</span>{tr("»", "”")}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}

            {task.target_lesson_id && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (!confirmDraftDeparture()) return;
                  setIsCelebrationOpen(false);
                  router.push(`/lessons/${task.target_lesson_id}`);
                }}
                className="h-auto min-h-11 max-w-full whitespace-normal w-full border-stone-200 text-stone-700 hover:bg-stone-50 font-medium py-2.5 flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>{tr("Повернутися до уроку:", "Return to lesson:")} «{task.target_lesson_title || tr("Теорія уроку", "Lesson theory")}»</span>
              </Button>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsCelebrationOpen(false)}
                className="text-stone-500 hover:text-stone-800 text-xs cursor-pointer"
              >
                {tr("Залишитися в редакторі", "Stay in editor")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (!confirmDraftDeparture()) return;
                  setIsCelebrationOpen(false);
                  router.push(`/modules/${task.node_id}`);
                }}
                className="text-indigo-600 hover:text-indigo-800 text-xs font-semibold cursor-pointer"
              >
                {tr("До списку модуля →", "Back to module →")}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Reset Code Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={confirmResetCode}
        title={tr("Скинути код завдання?", "Reset task code?")}
        description={tr("Ваш поточний написаний код буде замінено на стартовий шаблон завдання.", "Your current code will be replaced with the starter template.")}
        confirmText={tr("Скинути код", "Reset code")}
        cancelText={tr("Скасувати", "Cancel")}
        variant="warning"
        iconType="reset"
      />

      <ConfirmDialog
        isOpen={pendingReference !== null}
        onClose={() => setPendingReference(null)}
        onConfirm={confirmReferenceInsert}
        title={tr("Замінити ваш код еталонним?", "Replace your code with the reference?")}
        description={tr("Еталон повністю замінить редактор і його локальну чернетку. Ви зможете відновити попередній код лише до наступної зміни редактора або виходу з цієї сторінки. Код не запуститься і не надішлеться автоматично.", "The reference will replace the entire editor and its local draft. You can restore your previous code only until the next editor change or leaving this page. Nothing will run or be submitted automatically.")}
        confirmText={tr("Замінити еталонним кодом", "Replace with reference")}
        cancelText={tr("Зберегти мій код", "Keep my code")}
        variant="warning"
        iconType="warning"
      />

      {/* Keep the drawer mounted so its unsent text survives an offline interval. */}
      <AskAiDrawer
        isOpen={isAiDrawerOpen && !offline}
        onClose={() => setIsAiDrawerOpen(false)}
        context={{
          taskTitle: task.title,
          taskPrompt:
            task.brief +
            (task.acceptance_criteria && task.acceptance_criteria.length > 0
              ? "\n\nКритерії прийомки:\n- " + task.acceptance_criteria.join("\n- ")
              : ""),
          stepTitle: task.node_id ? `Модуль: ${task.node_id}` : undefined,
          theoryContext:
            task.prerequisites && task.prerequisites.length > 0
              ? task.prerequisites.map((p) => `${p.topic}: ${p.what_to_know}`).join("\n")
              : undefined,
          currentCode: code,
          codeOutput: output
            ? output.stderr
              ? `Помилка виконання (stderr):\n${output.stderr}`
              : `Результат виконання (stdout):\n${output.stdout}`
            : undefined,
          nodeId: task.node_id,
        }}
      />
    </div>
  );
}
