import type { 
  DailyPlan, Dashboard, DiagnosticQuestion, QuizResult, RoadmapNode, TaskStatus,
  LessonDetail, TaskDetail, TaskHint, ReviewCard, ReviewStats, ReadinessData, 
  WeeklyStats, ModuleProgress, InterviewQuestion, NoteDetail, NoteQuizResponse, Lesson,
  XPProfile, XPTransaction, ReinforcementTask,
  ProfileResponse, EvaluationDetail, ReviewSessionResponse, ReviewSubmitResult,
  RetentionSnapshot, RetentionAttemptRequest, RetentionAnswer, RetentionAttemptResult,
  RetentionFeedback, RetentionAIConnection, NoteRecallDraft, NoteTopicQuiz, RetentionQuiz, RetentionMetrics
} from "@/lib/types";


import { isCurrentAuthSession, useAuthStore } from "@/lib/store";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type AuthoredTaskContract = {
  task_id: string;
  title: string;
  brief: string;
  task_kind: string;
  acceptance_criteria: string[];
  starter_code: string | null;
};

export type AuthoredTaskBrief = {
  kind: "authored_task_brief";
  source_locale: "uk";
  source_digest: string;
  contract: AuthoredTaskContract;
  copy_prompt: string;
  provider_called: false;
  learning_credit: false;
};

export type SubmissionReviewPreview = {
  digest: string;
  lines: { line: number; quote: string }[];
  criteria: { id: number; text: string }[];
};

export type SubmissionReviewResult = {
  kind: "ai_advisory";
  executed: false;
  verified: false;
  submission_digest: string;
  findings: { line: number; quote: string; criterion_id: number; criterion: string; question: string }[];
};

export type PastedReviewEvaluation = {
  case_id: string;
  checks: { id: string; description: string; met: boolean }[];
  met_count: number;
  check_count: number;
  executed: false;
  limitations: string;
  evaluation_kind: "deterministic_pasted_response";
  provider_called: false;
  learning_credit: false;
  rubric_locale: "en";
};

export type ProfileCoachingPreview = {
  retention_enabled: boolean;
  evidence_count: number;
  coaching_metadata: {
    ref: "E1";
    topic: string;
    verdict: "correct" | "partial" | "incorrect";
    criteria: string[];
  } | null;
  snapshot: true;
};

export type ReviewPriority = {
  objective_id: string;
  objective_title: string;
  lesson_id: string;
  item_id: string;
  item_version: number;
  criterion_id: string;
  criterion_description: string;
  latest_status: "partial" | "missed";
  latest_attempt_id: string;
  latest_submitted_at: string;
  observations: number;
  missed: number;
  partial: number;
  met: number;
  checklist: ("revisit_criterion" | "predict_new_case" | "verify_prediction")[];
};

export type ReviewPriorities =
  | { status: "retention_disabled"; priorities: [] }
  | {
      status: "recommended" | "no_observed_unmet_criteria" | "no_evidence";
      sample_attempts: number;
      observed_criteria: number;
      priority_count: number;
      priorities: ReviewPriority[];
      limits: { max_attempts: number; max_priorities: number; scope: string };
      limitations: string[];
    };

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string,
              public sessionVersion?: number, public retryable = false) {
    super(message);
  }
}

const publicAuthPaths = new Set(["/auth/login", "/auth/register", "/auth/restore-dev-session", "/auth/demo"]);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const publicAuth = publicAuthPaths.has(path);
  const auth = useAuthStore.getState();
  const token = publicAuth ? null : auth.token;
  const epoch = auth.sessionEpoch;
  if (!publicAuth && (!auth.isAuthenticated || !token)) {
    throw new ApiError("Потрібно увійти в акаунт.", 401, "auth_required");
  }
  const assertContext = () => {
    if (!publicAuth && (!isCurrentAuthSession(epoch) || useAuthStore.getState().token !== token)) {
      throw new ApiError("Акаунт змінився. Відкрийте потрібну сторінку знову.", 401, "auth_context_changed");
    }
  };
  assertContext(); // Before send: memory and browser storage must agree.
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  else headers.delete("Authorization");
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (err: unknown) {
    assertContext();
    const error = err as Error;
    throw new Error(error.message || "Сервер тимчасово недоступний.");
  }
  assertContext(); // Do not expose even a successful response from a prior account.
  if (!response.ok) {
    if (response.status === 401 && !publicAuth) {
      // A failed authenticated request must never be replayed anonymously (or
      // under a newly selected account). A late failure for an older token
      // must not sign out a newly authenticated account either.
      if (token && isCurrentAuthSession(epoch) && useAuthStore.getState().token === token) {
        try {
          useAuthStore.getState().clearAuth();
        } catch {
          // Storage can be unavailable; still fail the original request.
        }
      }
      throw new ApiError("Сесію не підтверджено. Увійдіть знову.", 401, "session_expired");
    }

    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    assertContext();
    let detailMsg = "Не вдалося отримати дані.";
    if (body?.detail) {
      if (typeof body.detail === "string") {
        detailMsg = body.detail;
      } else if (Array.isArray(body.detail)) {
        detailMsg = body.detail
          .map((e: { msg?: string; loc?: string[] }) => e.msg || JSON.stringify(e))
          .join(", ");
      } else {
        detailMsg = JSON.stringify(body.detail);
      }
    }
    const detail = body?.detail;
    if (detail && typeof detail === "object" && !Array.isArray(detail)) {
      const error = detail as { code?: string; message?: string; session_version?: number; retryable?: boolean };
      throw new ApiError(error.message || error.code || detailMsg, response.status,
        error.code, error.session_version, error.retryable ?? false);
    }
    throw new ApiError(detailMsg, response.status);
  }
  let data: T;
  try { data = await response.json() as T; }
  catch (failure) { assertContext(); throw failure; }
  assertContext(); // JSON body decoding is another asynchronous boundary.
  return data;
}

async function authRequest(path: string, body: Record<string, string>): Promise<{ access_token: string }> {
  return request<{ access_token: string }>(path, { method: "POST", body: JSON.stringify(body) });
}

export const api = {
  reviewPriorities: () => request<ReviewPriorities>("/review-priorities"),

  retentionHome: () => request<{ due_count: number; new_count: number; next_due_at: string | null;
    active_session_id: string | null; active_practice_session_id: string | null;
    recent_completed_session_id: string | null;
    coverage_limitations: string; completed_lesson_count: number;
    uncovered_completed_lessons: number;
    code_available: boolean;
    quiz_modules: { module_id: string; title: string; question_count: number }[] }>("/retention/home"),
  getCodeCheckStatus: () => request<{
    status: "retention_disabled" | "code_checks_disabled" | "reachable_unverified" | "not_confirmed";
    retention_enabled: boolean; code_checks_enabled: boolean; checker_verified: false;
  }>("/analytics/code-check-status"),
  retentionMetrics: () => request<RetentionMetrics>("/retention/metrics"),
  practiceFormats: () => request<{
    status: "available" | "no_fresh_eligible_practice";
    formats: {
      kind: string; category: "regular" | "practice_only"; available_objectives: number;
      choices: {
        objective_id: string; skill: string; item_id: string; item_version: number;
        estimated_seconds: number; independent_attempts: number; independent_accuracy: number | null;
      }[];
    }[];
    variant_rechecked_on_start: boolean; difficulty_available: boolean;
  }>("/retention/practice-formats"),
  previewGapSelfCheck: (objectiveId: string, locale: "en" | "uk") => request<
    { status: "ready"; preview: { objective_title: string; response_locale: "en" | "uk" };
      preview_digest: string; verified_attempts: number; imperfect_attempts: number; graded: false; published: false }
    | { status: "no_verified_gap" | "active_session"; preview: null }
  >(`/retention/gap-self-check/${encodeURIComponent(objectiveId)}/preview?locale=${locale}`),
  generateGapSelfCheck: (objectiveId: string, payload: {
    consent: true; preview_digest: string; response_locale: "en" | "uk"; ai_connection: RetentionAIConnection;
  }) => request<{
    status: "ai_draft" | "rule_based_fallback" | "no_verified_gap" | "active_session";
    draft: { question: string } | null; graded: false; published: false; verified: false;
  }>(`/retention/gap-self-check/${encodeURIComponent(objectiveId)}/generate`, {
    method: "POST", body: JSON.stringify(payload),
  }),
  gapPracticeRecommendations: () => request<{
    status: "recommended" | "retention_disabled" | "no_evidence" | "no_observed_gap" | "no_fresh_eligible_practice";
    recommendations: {
      objective_id: string; skill: string; item_id: string; item_version: number;
      kind: string; estimated_seconds: number; independent_attempts: number; independent_accuracy: number;
    }[];
  }>("/retention/gap-practice"),
  startObjectivePractice: (objectiveId: string) => request<RetentionSnapshot>("/retention/sessions", {
    method: "POST", body: JSON.stringify({ mode: "practice", objective_id: objectiveId, limit: 1 }),
  }),
  startSelectedPractice: (objectiveIds: string[]) => request<RetentionSnapshot>("/retention/sessions", {
    method: "POST", body: JSON.stringify({ mode: "practice", objective_ids: objectiveIds, limit: objectiveIds.length }),
  }),
  retentionBudgetRecommendation: () => request<{
    status: "active_session" | "nothing_due_or_new" | "new_material" | "insufficient_evidence" | "observed_pace";
    recommended_budget_seconds: 600 | 900 | null;
    allowed_budget_seconds: (600 | 900)[];
    due_count: number; new_count: number; sample_count: number; minimum_samples: number;
    median_independent_seconds: number | null; estimated_due_workload_seconds: number | null;
    estimate_excludes_new_items: boolean; active_session_id: string | null;
  }>("/retention/budget-recommendation"),
  startRetentionSession: (budgetSeconds: 600 | 900) =>
    request<RetentionSnapshot>("/retention/sessions", {
      method: "POST", body: JSON.stringify({ mode: "daily", budget_seconds: budgetSeconds }),
    }),
  startRetentionPractice: (moduleId = "all") => request<RetentionSnapshot>("/retention/sessions", {
    method: "POST", body: JSON.stringify({ mode: "practice", module_id: moduleId, limit: 5 }),
  }),
  getRetentionSession: (sessionId: string) =>
    request<RetentionSnapshot>(`/retention/sessions/${sessionId}`),
  changeRetentionSession: (sessionId: string, action: "pause" | "resume" | "finish", expectedVersion: number) =>
    request<RetentionSnapshot>(`/retention/sessions/${sessionId}`, {
      method: "PATCH", body: JSON.stringify({ action, expected_version: expectedVersion }),
    }),
  saveRetentionDraft: (sessionId: string, stepId: string, expectedVersion: number, answer: RetentionAnswer, durationSeconds: number) =>
    request<RetentionSnapshot>(`/retention/sessions/${sessionId}/steps/${stepId}/draft`, {
      method: "PATCH", body: JSON.stringify({ expected_version: expectedVersion, answer_payload: answer, active_duration_seconds: durationSeconds }),
    }),
  submitRetentionAttempt: (sessionId: string, stepId: string, key: string, payload: RetentionAttemptRequest) =>
    request<RetentionAttemptResult>(`/retention/sessions/${sessionId}/steps/${stepId}/attempts`, {
      method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify(payload),
    }),
  runRetentionCode: (sessionId: string, stepId: string, code: string, stdin: string) =>
    request<{ execution_status: string; stdout: string; stderr: string; elapsed_ms: number }>(
      `/retention/sessions/${sessionId}/steps/${stepId}/run`, {
        method: "POST", body: JSON.stringify({ code, stdin }),
      }),
  getRetentionFeedback: (attemptId: string) =>
    request<RetentionFeedback>(`/retention/attempts/${attemptId}/feedback`),
  setRetentionEffort: (attemptId: string, expectedVersion: number, effort: "hard" | "good" | "easy") =>
    request<{ attempt_id: string; effort: string; snapshot: RetentionSnapshot }>(
      `/retention/attempts/${attemptId}/effort`, {
        method: "POST", body: JSON.stringify({ expected_version: expectedVersion, effort }),
      }),
  recheckRetentionCode: (attemptId: string) =>
    request<RetentionAttemptResult>(`/retention/attempts/${attemptId}/recheck`, { method: "POST" }),
  disputeRetentionAttempt: (attemptId: string, expectedVersion: number, reason: string) =>
    request<RetentionAttemptResult>(`/retention/attempts/${attemptId}/dispute`, {
      method: "POST", body: JSON.stringify({ expected_version: expectedVersion, reason }),
    }),
  reevaluateRetentionAttempt: (attemptId: string, expectedVersion: number, aiConnection: RetentionAIConnection, consent: true) =>
    request<RetentionAttemptResult>(`/retention/attempts/${attemptId}/reevaluate`, {
      method: "POST", body: JSON.stringify({ expected_version: expectedVersion, ai_consent: consent, ai_connection: aiConnection }),
    }),
  selfCheckRetentionAttempt: (attemptId: string, expectedVersion: number,
                              decisions: { criterion_id: string; status: "met" | "partial" | "missed" }[]) =>
    request<RetentionAttemptResult>(`/retention/attempts/${attemptId}/self-check`, {
      method: "POST", body: JSON.stringify({ expected_version: expectedVersion, decisions, effort: "good" }),
    }),
  // Existing endpoints
  roadmap: () => request<{ nodes: RoadmapNode[] }>("/roadmap"),
  roadmapRevisionSequence: (focusModuleId?: string) => request<{
    status: "recommended" | "retention_disabled" | "no_evidence" | "no_eligible_evidence" | "no_observed_gap" | "no_evidence_in_focus" | "focus_unavailable";
    focus_module_id?: string | null;
    steps: {
      objective_id: string; skill: string; lesson_id: string;
      independent_attempts: number; independent_accuracy: number;
      action: { kind: "revisit_lesson"; href: string }; prompt: string;
      position: number; reason: "observed_imperfect_independent_accuracy";
    }[];
    ranking: "observed_accuracy_with_neutral_prior_and_sample_size";
    evidence_scope: "historical_independent_answers"; changes_curriculum: false;
  }>(`/roadmap/revision-sequence${focusModuleId ? `?focus_module_id=${encodeURIComponent(focusModuleId)}` : ""}`),
  roadmapNextStep: () => request<{
    status: "recommended" | "retention_disabled" | "no_evidence" | "no_eligible_evidence" | "no_observed_gap";
    next_step: {
      objective_id: string;
      skill: string;
      lesson_id: string;
      independent_attempts: number;
      independent_accuracy: number;
      action: { kind: "revisit_lesson"; href: string };
      prompt: string;
    } | null;
  }>("/roadmap/next-step"),
  dashboard: () => request<Dashboard>("/dashboard"),
  dailyPlan: () => request<DailyPlan>("/daily-plan"),
  updateTask: (taskId: string, status: TaskStatus, selfRating = 4, submittedCode?: string) =>
    request<{ task_id: string; status: TaskStatus; xp_awarded?: number }>(`/tasks/${taskId}/progress`, {
      method: "POST",
      body: JSON.stringify({ status, self_rating: selfRating, submitted_code: submittedCode || null }),
    }),
  diagnostic: (locale?: "uk" | "en") => request<{ questions: (DiagnosticQuestion & { quiz_text_locale?: string })[] }>(`/assessment/diagnostic${locale ? `?locale=${locale}` : ""}`),
  submitDiagnostic: (answers: { question_id: string; selected_index: number }[]) =>
    request<{ recommendations: { node_id: string; score: number; action: string }[]; message: string }>("/assessment/diagnostic", {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  nodeQuiz: (nodeId: string, locale?: "uk" | "en") => request<{ questions: (DiagnosticQuestion & { quiz_text_locale?: string })[] }>(`/assessment/nodes/${nodeId}/quiz${locale ? `?locale=${locale}` : ""}`),
  submitNodeQuiz: (nodeId: string, answers: { question_id: string; selected_index: number }[]) =>
    request<QuizResult>(`/assessment/nodes/${nodeId}/quiz`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  startRetentionQuiz: (moduleId: string, mode: "learning" | "diagnostic" = "learning", limit = 10) =>
    request<RetentionQuiz>("/retention/quizzes", {
      method: "POST", body: JSON.stringify({ mode, module_id: moduleId, limit }),
    }),
  submitRetentionQuiz: (runId: string, version: number,
                        answers: { item_id: string; option_id: string }[]) =>
    request<RetentionQuiz>(`/retention/quizzes/${runId}/submit`, {
      method: "POST", body: JSON.stringify({ expected_version: version, answers }),
    }),
  register: (email: string, password: string) => authRequest("/auth/register", { email, password }),
  login: (email: string, password: string) => authRequest("/auth/login", { email, password }),
  restoreDevSession: () => authRequest("/auth/restore-dev-session", {}),
  getModelReviewBenchmarkCases: () => request<{ cases: { case_id: string; requirement: string; code: string; rubric: { id: string; description: string }[]; limitations: string }[] }>("/ai/review-benchmark/cases"),
  getModelReviewBenchmark: () => request<{ case_id: string; requirement: string; code: string; rubric: { id: string; description: string }[]; limitations: string }>("/ai/review-benchmark"),
  evaluatePastedReview: (caseId: string, response: string, locale: "en" | "uk") =>
    request<PastedReviewEvaluation>(`/ai/review-benchmark/evaluate-pasted?case_id=${encodeURIComponent(caseId)}&locale=${locale}`, { method: "POST", body: JSON.stringify({ response }) }),
  runModelReviewBenchmark: (connection: RetentionAIConnection, caseId?: string) =>
    request<{ case_id: string; checks: { id: string; description: string; met: boolean }[]; met_count: number; check_count: number; executed: boolean; limitations: string; server_elapsed_ms?: number }>(caseId ? `/ai/review-benchmark?case_id=${encodeURIComponent(caseId)}` : "/ai/review-benchmark", { method: "POST", body: JSON.stringify(connection) }),
  preflightAIConnection: (connection: RetentionAIConnection) =>
    request<{ status: "ok"; capability: "json_completion"; model_selection: "primary"; server_elapsed_ms?: number }>("/ai/connection/preflight", { method: "POST", body: JSON.stringify(connection) }),
  mentor: (payload: Record<string, unknown>) =>
    request<{ content: string; model: string }>("/mentor/message", { method: "POST", body: JSON.stringify(payload) }),
  mentorHistory: () =>
    request<{ messages: { role: string; content: string; model?: string; timestamp: string }[] }>("/mentor/history"),
  reindex: () => request<{ indexed: number; message: string }>("/mentor/index", { method: "POST" }),

  runCode: (code: string, options?: { receipt?: boolean; stdin?: string }) =>
    request<{ status: string; stdout: string; stderr: string; exit_code?: number | null;
      submitted_code_sha256?: string; submitted_stdin_sha256?: string; runner_response_received?: boolean }>(
      options?.receipt ? "/mentor/run-code?receipt=true" : "/mentor/run-code",
      { method: "POST", body: JSON.stringify({ code, ...(options?.stdin !== undefined ? { stdin: options.stdin } : {}) }) },
    ),
  notes: (nodeId?: string) => {
    const q = nodeId ? `?node_id=${encodeURIComponent(nodeId)}` : "";
    return request<{ notes: NoteDetail[] }>(`/notes${q}`);
  },
  createNote: (
    payloadOrTitle:
      | {
          title: string;
          content_markdown: string;
          node_id?: string | null;
          lesson_id?: string | null;
          task_id?: string | null;
          tags?: string[];
          is_pinned?: boolean;
        }
      | string,
    content?: string
  ) => {
    const payload =
      typeof payloadOrTitle === "string"
        ? { title: payloadOrTitle, content_markdown: content || "" }
        : payloadOrTitle;
    return request<NoteDetail>("/notes", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getNotesQuiz: (noteId?: string, nodeId?: string) =>
    request<NoteQuizResponse>("/notes/quiz", {
      method: "POST",
      body: JSON.stringify({ note_id: noteId || null, node_id: nodeId || null }),
    }),
  previewNoteTopicQuiz: (nodeId: string | null, lessonId: string | null) => {
    const params = new URLSearchParams();
    if (nodeId) params.set("node_id", nodeId);
    if (lessonId) params.set("lesson_id", lessonId);
    return request<{ preview_digest: string; scope: "module_notes";
      sources: { source_label: string; title: string; content: string; truncated: boolean }[];
      source_count: number; skipped_empty_count: number; topic_id: string; content_limit_chars: number }>(
      `/notes/topic-quiz/preview?${params.toString()}`);
  },
  generateNoteTopicQuiz: (nodeId: string | null, lessonId: string | null,
    approval: { preview_digest: string; consent: true; ai_connection: RetentionAIConnection }) =>
    request<NoteTopicQuiz>("/notes/topic-quiz", {
      method: "POST", body: JSON.stringify({ node_id: nodeId, lesson_id: lessonId, ...approval }),
    }),
  noteRecallDrafts: (noteId: string) => request<{ drafts: NoteRecallDraft[] }>(`/notes/${noteId}/recall-drafts`),
  createNoteRecallDraft: (noteId: string, prompt: string, reference: string,
                          rubric: { criterion_id: string; description: string }[], sourceRevision: string) =>
    request<NoteRecallDraft>(`/notes/${noteId}/recall-drafts/manual`, {
      method: "POST", body: JSON.stringify({ prompt, reference, rubric, source_revision: sourceRevision }),
    }),
  previewNoteRecallDrafts: (noteId: string) =>
    request<{ preview_digest: string; scope: "single_note"; count: number; content_limit_chars: number;
      source: { title: string; content: string; truncated: boolean } }>(
      `/notes/${noteId}/recall-drafts/preview?count=3`),
  generateNoteRecallDrafts: (noteId: string,
    approval: { preview_digest: string; consent: true; ai_connection: RetentionAIConnection }) =>
    request<{ drafts: NoteRecallDraft[] }>(`/notes/${noteId}/recall-drafts/generate`, {
      method: "POST", body: JSON.stringify({ count: 3, ...approval }),
    }),
  editNoteRecallDraft: (draftId: string, prompt: string, reference: string,
                        rubric: { criterion_id: string; description: string }[], sourceRevision: string) =>
    request<NoteRecallDraft>(`/notes/recall-drafts/${draftId}`, {
      method: "PUT", body: JSON.stringify({ prompt, reference, rubric, source_revision: sourceRevision }),
    }),
  publishNoteRecallDraft: (draftId: string, sourceRevision: string) =>
    request<{ objective_id: string; status: string }>(`/notes/recall-drafts/${draftId}/publish`, {
      method: "POST", body: JSON.stringify({ source_revision: sourceRevision }),
    }),
    
  // Detailed learning endpoints
  getLesson: (id: string, locale?: string) => request<LessonDetail>(`/lessons/${id}${locale ? `?locale=${encodeURIComponent(locale)}` : ""}`),
  completeLesson: (lessonId: string, stepData?: Record<string, unknown>) =>
    request<{ status: string }>(`/lessons/${lessonId}/complete`, {
      method: "POST",
      body: JSON.stringify({ step_data: stepData || null }),
    }),
  saveLessonProgress: (lessonId: string, stepData: Record<string, unknown>) =>
    request<{ status: string }>(`/lessons/${lessonId}/step-progress`, {
      method: "POST",
      body: JSON.stringify({ step_data: stepData }),
    }),
  getTask: (id: string, locale?: "uk" | "en") =>
    request<TaskDetail & { task_text_locale?: string }>(`/tasks/${id}${locale ? `?locale=${encodeURIComponent(locale)}` : ""}`),
  getTaskAIBrief: (taskId: string) =>
    request<AuthoredTaskBrief>(`/tasks/${encodeURIComponent(taskId)}/ai-brief`),
  getSubmissionReviewPreview: (taskId: string) =>
    request<SubmissionReviewPreview>(`/tasks/${encodeURIComponent(taskId)}/submission-review/preview`),
  requestSubmissionReview: (taskId: string, previewDigest: string, connection: RetentionAIConnection) =>
    request<SubmissionReviewResult>(`/tasks/${encodeURIComponent(taskId)}/submission-review`, {
      method: "POST",
      body: JSON.stringify({ preview_digest: previewDigest, ai_connection: connection }),
    }),
  getTaskHint: (taskId: string) => request<TaskHint>(`/tasks/${taskId}/hint`, { method: "POST" }),
  getReviewSession: (nodeId?: string, cardKind?: string) => {
    const params = new URLSearchParams();
    if (nodeId && nodeId !== "all") params.append("node_id", nodeId);
    if (cardKind && cardKind !== "all") params.append("card_kind", cardKind);
    const query = params.toString() ? `?${params.toString()}` : "";
    return request<ReviewSessionResponse>(`/review/session${query}`);
  },
  getReviewCards: () => request<ReviewCard[]>("/review/today"),
  syncReviewCards: () =>
    request<{ new_cards_created: number; total_cards: number }>("/review/sync", {
      method: "POST",
    }),
  submitReview: (cardId: string, rating: number, durationSeconds: number = 0) =>
    request<ReviewSubmitResult>("/review/submit", {
      method: "POST",
      body: JSON.stringify({ card_id: cardId, rating, duration_seconds: durationSeconds }),
    }),
  getReviewStats: () => request<ReviewStats>("/review/stats"),
  getDetailedLearnerEvidence: () => request<{
    objective_id: string; title: string; lesson_id: string | null; current_content_revision: number;
    independent_attempts: number; independent_correct: number; independent_accuracy: number | null;
    average_seconds: number | null; assisted_attempts: number; assisted_correct: number;
    transfer_correct: number; delayed_correct: number;
  }[]>("/analytics/learner-evidence"),
  getLearnerEvidence: () => request<{ objective_id: string; attempts: number; accuracy: number; average_seconds: number }[]>("/analytics/learner-model"),
  getReadiness: () => request<ReadinessData>("/analytics/readiness"),
  getWeeklyStats: () => request<WeeklyStats>("/analytics/weekly"),
  getObjectiveCoverage: () => request<{ kind: "current_authored_objective_coverage"; scope: "enrolled_eligible_current_authored_objectives"; status: "available" | "no_eligible_objectives"; eligible_objectives: number; with_independent_observation: number; without_independent_observation: number; without_observation_with_fresh_variant: number; preview_limit: number; suggestions: { objective_id: string; title: string; lesson_id: string; estimated_seconds: number; kind: string }[] }>("/analytics/objective-coverage"),
  getWeeklyReviewProgress: () => request<{ kind: "weekly_verified_review_observations"; unit: "attempts"; timezone: "UTC"; week_start: string; week_end_exclusive: string; as_of: string; independent_attempts: number; independent_correct: number; days: { date: string; independent_attempts: number; independent_correct: number }[] }>("/analytics/weekly-review-progress"),
  getRevisitComparison: () => request<{ kind: "paired_authored_item_revisits"; status: "observed" | "insufficient_comparable_revisits"; objectives: { objective_id: string; title: string; windows: { min_gap_days: number; max_gap_days_exclusive: number | null; pair_count: number; baseline_correct: number; revisit_correct: number; improved: number; declined: number; unchanged: number }[] }[] }>("/analytics/revisit-comparison"),
  getDelayedRecall: () => request<{ kind: "observed_delayed_recall"; unit: "independent_daily_attempts_after_success"; windows: { min_gap_days: number; max_gap_days_exclusive: number | null; sample_count: number; correct: number; partial: number; incorrect: number; correct_percent: number | null }[] }>("/analytics/delayed-recall"),
  getModuleProgress: () => request<ModuleProgress[]>("/analytics/modules"),
  getInterviewQuestions: (category?: string, grade?: string, locale?: "uk" | "en") => {
    const params = new URLSearchParams();
    if (category && category !== "all") params.append("category", category);
    if (grade && grade !== "all") params.append("grade", grade);
    if (locale) params.set("locale", locale);
    const query = params.toString() ? `?${params.toString()}` : "";
    return request<(InterviewQuestion & { interview_text_locale?: string })[]>(`/interview/questions${query}`);
  },
  practiceInterviewQuestion: (
    id: string,
    payload?: { duration_seconds?: number; self_rating?: number; draft_answer?: string }
  ) =>
    request<{ status: string; question_id: string; self_rating: number }>(
      `/interview/questions/${id}/practice`,
      {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }
    ),
  updateNote: (id: string, data: Partial<NoteDetail>) =>
    request<NoteDetail>(`/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteNote: (id: string) =>
    request<{ success: boolean }>(`/notes/${id}`, { method: "DELETE" }),
  getModule: (nodeId: string, locale?: "uk" | "en") =>
    request<RoadmapNode & { module_text_locale?: string }>(`/modules/${nodeId}${locale ? `?locale=${encodeURIComponent(locale)}` : ""}`),
  
  // XP & Gamification
  xpProfile: () => request<XPProfile>("/xp/profile"),
  xpHistory: () => request<XPTransaction[]>("/xp/history"),

  // Reinforcement tasks
  reinforcementTasks: () => request<ReinforcementTask[]>("/reinforcement/available"),
  submitReinforcement: (taskId: string, codeOrAnswer: string) =>
    request<{
      status: string;
      xp_awarded: number;
      total_xp: number;
      level: number;
      did_level_up: boolean;
      message: string;
    }>(`/reinforcement/${taskId}/submit`, {
      method: "POST",
      body: JSON.stringify({ code_or_answer: codeOrAnswer }),
    }),

  // Student Profile & Diagnostic Evaluations
  getProfile: () => request<ProfileResponse>("/profile"),
  previewProfileCoaching: () => request<ProfileCoachingPreview>("/profile/evaluation-preview"),
  getEvaluation: (id: string) => request<EvaluationDetail>(`/profile/evaluations/${id}`),
  generateEvaluation: (payload?: { focus_notes?: string; evaluator_name?: string; ai_connection?: RetentionAIConnection; ai_report_kind?: "question" | "action_narrative" }) =>
    request<EvaluationDetail>("/profile/evaluations/generate", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }),
};
