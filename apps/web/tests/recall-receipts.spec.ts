import type { NoteRecallDraft } from "../lib/types";
import { collectStudyQuestions, serializeStudySheet, studySourceRevision } from "../components/notes/NoteRecallStudySheet";
import { expect, test } from "@playwright/test";
import { confirmsRecallSave, confirmsRecallPublish, recallEditorFingerprint } from "../components/notes/recallReceipts";

test("save and publish receipts confirm only the submitted question", () => {
  const snapshot = { noteId: "note", sourceRevision: "a".repeat(64), editing: null, prompt: "question", reference: "answer",
    rubric: [{ criterion_id: "core", description: "criterion" }] };
  const receipt = { id: "draft", note_id: "note", source_revision: snapshot.sourceRevision, status: "draft", prompt: snapshot.prompt,
    reference: snapshot.reference, rubric: snapshot.rubric };
  expect(confirmsRecallSave(receipt, snapshot)).toBe(true);
  expect(confirmsRecallSave(receipt, { ...snapshot, editing: "draft" })).toBe(true);
  expect(confirmsRecallSave(receipt, { ...snapshot, editing: "other" })).toBe(false);
  for (const changed of [{ id: "" }, { note_id: "other" }, { source_revision: "b".repeat(64) }, { source_revision: undefined }, { status: "stale" }, { prompt: "other" },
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

const studySource = { title: "Що?", content: "A\nБ 🦉", nodeId: "модуль", lessonId: null };
const studyDraft = (overrides: Partial<NoteRecallDraft> = {}): NoteRecallDraft => ({
  id: "PRIVATE_ID", note_id: "PRIVATE_NOTE_ID", source_revision: "PRIVATE_REVISION",
  prompt: "What would you check?", reference: "PRIVATE_ANSWER", status: "published",
  source_excerpt: "PRIVATE_EXCERPT", rubric: [{ criterion_id: "PRIVATE_CRITERION", description: "PRIVATE_RUBRIC" }],
  ...overrides,
});

test("study-sheet revision matches the Python note contract for Unicode, newline and null", async () => {
  // Python hashlib.sha256(json.dumps(source, sort_keys=True, ensure_ascii=False).encode()).
  const expected = "8a26c47ab31fa6ba51ead29c79a2d38f4fcaed4818ebabe777dfe5041b4d5a5a";
  expect(await studySourceRevision(studySource)).toBe(expected);
  for (const changed of [{ title: "!" }, { content: studySource.content + " " }, { nodeId: null }, { lessonId: "a" }]) {
    expect(await studySourceRevision({ ...studySource, ...changed })).not.toBe(expected);
  }
});

test("study sheet projects only valid published prompts and answers from the exact note revision", () => {
  const valid = studyDraft();
  const rows = [
    ...(["draft", "stale", "deleted_source"] as const).map(status => studyDraft({ status })),
    studyDraft({ note_id: null }), studyDraft({ note_id: "another" }), studyDraft({ source_revision: "old" }),
    studyDraft({ prompt: null }), studyDraft({ reference: " " }), studyDraft({ prompt: "x".repeat(8001) }),
    valid, studyDraft({ prompt: "duplicate should not replace the first" }),
    ...Array.from({ length: 23 }, (_, i) => studyDraft({ id: "id-" + i, prompt: "Question " + i })),
  ];
  const { questions, count } = collectStudyQuestions(rows, "PRIVATE_NOTE_ID", "PRIVATE_REVISION");
  expect(count).toBe(24);
  expect(questions).toHaveLength(20);
  expect(questions[0]).toEqual({ prompt: valid.prompt, reference: valid.reference });
  expect(questions[19].prompt).toBe("Question 18");
  expect(collectStudyQuestions(rows, "wrong note", "wrong revision")).toEqual({ questions: [], count: 0 });
});

test("question-first study sheets expose note and reference spoilers only by independent opt-ins", () => {
  const { questions } = collectStudyQuestions([studyDraft()], "PRIVATE_NOTE_ID", "PRIVATE_REVISION");
  const source = { ...studySource, title: "Public title", content: "PRIVATE_RAW_NOTE" };
  for (const english of [false, true]) {
    for (const includeNote of [false, true]) for (const includeReferences of [false, true]) {
      const sheet = serializeStudySheet(source, questions, { english, includeNote, includeReferences });
      expect(sheet).toContain("Public title");
      expect(sheet).toContain("What would you check?");
      expect(sheet.includes("PRIVATE_RAW_NOTE")).toBe(includeNote);
      expect(sheet.includes("PRIVATE_ANSWER")).toBe(includeReferences);
      expect(sheet).not.toMatch(/PRIVATE_(?:ID|NOTE_ID|REVISION|EXCERPT|CRITERION|RUBRIC)/);
    }
  }
});
