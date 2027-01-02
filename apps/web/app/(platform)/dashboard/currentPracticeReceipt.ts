/** Validate current-course progress without reinterpreting historical counts. */
export function currentPracticeReceipt(value: unknown): { completed: number; total: number } | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { current_completed_tasks: completed, total_tasks: total } = value as Record<string, unknown>;
  if (typeof completed !== "number" || typeof total !== "number"
      || !Number.isSafeInteger(completed) || !Number.isSafeInteger(total)
      || completed < 0 || total < 0 || completed > total) return null;
  return { completed, total };
}
