"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession } from "@/lib/store";
import type { NoteDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";

const MAX_SELECTED = 30;

export function serializeSelectedNotes(notes: readonly Pick<NoteDetail, "title" | "content_markdown">[]): string {
  return notes.map(note => {
    const heading = (note.title.replace(/\s+/gu, " ").trim() || "Untitled").replace(/[\\`*_{}\[\]<>()#+.!|]/g, "\\$&");
    return `# ${heading}\n\n${note.content_markdown}`;
  }).join("\n\n---\n\n");
}

// Selection is tied to the exact loaded snapshot; changed, missing and dirty notes
// require a fresh explicit selection. No note body is copied into storage.
function confirmedSelection(
  selection: ReadonlyMap<string, NoteDetail>, notes: readonly NoteDetail[], excludedId: string | null,
): NoteDetail[] {
  return notes.filter(note => {
    const snapshot = selection.get(note.id);
    return note.id !== excludedId && snapshot && note.title === snapshot.title &&
      note.content_markdown === snapshot.content_markdown && note.updated_at === snapshot.updated_at;
  });
}

export function NoteSelectedBundle({ notes, excludedId, sessionEpoch, busy }: {
  notes: readonly NoteDetail[];
  excludedId: string | null;
  sessionEpoch: number;
  busy: boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [selection, setSelection] = React.useState<ReadonlyMap<string, NoteDetail>>(() => new Map());
  const [notice, setNotice] = React.useState<"idle" | "download" | "failed">("idle");
  const selected = React.useMemo(() => confirmedSelection(selection, notes, excludedId), [selection, notes, excludedId]);
  const selectedIds = new Set(selected.map(note => note.id));
  const markdown = React.useMemo(() => serializeSelectedNotes(selected), [selected]);

  React.useEffect(() => {
    setSelection(previous => {
      const valid = confirmedSelection(previous, notes, excludedId);
      return valid.length === previous.size ? previous : new Map(valid.map(note => [note.id, note]));
    });
  }, [notes, excludedId]);

  function toggle(note: NoteDetail, checked: boolean) {
    if (!isCurrentAuthSession(sessionEpoch) || busy || note.id === excludedId) return;
    setNotice("idle");
    setSelection(previous => {
      const current = new Map(confirmedSelection(previous, notes, excludedId).map(item => [item.id, item]));
      if (checked && current.size < MAX_SELECTED) current.set(note.id, note);
      else if (!checked) current.delete(note.id);
      return current;
    });
  }

  function download() {
    if (!isCurrentAuthSession(sessionEpoch) || busy || !selected.length || selected.length > MAX_SELECTED) return;
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "career-path-selected-notes.md";
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
      setNotice("download");
    } catch {
      setNotice("failed");
    } finally {
      if (url) { const objectUrl = url; window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000); }
    }
  }

  return (
    <details className="rounded-xl border border-stone-200 bg-stone-50 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-stone-800">{t("Експорт обраних нотаток", "Export selected notes")}</summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-stone-600">{t("Обирайте лише потрібні з уже завантажених збережених нотаток. Змінені або видалені нотатки потрібно вибрати повторно. Для новіших даних оновіть список вручну.", "Choose only the saved snapshots you need from the already loaded list. Changed or removed notes require a new selection. Refresh the list manually for newer data.")}</p>
        {excludedId && <p className="text-xs text-amber-800">{t("Поточну нотатку з непідтвердженими змінами виключено. Окремий експорт у редакторі доступний для чернеток.", "The current note with unconfirmed edits is excluded. Use the editor's individual export for drafts.")}</p>}
        <fieldset disabled={busy} className="max-h-52 space-y-1 overflow-auto rounded-md border border-stone-200 bg-white p-2">
          <legend className="px-1 text-xs font-medium text-stone-700">{t("Збережені нотатки", "Saved notes")}</legend>
          {notes.length === 0 && <p className="text-xs text-stone-500">{t("Немає завантажених нотаток.", "No loaded notes.")}</p>}
          {notes.map(note => {
            const checked = selectedIds.has(note.id);
            const excluded = note.id === excludedId;
            return (
              <label key={note.id} className="flex min-h-10 items-center gap-2 rounded-md px-1 text-xs">
                <input type="checkbox" checked={checked} disabled={excluded || (!checked && selected.length >= MAX_SELECTED)}
                  onChange={event => toggle(note, event.target.checked)} />
                <span className="min-w-0 break-words">{note.title || t("Без назви", "Untitled")}
                  {!Number.isNaN(Date.parse(note.updated_at)) && <span className="block text-[10px] text-stone-500">{new Date(note.updated_at).toLocaleString(locale)}</span>}
                  {excluded && <span className="block text-amber-800">{t("Виключено: зміни не підтверджено", "Excluded: edits not confirmed")}</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs font-semibold text-stone-700">{t("Обрано:", "Selected:")} {selected.length} / {MAX_SELECTED}</p>
          <Button type="button" variant="ghost" size="sm" disabled={!selection.size} onClick={() => { setSelection(new Map()); setNotice("idle"); }}>
            {t("Очистити вибір", "Clear selection")}
          </Button>
        </div>
        {selected.length > 0 && <>
          <label className="block space-y-1 text-xs text-stone-700">
            <span className="font-medium">{t("Точний текст файлу", "Exact file preview")}</span>
            <textarea readOnly value={markdown} rows={7} className="block w-full rounded-md border border-stone-300 bg-white p-2 font-mono text-xs" />
          </label>
          <p className="text-xs text-stone-600">{t("Файл містить лише назви й текст обраних нотаток, без службових даних. Перевірте секрети та посилання перед передаванням іншим. Завантаження локальне, без ШІ.", "The file contains only selected titles and text; no account metadata is added. Review secrets and links before sharing. Download is local, without AI.")}</p>
          <Button type="button" size="sm" disabled={busy} onClick={download}>{t("Завантажити один файл .md", "Download one .md file")}</Button>
        </>}
        {notice === "download" && <p role="status" className="text-xs text-stone-700">{t("Файл передано браузеру для завантаження.", "File handed to the browser for download.")}</p>}
        {notice === "failed" && <p role="alert" className="text-xs text-rose-700">{t("Не вдалося почати завантаження. Скопіюйте текст із перегляду.", "Could not start download. Copy the text from the preview.")}</p>}
      </div>
    </details>
  );
}
