import type { DailyPlan, Dashboard, DiagnosticQuestion, RoadmapNode, TaskStatus } from "@/lib/types";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}/api/v1${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(body?.detail ?? "Не вдалося отримати дані.");
  }
  return response.json() as Promise<T>;
}

export const api = {
  roadmap: () => request<{ nodes: RoadmapNode[] }>("/roadmap"),
  dashboard: () => request<Dashboard>("/dashboard"),
  dailyPlan: () => request<DailyPlan>("/daily-plan"),
  updateTask: (taskId: string, status: TaskStatus, selfRating = 4) =>
    request<{ task_id: string; status: TaskStatus }>(`/tasks/${taskId}/progress`, {
      method: "POST",
      body: JSON.stringify({ status, self_rating: selfRating }),
    }),
  diagnostic: () => request<{ questions: DiagnosticQuestion[] }>("/assessment/diagnostic"),
  submitDiagnostic: (answers: { question_id: string; selected_index: number }[]) =>
    request<{ recommendations: { node_id: string; score: number; action: string }[]; message: string }>("/assessment/diagnostic", {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  mentor: (payload: Record<string, unknown>) =>
    request<{ content: string; model: string }>("/mentor/message", { method: "POST", body: JSON.stringify(payload) }),
  reindex: () => request<{ indexed: number; message: string }>("/mentor/index", { method: "POST" }),
  runCode: (code: string) => request<{ status: string; stdout: string; stderr: string; exit_code?: number }>("/mentor/run-code", { method: "POST", body: JSON.stringify({ code }) }),
  notes: () => request<{ notes: { id: string; title: string; content_markdown: string; node_id: string | null; updated_at: string }[] }>("/notes"),
  createNote: (title: string, content_markdown: string, node_id?: string) =>
    request<{ id: string; title: string }>("/notes", {
      method: "POST",
      body: JSON.stringify({ title, content_markdown, node_id: node_id || null }),
    }),
};
