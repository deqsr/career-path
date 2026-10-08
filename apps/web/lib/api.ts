import type { 
  DailyPlan, Dashboard, DiagnosticQuestion, QuizResult, RoadmapNode, TaskStatus,
  LessonDetail, TaskDetail, TaskHint, ReviewCard, ReviewStats, ReadinessData, 
  WeeklyStats, ModuleProgress, InterviewQuestion, NoteDetail, NoteQuizResponse, Lesson,
  XPProfile, XPTransaction, ReinforcementTask,
  ProfileResponse, EvaluationDetail, ReviewSessionResponse, ReviewSubmitResult
} from "@/lib/types";


import { useAuthStore } from "@/lib/store";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const authTokenKey = "career-path-auth-token";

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
    throw new Error(detailMsg);
  }
  return response.json() as Promise<T>;
}

async function authRequest(path: string, body: Record<string, string>): Promise<{ access_token: string }> {
  return request<{ access_token: string }>(path, { method: "POST", body: JSON.stringify(body) });
}

export const api = {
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
  register: (email: string, password: string) => authRequest("/auth/register", { email, password }),
  login: (email: string, password: string) => authRequest("/auth/login", { email, password }),
  restoreDevSession: () => authRequest("/auth/restore-dev-session", {}),
  mentor: (payload: Record<string, unknown>) =>
    request<{ content: string; model: string }>("/mentor/message", { method: "POST", body: JSON.stringify(payload) }),
  mentorHistory: () =>
    request<{ messages: { role: string; content: string; model?: string; timestamp: string }[] }>("/mentor/history"),
  reindex: () => request<{ indexed: number; message: string }>("/mentor/index", { method: "POST" }),

  runCode: (code: string) => request<{ status: string; stdout: string; stderr: string; exit_code?: number }>("/mentor/run-code", { method: "POST", body: JSON.stringify({ code }) }),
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


