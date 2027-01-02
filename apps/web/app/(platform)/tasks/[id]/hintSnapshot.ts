export type RevealedHint = { hint_level: number; content: string };
export type HintSnapshot = { revealed: RevealedHint[]; used: number; total: number };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function readHint(value: unknown): RevealedHint | null {
  const hint = record(value);
  return hint && count(hint.hint_level) && hint.hint_level > 0 && typeof hint.content === "string"
    ? { hint_level: hint.hint_level, content: hint.content } : null;
}

/** Canonical GET is the reconciliation source, not an ambiguous mutation reply. */
export function readHintSnapshot(taskId: string, response: unknown): HintSnapshot | null {
  const data = record(response);
  if (!data || data.id !== taskId || !count(data.hints_used) || !count(data.total_hints) ||
      data.hints_used > data.total_hints || !Array.isArray(data.revealed_hints) || data.revealed_hints.length !== data.hints_used) return null;
  const revealed: RevealedHint[] = [];
  for (const value of data.revealed_hints) {
    const hint = readHint(value);
    if (!hint || revealed.some(previous => previous.hint_level === hint.hint_level)) return null;
    revealed.push(hint);
  }
  return { revealed: revealed.sort((a, b) => a.hint_level - b.hint_level), used: data.hints_used, total: data.total_hints };
}

/** Accept only an exact one-new-hint reply consistent with the prior snapshot. */
export function nextHintSnapshot(previous: HintSnapshot, response: unknown): HintSnapshot | null {
  const data = record(response);
  const hint = readHint(response);
  if (!data || !hint || previous.used >= previous.total || data.hints_used !== previous.used + 1 ||
      data.total_hints !== previous.total || data.has_more !== (previous.used + 1 < previous.total) ||
      previous.revealed.some(old => old.hint_level >= hint.hint_level)) return null;
  return { revealed: [...previous.revealed, hint], used: previous.used + 1, total: previous.total };
}
