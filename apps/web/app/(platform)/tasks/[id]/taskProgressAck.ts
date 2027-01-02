export type TaskProgressAck = { status: "in_progress" | "completed"; xpAwarded: number | null };

/** The task's configured reward is not a receipt for an actual award. */
export function readTaskProgressAck(taskId: string, value: unknown): TaskProgressAck | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.task_id !== taskId || (row.status !== "in_progress" && row.status !== "completed")) return null;
  const xp = row.xp_awarded;
  return {
    status: row.status,
    xpAwarded: typeof xp === "number" && Number.isSafeInteger(xp) && xp >= 0 ? xp : null,
  };
}
