/** The local lesson draft is an optional cache, not authoritative completion. */
type LessonDraftCache = {
  userCode: Record<number, string>;
  starterCode: Record<number, string>;
  theoryRead: Record<number, boolean>;
  microTaskPassed: Record<number, boolean>;
  attempts: Record<number, number>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readLessonDraftCache(read: () => string | null): { cache: LessonDraftCache; unreadable: boolean } {
  const cache: LessonDraftCache = { userCode: {}, starterCode: {}, theoryRead: {}, microTaskPassed: {}, attempts: {} };
  let unreadable = false;
  let parsed: unknown;
  try {
    const raw = read();
    if (raw === null) return { cache, unreadable };
    parsed = JSON.parse(raw);
  } catch {
    return { cache, unreadable: true };
  }
  if (!isRecord(parsed)) return { cache, unreadable: true };

  const fields = parsed;
  function readMap<T>(field: keyof LessonDraftCache, valid: (value: unknown) => value is T): Record<number, T> {
    const entries = fields[field];
    const result: Record<number, T> = {};
    if (entries === undefined) return result;
    if (!isRecord(entries)) { unreadable = true; return result; }
    for (const [key, value] of Object.entries(entries)) {
      if (!/^(0|[1-9]\d*)$/.test(key) || !Number.isSafeInteger(Number(key)) || !valid(value)) {
        unreadable = true;
        continue;
      }
      result[Number(key)] = value;
    }
    return result;
  }
  const isText = (value: unknown): value is string => typeof value === "string";
  const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
  cache.userCode = readMap("userCode", isText);
  cache.starterCode = readMap("starterCode", isText);
  cache.theoryRead = readMap("theoryRead", isBoolean);
  cache.microTaskPassed = readMap("microTaskPassed", isBoolean);
  cache.attempts = readMap("attempts", (value): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
  return { cache, unreadable };
}
