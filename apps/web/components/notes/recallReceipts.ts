type Criterion = { criterion_id: string; description: string };
export type RecallSaveSnapshot = { noteId: string; sourceRevision: string; editing: string | null; prompt: string; reference: string; rubric: Criterion[] };

export function confirmsRecallSave(receipt: unknown, snapshot: RecallSaveSnapshot): boolean {
  if (!receipt || typeof receipt !== "object") return false;
  const row = receipt as Record<string, unknown>;
  return /^[0-9a-f]{64}$/.test(snapshot.sourceRevision) && row.source_revision === snapshot.sourceRevision &&
    typeof row.id === "string" && Boolean(row.id) &&
    (!snapshot.editing || row.id === snapshot.editing) && row.note_id === snapshot.noteId &&
    row.status === "draft" && row.prompt === snapshot.prompt && row.reference === snapshot.reference &&
    Array.isArray(row.rubric) && row.rubric.length === snapshot.rubric.length &&
    row.rubric.every((criterion, i) => criterion && criterion.criterion_id === snapshot.rubric[i].criterion_id &&
      criterion.description === snapshot.rubric[i].description);
}

export function confirmsRecallPublish(receipt: unknown, draftId: string): boolean {
  if (!receipt || typeof receipt !== "object") return false;
  const row = receipt as Record<string, unknown>;
  return row.status === "published" && row.objective_id === `note:${draftId}`;
}

export function recallEditorFingerprint(editing: string | null, prompt: string, reference: string, rubric: Criterion[]): string {
  return JSON.stringify([editing, prompt, reference, rubric]);
}
