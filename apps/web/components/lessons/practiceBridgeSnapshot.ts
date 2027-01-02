import type { TaskStatus } from "@/lib/types";

type TaskReceipt = { status: TaskStatus; unlocked: boolean };
export type PracticeBridgeSnapshot = {
  tasks: ReadonlyMap<string, TaskReceipt>;
  lessons: ReadonlyMap<string, boolean>;
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Keep only requested module task access/status and linked lesson completion. */
export function projectPracticeBridgeSnapshot(
  value: unknown, moduleId: string, taskIds: readonly string[], lessonIds: readonly string[],
): PracticeBridgeSnapshot | null {
  if (!record(value) || value.id !== moduleId || !Array.isArray(value.tasks) || !Array.isArray(value.lessons)) return null;
  const tasks = new Map<string, TaskReceipt>();
  const lessons = new Map<string, boolean>();
  const requestedTasks = new Set(taskIds);
  const requestedLessons = new Set(lessonIds);
  const seenTasks = new Set<string>();
  const seenLessons = new Set<string>();
  for (const row of value.tasks) {
    if (!record(row) || typeof row.id !== "string" || !requestedTasks.has(row.id)) continue;
    if (seenTasks.has(row.id)) { tasks.delete(row.id); continue; }
    seenTasks.add(row.id);
    const status = row.status === "not_started" || row.status === "in_progress" || row.status === "completed" ? row.status : null;
    const unlocked = typeof row.is_unlocked === "boolean" ? row.is_unlocked : null;
    if (status !== null && unlocked !== null && (status !== "completed" || unlocked)) tasks.set(row.id, { status, unlocked });
  }
  for (const row of value.lessons) {
    if (!record(row) || typeof row.id !== "string" || !requestedLessons.has(row.id)) continue;
    if (seenLessons.has(row.id)) { lessons.delete(row.id); continue; }
    seenLessons.add(row.id);
    if (typeof row.is_completed === "boolean") lessons.set(row.id, row.is_completed);
  }
  return { tasks, lessons };
}
