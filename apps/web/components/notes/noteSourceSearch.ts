export const NOTE_SOURCE_LIMIT = 80_000;
export const NOTE_QUERY_LIMIT = 120;
export const NOTE_MATCH_LIMIT = 10;

export type NoteSourceMatch = {
  line: number; before: string; match: string; after: string;
  clippedBefore: boolean; clippedAfter: boolean;
};

export type NoteSourceSearch = { matches: NoteSourceMatch[]; sourceTruncated: boolean; more: boolean };

export function findNoteSourceMatches(source: string, query: string): NoteSourceSearch {
  const result: NoteSourceSearch = { matches: [], sourceTruncated: source.length > NOTE_SOURCE_LIMIT, more: false };
  const needle = query.trim();
  if (!needle || needle.length > NOTE_QUERY_LIMIT || /[\r\n]/.test(needle)) return result;
  // Escape every regex metacharacter: the input is a literal, bounded phrase.
  const escaped = [...needle].map(char => "\\^$.*+?()[]{}|".includes(char) ? "\\" + char : char).join("");
  const pattern = new RegExp(escaped, "giu");
  const lines = source.slice(0, NOTE_SOURCE_LIMIT).split("\n");
  for (let row = 0; row < lines.length; row++) {
    const line = lines[row];
    for (const found of line.matchAll(pattern)) {
      if (result.matches.length >= NOTE_MATCH_LIMIT) { result.more = true; return result; }
      const at = found.index ?? 0;
      const end = at + found[0].length;
      const left = Math.max(0, at - 64);
      const right = Math.min(line.length, end + 64);
      result.matches.push({
        line: row + 1, before: line.slice(left, at), match: line.slice(at, end), after: line.slice(end, right),
        clippedBefore: left > 0, clippedAfter: right < line.length,
      });
    }
  }
  return result;
}
