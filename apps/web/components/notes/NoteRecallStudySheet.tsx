"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession } from "@/lib/store";
import type { NoteRecallDraft } from "@/lib/types";

const QUESTION_LIMIT = 20;
const QUESTION_TEXT_LIMIT = 8000;
const NOTE_TEXT_LIMIT = 50_000;

type StudySource = { title: string; content: string; nodeId: string | null; lessonId: string | null };
type PublishedQuestion = { prompt: string; reference: string };

// Matches the backend note_revision contract (sorted keys, UTF-8 JSON with
// default separators). Fail closed when the locally loaded note is not the
// same source revision as the server-confirmed published questions.
export async function studySourceRevision(source: StudySource): Promise<string> {
  const canonical = `{"content": ${JSON.stringify(source.content)}, "lesson_id": ${JSON.stringify(source.lessonId)}, "node_id": ${JSON.stringify(source.nodeId)}, "title": ${JSON.stringify(source.title)}}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function collectStudyQuestions(drafts: readonly NoteRecallDraft[], noteId: string, revision: string) {
  let count = 0;
  const questions: PublishedQuestion[] = [];
  const ids = new Set<string>();
  for (const draft of drafts) {
    if (draft.status !== "published" || draft.note_id !== noteId || draft.source_revision !== revision ||
        typeof draft.id !== "string" || ids.has(draft.id) ||
        typeof draft.prompt !== "string" || !draft.prompt.trim() || draft.prompt.length > QUESTION_TEXT_LIMIT ||
        typeof draft.reference !== "string" || !draft.reference.trim() || draft.reference.length > QUESTION_TEXT_LIMIT) continue;
    ids.add(draft.id);
    count++;
    if (questions.length < QUESTION_LIMIT) questions.push({ prompt: draft.prompt, reference: draft.reference });
  }
  return { questions, count };
}

export function serializeStudySheet(source: StudySource, questions: readonly PublishedQuestion[], options: {
  includeNote: boolean;
  includeReferences: boolean;
  english: boolean;
}): string {
  const t = (uk: string, en: string) => options.english ? en : uk;
  const title = (source.title.replace(/\s+/gu, " ").trim() || t("Нотатка", "Note")).replace(/[\\`*_{}\[\]<>()#+.!|]/g, "\\$&");
  const parts = [`# ${t("Аркуш для пригадування", "Recall study sheet")} — ${title}`,
    `## ${t("Питання", "Questions")}`,
    ...questions.map((question, index) => `### ${index + 1}\n\n${question.prompt}`)];
  if (options.includeNote) parts.push(`## ${t("Збережена нотатка (спойлери)", "Saved note (spoilers)")}\n\n${source.content}`);
  if (options.includeReferences) {
    parts.push(`## ${t("Еталонні відповіді (спойлери)", "Reference answers (spoilers)")}`,
      ...questions.map((question, index) => `### ${index + 1}\n\n${question.reference}`));
  }
  return parts.join("\n\n");
}

export function NoteRecallStudySheet({ noteId, noteTitle, noteContent, nodeId, lessonId, sourceRevision,
  drafts, sessionEpoch, busy }: {
  noteId: string;
  noteTitle?: string;
  noteContent?: string;
  nodeId?: string | null;
  lessonId?: string | null;
  sourceRevision: string | null;
  drafts: readonly NoteRecallDraft[];
  sessionEpoch: number;
  busy: boolean;
}) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const t = (uk: string, en: string) => english ? en : uk;
  const [includeNote, setIncludeNote] = React.useState(false);
  const [includeReferences, setIncludeReferences] = React.useState(false);
  const [notice, setNotice] = React.useState<"idle" | "download" | "failed">("idle");
  const source = React.useMemo<StudySource | null>(() =>
    typeof noteTitle === "string" && typeof noteContent === "string" && noteContent.length <= NOTE_TEXT_LIMIT
      ? { title: noteTitle, content: noteContent, nodeId: nodeId ?? null, lessonId: lessonId ?? null } : null,
    [noteTitle, noteContent, nodeId, lessonId]);
  const [confirmation, setConfirmation] = React.useState<{ source: StudySource; revision: string; matched: boolean } | null>(null);

  React.useEffect(() => {
    if (!source || !sourceRevision || !isCurrentAuthSession(sessionEpoch)) return;
    let active = true;
    const confirm = async () => {
      let matched = false;
      try { matched = await studySourceRevision(source) === sourceRevision; } catch { /* no unverified source exports */ }
      if (active && isCurrentAuthSession(sessionEpoch)) setConfirmation({ source, revision: sourceRevision, matched });
    };
    void confirm();
    return () => { active = false; };
  }, [source, sourceRevision, sessionEpoch]);

  const current = confirmation !== null && confirmation.source === source && confirmation.revision === sourceRevision;
  const matched = current && confirmation.matched;
  const { questions, count } = React.useMemo(() => sourceRevision
    ? collectStudyQuestions(drafts, noteId, sourceRevision) : { questions: [], count: 0 },
    [drafts, noteId, sourceRevision]);
  const markdown = matched && source && questions.length
    ? serializeStudySheet(source, questions, { includeNote, includeReferences, english }) : "";

  function download() {
    if (!markdown || busy || !matched || !isCurrentAuthSession(sessionEpoch)) return;
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "career-path-recall-study-sheet.md";
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
      setNotice("download");
    } catch { setNotice("failed"); }
    finally { if (url) { const objectUrl = url; window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000); } }
  }

  return (
    <details className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <summary className="cursor-pointer font-semibold text-stone-800">{t("Аркуш для самоперевірки", "Recall study sheet")}</summary>
      <div className="mt-3 space-y-3 text-xs">
        <p className="text-stone-600">{t("Пригадуй без підказок. Файл містить лише підтверджені питання поточної збереженої версії нотатки. Чернетки, застарілі питання та незбережені правки виключено. Це не оцінка знань.", "Practice from memory. The file uses only published questions for this confirmed saved note revision. Drafts, stale questions and unconfirmed edits are excluded. This does not record mastery.")}</p>
        {!source || !sourceRevision ? <p role="status" className="text-amber-900">{t("Спочатку підтвердьте збереження нотатки та завантажте список питань.", "Confirm the saved note and load its question list first.")}</p>
          : !current ? <p role="status">{t("Перевіряємо відповідність локального джерела…", "Checking the local source revision…")}</p>
          : !matched ? <p role="status" className="text-amber-900">{t("Версію джерела не підтверджено. Оновіть нотатку та список питань.", "Source revision not confirmed. Refresh the note and question list.")}</p>
          : questions.length === 0 ? <p role="status">{t("Для цієї версії немає підтверджених питань.", "No published questions for this revision.")}</p>
          : <>
            <p className="font-medium">{t("Питань у файлі:", "Questions in file:")} {questions.length} / {count}</p>
            {count > QUESTION_LIMIT && <p>{t("Включено перші 20 зі списку.", "The first 20 from the list are included.")}</p>}
            <label className="flex items-center gap-2"><input type="checkbox" checked={includeNote} disabled={busy}
              onChange={event => { setIncludeNote(event.target.checked); setNotice("idle"); }} />
              {t("Додати збережену нотатку в кінці (може містити відповіді)", "Append the saved note (may reveal answers)")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={includeReferences} disabled={busy}
              onChange={event => { setIncludeReferences(event.target.checked); setNotice("idle"); }} />
              {t("Додати еталонні відповіді в кінці (спойлери)", "Append reference answers (spoilers)")}</label>
            <label className="block space-y-1">
              <span className="font-medium">{t("Точний текст файлу", "Exact file preview")}</span>
              <textarea readOnly value={markdown} rows={8} className="block w-full rounded-lg border border-stone-300 bg-white p-2 font-mono" />
            </label>
            <p className="text-stone-600">{t("Локальне завантаження без API чи ШІ. Перевірте секрети та посилання перед поширенням.", "Local download without API or AI calls. Review secrets and links before sharing.")}</p>
            <Button type="button" size="sm" disabled={busy || !markdown} onClick={download}>{t("Завантажити аркуш .md", "Download study sheet .md")}</Button>
            {notice === "download" && <p role="status">{t("Файл передано браузеру для завантаження.", "File handed to the browser for download.")}</p>}
            {notice === "failed" && <p role="alert" className="text-rose-700">{t("Не вдалося почати завантаження. Скопіюйте текст із перегляду.", "Could not start download. Copy the text from the preview.")}</p>}
          </>}
      </div>
    </details>
  );
}
