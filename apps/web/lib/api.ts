import type { 
  DailyPlan, Dashboard, DiagnosticQuestion, QuizResult, RoadmapNode, TaskStatus,
  LessonDetail, TaskDetail, TaskHint, ReviewCard, ReviewStats, ReadinessData, 
  WeeklyStats, ModuleProgress, InterviewQuestion, NoteDetail, NoteQuizResponse, Lesson,
  XPProfile, XPTransaction, ReinforcementTask,
  ProfileResponse, EvaluationDetail, ReviewSessionResponse, ReviewSubmitResult,
  RetentionSnapshot, RetentionAttemptRequest, RetentionAnswer, RetentionAttemptResult,
  RetentionFeedback, RetentionAIConnection, NoteRecallDraft, NoteTopicQuiz, RetentionQuiz, RetentionMetrics
} from "@/lib/types";


import { useAuthStore } from "@/lib/store";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const authTokenKey = "career-path-auth-token";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string,
              public sessionVersion?: number, public retryable = false) {
    super(message);
  }
}

function getAccessToken() {
  if (typeof window === "undefined") return null;
  const token = window.localStorage.getItem(authTokenKey);
  if (!token || token === "undefined" || token === "null" || token.trim() === "") {
    return null;
  }
  return token;
}

async function request<T>(path: string, init?: RequestInit, isRetry = false): Promise<T> {
  const token = isRetry ? null : getAccessToken();
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch (err: unknown) {
    const error = err as Error;
    throw new Error(error.message || "Сервер тимчасово недоступний.");
  }
  if (!response.ok) {
    if (response.status === 401) {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(authTokenKey);
        window.localStorage.removeItem("career-path-auth-email");
        try {
          useAuthStore.getState().clearAuth();
        } catch {
          // ignore
        }
      }

      // If token expired and this is first attempt, retry once without the dead token
      if (token && !isRetry && !path.startsWith("/auth/")) {
        try {
          return await request<T>(path, init, true);
        } catch {
          // Fall through to throw standard error
        }
      }
    }

    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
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
  return response.json() as Promise<T>;
}

async function authRequest(path: string, body: Record<string, string>): Promise<{ access_token: string }> {
  return request<{ access_token: string }>(path, { method: "POST", body: JSON.stringify(body) });
}

export const api = {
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
  dashboard: () => request<Dashboard>("/dashboard"),
  dailyPlan: () => request<DailyPlan>("/daily-plan"),
  updateTask: (taskId: string, status: TaskStatus, selfRating = 4, submittedCode?: string) =>
    request<{ task_id: string; status: TaskStatus; xp_awarded?: number }>(`/tasks/${taskId}/progress`, {
      method: "POST",
      body: JSON.stringify({ status, self_rating: selfRating, submitted_code: submittedCode || null }),
    }),
  diagnostic: () => request<{ questions: DiagnosticQuestion[] }>("/assessment/diagnostic"),
  submitDiagnostic: (answers: { question_id: string; selected_index: number }[]) =>
    request<{ recommendations: { node_id: string; score: number; action: string }[]; message: string }>("/assessment/diagnostic", {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  nodeQuiz: (nodeId: string) => request<{ questions: DiagnosticQuestion[] }>(`/assessment/nodes/${nodeId}/quiz`),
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
  mentor: (payload: Record<string, unknown>) =>
    request<{ content: string; model: string }>("/mentor/message", { method: "POST", body: JSON.stringify(payload) }),
  mentorHistory: () =>
    request<{ messages: { role: string; content: string; model?: string; timestamp: string }[] }>("/mentor/history"),
  reindex: () => request<{ indexed: number; message: string }>("/mentor/index", { method: "POST" }),

  runCode: (code: string) => request<{ status: string; stdout: string; stderr: string; exit_code?: number | null }>("/mentor/run-code", { method: "POST", body: JSON.stringify({ code }) }),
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
  generateNoteTopicQuiz: (nodeId: string | null, lessonId: string | null,
    aiConnection: RetentionAIConnection) => request<NoteTopicQuiz>("/notes/topic-quiz", {
      method: "POST", body: JSON.stringify({ node_id: nodeId, lesson_id: lessonId,
        ai_connection: aiConnection }),
    }),
  noteRecallDrafts: (noteId: string) => request<{ drafts: NoteRecallDraft[] }>(`/notes/${noteId}/recall-drafts`),
  createNoteRecallDraft: (noteId: string, prompt: string, reference: string,
                          rubric: { criterion_id: string; description: string }[]) =>
    request<NoteRecallDraft>(`/notes/${noteId}/recall-drafts/manual`, {
      method: "POST", body: JSON.stringify({ prompt, reference, rubric }),
    }),
  generateNoteRecallDrafts: (noteId: string, aiConnection: {
    api_base_url: string; model: string; api_key: string; fallback_models: string[];
  }) => request<{ drafts: NoteRecallDraft[] }>(`/notes/${noteId}/recall-drafts/generate`, {
    method: "POST", body: JSON.stringify({ count: 3, ai_connection: aiConnection }),
  }),
  editNoteRecallDraft: (draftId: string, prompt: string, reference: string,
                        rubric: { criterion_id: string; description: string }[]) =>
    request<NoteRecallDraft>(`/notes/recall-drafts/${draftId}`, {
      method: "PUT", body: JSON.stringify({ prompt, reference, rubric }),
    }),
  publishNoteRecallDraft: (draftId: string) =>
    request<{ objective_id: string; status: string }>(`/notes/recall-drafts/${draftId}/publish`, { method: "POST" }),
    
  // Detailed learning endpoints
  getLesson: (id: string) => request<LessonDetail>(`/lessons/${id}`),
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
  getTask: (id: string) => request<TaskDetail>(`/tasks/${id}`),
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
  getReadiness: () => request<ReadinessData>("/analytics/readiness"),
  getWeeklyStats: () => request<WeeklyStats>("/analytics/weekly"),
  getModuleProgress: () => request<ModuleProgress[]>("/analytics/modules"),
  getInterviewQuestions: (category?: string, grade?: string) => {
    const params = new URLSearchParams();
    if (category && category !== "all") params.append("category", category);
    if (grade && grade !== "all") params.append("grade", grade);
    const query = params.toString() ? `?${params.toString()}` : "";
    return request<InterviewQuestion[]>(`/interview/questions${query}`);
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
  getModule: (nodeId: string) => request<RoadmapNode>(`/modules/${nodeId}`),
  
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
  getEvaluation: (id: string) => request<EvaluationDetail>(`/profile/evaluations/${id}`),
  generateEvaluation: (payload?: { focus_notes?: string; evaluator_name?: string }) =>
    request<EvaluationDetail>("/profile/evaluations/generate", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }),
};
