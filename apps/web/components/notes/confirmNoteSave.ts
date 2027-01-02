type Snapshot = { title: string; content_markdown: string; node_id: string | null; tags: string[]; is_pinned: boolean };

// A successful transport is not confirmation of the editor's submitted values.
export function confirmsNoteSave(receipt: unknown, id: string, snapshot: Snapshot): boolean {
  if (!receipt || typeof receipt !== "object") return false;
  const row = receipt as Record<string, unknown>;
  return row.id === id && row.title === snapshot.title && row.content_markdown === snapshot.content_markdown &&
    row.node_id === snapshot.node_id && row.is_pinned === snapshot.is_pinned && Array.isArray(row.tags) &&
    row.tags.length === snapshot.tags.length && row.tags.every((value, i) => value === snapshot.tags[i]);
}
