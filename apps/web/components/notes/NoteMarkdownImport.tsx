"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import type { NoteDetail } from "@/lib/types";

const MAX_BYTES = 200_000;
const MAX_BODY = 50_000;
const MAX_TITLE = 200;
const MAX_DUPLICATE_SCAN = 300;
const MAX_DUPLICATE_EXAMPLES = 3;

type SavedNote = Pick<NoteDetail, "id" | "title" | "content_markdown">;

// Advisory, exact-body comparison over the already loaded saved snapshots only.
// Never request other notes, inspect unsaved editor state, or change a note.
export function findMatchingSavedNotes(body: string, notes: readonly SavedNote[]) {
  if (body.length > MAX_BODY || !body.trim()) return { checked: 0, count: 0, examples: [] as Pick<SavedNote, "id" | "title">[] };
  const checked = Math.min(notes.length, MAX_DUPLICATE_SCAN);
  let count = 0;
  const examples: Pick<SavedNote, "id" | "title">[] = [];
  for (let i = 0; i < checked; i++) {
    const note = notes[i];
    if (note.content_markdown !== body) continue;
    count += 1;
    if (examples.length < MAX_DUPLICATE_EXAMPLES) examples.push({ id: note.id, title: note.title });
  }
  return { checked, count, examples };
}

export type NoteImportDraft = { title: string; body: string };
export type NoteImportResult = "saved" | "blocked" | "unconfirmed";

// Read UTF-8 text only, before any server or AI request. Refuse rather than truncate.
export async function readNoteImport(file: File): Promise<NoteImportDraft> {
  if (!/\.(md|markdown|txt)$/i.test(file.name)) throw new Error("extension");
  if (file.size > MAX_BYTES) throw new Error("size");
  const body = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body)) throw new Error("binary");
  if (!body.trim()) throw new Error("empty");
  if (body.length > MAX_BODY) throw new Error("size");
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[\u0000-\u001f\u007f]/gu, " ").trim().slice(0, MAX_TITLE);
  return { title: title || "Imported note", body };
}

export function isValidNoteImport(draft: NoteImportDraft): boolean {
  return Boolean(draft.title.trim() && draft.title.length <= MAX_TITLE &&
    draft.body.trim() && draft.body.length <= MAX_BODY &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(draft.body));
}

export function NoteMarkdownImport({ sessionEpoch, canSave, onSave, savedNotes }: {
  sessionEpoch: number;
  canSave: boolean;
  onSave: (draft: NoteImportDraft) => Promise<NoteImportResult>;
  savedNotes: readonly SavedNote[];
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [draft, setDraft] = React.useState<NoteImportDraft | null>(null);
  const [reading, setReading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const lock = React.useRef(false);
  const id = React.useId();
  const draftBody = draft?.body ?? "";
  const duplicates = React.useMemo(() => findMatchingSavedNotes(draftBody, savedNotes), [draftBody, savedNotes]);

  async function chooseFile(file?: File) {
    if (!file || draft || lock.current || !isCurrentAuthSession(sessionEpoch)) return;
    lock.current = true;
    setReading(true);
    setStatus("");
    try {
      const text = await readNoteImport(file);
      if (isCurrentAuthSession(sessionEpoch)) setDraft(text);
    } catch (error) {
      if (!isCurrentAuthSession(sessionEpoch)) return;
      const code = error instanceof Error ? error.message : "";
      setStatus(code === "size"
        ? t("Файл завеликий: максимум 200 КБ та 50 000 символів.", "File too large: up to 200 KB and 50,000 characters.")
        : code === "empty" ? t("Файл порожній.", "The file is empty.")
          : t("Оберіть текстовий UTF-8 файл .md, .markdown або .txt.", "Choose a UTF-8 text file: .md, .markdown or .txt."));
    } finally {
      lock.current = false;
      setReading(false);
    }
  }

  async function save() {
    if (!draft || !canSave || lock.current || !isCurrentAuthSession(sessionEpoch) || !isValidNoteImport(draft)) return;
    lock.current = true;
    setSaving(true);
    setStatus("");
    try {
      const result = await onSave(draft);
      if (!isCurrentAuthSession(sessionEpoch)) return;
      if (result === "saved") {
        setDraft(null);
        setStatus(t("Створено нову нотатку. Поточний документ не змінено.", "New note created. Your current document is unchanged."));
      } else if (result === "blocked") {
        setStatus(t("Спочатку підтвердьте поточні зміни та з’єднання.", "Confirm current changes and connectivity first."));
      } else {
        setStatus(t("Створення не підтверджено. Оновіть список і перевірте його перед повтором: чернетка залишилася тут.", "Creation not confirmed. Refresh and check the note list before retrying; your preview remains here."));
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <details className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-stone-800">
        {t("Імпортувати Markdown / текст", "Import Markdown / text")}
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-stone-600">{t("Перегляд у цій вкладці без надсилання. UTF-8, до 200 КБ і 50 000 символів.", "Preview stays in this tab without sending anything. UTF-8, up to 200 KB and 50,000 characters.")}</p>
        {!draft && (
          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>{t("Виберіть файл .md, .markdown або .txt", "Choose a .md, .markdown or .txt file")}</span>
            <input type="file" accept=".md,.markdown,.txt" disabled={reading || saving}
              onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void chooseFile(file); }}
              className="block w-full min-w-0 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-indigo-700" />
          </label>
        )}
        {reading && <p role="status" className="text-xs">{t("Читання файлу…", "Reading file…")}</p>}
        {draft && <>
          <label htmlFor={`${id}-title`} className="block text-xs font-medium">{t("Назва нової нотатки", "New note title")}</label>
          <input id={`${id}-title`} value={draft.title} maxLength={MAX_TITLE} disabled={saving}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            className="w-full rounded-md border border-stone-300 bg-white p-2 text-sm" />
          <label htmlFor={`${id}-body`} className="block text-xs font-medium">{t("Текст (редагований перегляд)", "Text (editable preview)")}</label>
          <textarea id={`${id}-body`} value={draft.body} maxLength={MAX_BODY} rows={12} disabled={saving}
            onChange={(event) => setDraft({ ...draft, body: event.target.value })}
            className="w-full rounded-md border border-stone-300 bg-white p-2 font-mono text-xs" />
          <p className="text-xs text-stone-600">{draft.body.length.toLocaleString(locale)} / 50,000</p>
          {duplicates.checked > 0 && <div role="status" className="space-y-1 text-xs">
            <p className="text-stone-600">
              {t("Перевірено збережених нотаток:", "Saved notes checked:")} {duplicates.checked} / {savedNotes.length}.
              {" "}{t("Лише точний збіг тексту, без нових запитів.", "Exact text only; no additional requests.")}
            </p>
            {duplicates.count > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950 space-y-1">
              <p className="font-semibold">{t("Такий самий текст уже збережено. Збігів:", "This exact text is already saved. Matching notes:")} {duplicates.count}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {duplicates.examples.map(note => <li key={note.id} className="break-words">{note.title || t("Без назви", "Untitled")}</li>)}
              </ul>
              {duplicates.count > duplicates.examples.length && <p>{t("І ще:", "And more:")} {duplicates.count - duplicates.examples.length}</p>}
              <p>{t("Можна створити ще одну нотатку, якщо копія потрібна.", "You can still create another note if you need a copy.")}</p>
            </div>}
          </div>}
          <p className="text-xs text-stone-600">{t("Лише кнопка створення зберігає назву та текст у Career Path. Не додавайте ключі API або інші секрети.", "Only the create button saves the title and text to Career Path. Do not include API keys or other secrets.")}</p>
          {!canSave && <p className="text-xs text-amber-800">{t("Збереження потребує з’єднання та підтвердження поточної нотатки.", "Saving requires connectivity and a confirmed current note.")}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={!canSave || saving || !isValidNoteImport(draft)} onClick={() => void save()}>
              {duplicates.count > 0 ? t("Створити ще одну нотатку", "Create another note") : t("Створити нотатку", "Create note")}
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => { setDraft(null); setStatus(""); }}>
              {t("Відкинути перегляд", "Discard preview")}
            </Button>
          </div>
        </>}
        {status && <p role="status" className="text-xs text-stone-700">{status}</p>}
      </div>
    </details>
  );
}
