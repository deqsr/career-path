/**
 * Client-side unique id for local list items and chat messages.
 *
 * `Date.now()` alone collides when two items are created in the same
 * millisecond (double click, quick message + error reply), which breaks React
 * keys and id-based deletes.
 */
export function createClientId(prefix = ""): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${random}` : random;
}
