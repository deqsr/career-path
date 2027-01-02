import { expect, test } from "@playwright/test";
import { confirmsRecallSave, confirmsRecallPublish, recallEditorFingerprint } from "../components/notes/recallReceipts";

test("save and publish receipts confirm only the submitted question", () => {
  const snapshot = { noteId: "note", editing: null, prompt: "question", reference: "answer",
    rubric: [{ criterion_id: "core", description: "criterion" }] };
  const receipt = { id: "draft", note_id: "note", status: "draft", prompt: snapshot.prompt,
    reference: snapshot.reference, rubric: snapshot.rubric };
  expect(confirmsRecallSave(receipt, snapshot)).toBe(true);
  expect(confirmsRecallSave(receipt, { ...snapshot, editing: "draft" })).toBe(true);
  expect(confirmsRecallSave(receipt, { ...snapshot, editing: "other" })).toBe(false);
  for (const changed of [{ id: "" }, { note_id: "other" }, { status: "stale" }, { prompt: "other" },
    { reference: "other" }, { rubric: [] }, { rubric: [{ criterion_id: "core", description: "other" }] }]) {
    expect(confirmsRecallSave({ ...receipt, ...changed }, snapshot)).toBe(false);
  }
  expect(confirmsRecallPublish({ status: "published", objective_id: "note:draft" }, "draft")).toBe(true);
  expect(confirmsRecallPublish({ status: "draft", objective_id: "note:draft" }, "draft")).toBe(false);
  expect(confirmsRecallPublish({ status: "published", objective_id: "note:other" }, "draft")).toBe(false);
});

test("recall editor fingerprints distinguish dirty text, rubric and edit identity", () => {
  const rubric = [{ criterion_id: "core", description: "criterion" }];
  const baseline = recallEditorFingerprint("draft", "question", "answer", rubric);
  expect(recallEditorFingerprint("draft", "question", "answer", [...rubric])).toBe(baseline);
  expect(recallEditorFingerprint("draft", "question ", "answer", rubric) === baseline).toBe(false);
  expect(recallEditorFingerprint("draft", "question", "new answer", rubric) === baseline).toBe(false);
  expect(recallEditorFingerprint("draft", "question", "answer", [{ ...rubric[0], description: "new" }]) === baseline).toBe(false);
  expect(recallEditorFingerprint(null, "question", "answer", rubric) === baseline).toBe(false);
});
