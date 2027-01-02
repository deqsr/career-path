import type { TaskStatus } from "@/lib/types";

export type UnconfirmedRunSave = {
  submittedCode: string;
  reason: "offline_before_save" | "unconfirmed_response";
};

type ReturnedCode = "matches" | "different" | "missing" | "reference_ambiguous";
export type RunSaveSnapshot =
  | { kind: "unconfirmed" }
  | { kind: "snapshot"; status: TaskStatus; code: ReturnedCode };

/** Project only the readback's status and exact relation to the submitted run. */
export function inspectRunSaveSnapshot(value: unknown, taskId: string, submittedCode: string): RunSaveSnapshot {
  if (!value || typeof value !== "object") return { kind: "unconfirmed" };
  const row = value as Record<string, unknown>;
  if (row.id !== taskId || (row.status !== "not_started" &&
      row.status !== "in_progress" && row.status !== "completed")) return { kind: "unconfirmed" };
  const status = row.status;
  const returned = row.submitted_code;
  if (returned === null) return { kind: "snapshot", status, code: "missing" };
  if (typeof returned !== "string") return { kind: "unconfirmed" };
  if (returned !== submittedCode) return { kind: "snapshot", status, code: "different" };
  // Completed task detail can substitute the canonical reference solution for
  // absent saved learner code. A matching fallback is not a save receipt.
  if (status === "completed" && (returned === row.solution_code ||
      (typeof row.solution_code !== "string" && row.solution_code !== null))) {
    return { kind: "snapshot", status, code: "reference_ambiguous" };
  }
  return { kind: "snapshot", status, code: "matches" };
}
