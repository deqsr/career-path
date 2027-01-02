export type ChangedLine = { kind: "added" | "removed"; line: number; value: string };

export type CodeDiff =
  | { kind: "same" }
  | { kind: "too-large" }
  | { kind: "changed"; added: number; removed: number; lines: ChangedLine[] };

// Keep the editor responsive for arbitrarily long pasted text.
const MAX_CHARACTERS = 120_000;
const MAX_LINES = 2_000;
const MAX_CELLS = 1_000_000;
export const MAX_VISIBLE_CHANGES = 160;

// Retain line endings (including a missing final newline) and empty lines.
function linesOf(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}

/** Exact line comparison. Common prefix/suffix bypass the bounded LCS matrix. */
export function compareTaskCode(starter: string, code: string): CodeDiff {
  if (starter === code) return { kind: "same" };
  if (starter.length + code.length > MAX_CHARACTERS) return { kind: "too-large" };

  const before = linesOf(starter);
  const after = linesOf(code);
  if (before.length + after.length > MAX_LINES) return { kind: "too-large" };

  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;

  let suffix = 0;
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - suffix - 1] === after[after.length - suffix - 1]
  ) suffix++;

  const oldCount = before.length - prefix - suffix;
  const newCount = after.length - prefix - suffix;
  const stride = newCount + 1;
  const cells = (oldCount + 1) * stride;
  if (cells > MAX_CELLS) return { kind: "too-large" };

  const lcs = new Uint16Array(cells);
  for (let i = oldCount - 1; i >= 0; i--) {
    for (let j = newCount - 1; j >= 0; j--) {
      const cell = i * stride + j;
      lcs[cell] = before[prefix + i] === after[prefix + j]
        ? 1 + lcs[cell + stride + 1]
        : Math.max(lcs[cell + stride], lcs[cell + 1]);
    }
  }

  const lines: ChangedLine[] = [];
  let added = 0;
  let removed = 0;
  let i = 0;
  let j = 0;
  function record(kind: ChangedLine["kind"], line: number, value: string) {
    if (kind === "added") added++;
    else removed++;
    if (lines.length < MAX_VISIBLE_CHANGES) lines.push({ kind, line, value });
  }
  while (i < oldCount || j < newCount) {
    if (i < oldCount && j < newCount && before[prefix + i] === after[prefix + j]) {
      i++;
      j++;
    } else if (i < oldCount && (j === newCount || lcs[(i + 1) * stride + j] >= lcs[i * stride + j + 1])) {
      record("removed", prefix + i + 1, before[prefix + i]);
      i++;
    } else {
      record("added", prefix + j + 1, after[prefix + j]);
      j++;
    }
  }
  return { kind: "changed", added, removed, lines };
}

export function describeCodeLine(value: string): { text: string; ending: "CRLF" | "LF" | "EOF" } {
  if (value.endsWith("\r\n")) return { text: value.slice(0, -2), ending: "CRLF" };
  if (value.endsWith("\n")) return { text: value.slice(0, -1), ending: "LF" };
  return { text: value, ending: "EOF" };
}
