"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import type { NoteRecallDraft } from "@/lib/types";
import { useMentorStore } from "@/lib/store";

const criterion = (description: string) => [{ criterion_id: "core", description }];
const statusLabel: Record<string, string> = {
  draft: "Чернетка", published: "Опубліковано", stale: "Потрібно звірити з нотаткою",
  suspended: "Призупинено", deleted: "Видалено",
};

export function NoteRecallPanel({ isOpen, onClose, noteId, noteTitle }: {
  isOpen: boolean; onClose: () => void; noteId: string | null; noteTitle?: string;
}) {
  const mentor = useMentorStore();
  const hydrateMentor = useMentorStore((state) => state.hydrate);
  const [drafts, setDrafts] = React.useState<NoteRecallDraft[]>([]);
  const [loadedNoteId, setLoadedNoteId] = React.useState<string | null>(null);
  const [prompt, setPrompt] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [rule, setRule] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<string | null>(null);

  React.useEffect(() => { if (isOpen) hydrateMentor(); }, [isOpen, hydrateMentor]);
  React.useEffect(() => {
    if (!isOpen || !noteId) return;
    let active = true;
    setDrafts([]);
    setLoadedNoteId(null);
    setError(null);
    setEditing(null);
    setPrompt(""); setReference(""); setRule("");
    api.noteRecallDrafts(noteId).then((result) => { if (active) { setDrafts(result.drafts); setLoadedNoteId(noteId); } })
      .catch((failure) => { if (active) setError(failure instanceof Error ? failure.message : "Не вдалося завантажити питання."); });
    return () => { active = false; };
  }, [isOpen, noteId]);

  const visibleDrafts = loadedNoteId === noteId ? drafts : [];

  const save = async () => {
    if (!noteId || !prompt.trim() || !reference.trim() || !rule.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      const draft = editing
        ? await api.editNoteRecallDraft(editing, prompt.trim(), reference.trim(), criterion(rule.trim()))
        : await api.createNoteRecallDraft(noteId, prompt.trim(), reference.trim(), criterion(rule.trim()));
      setDrafts((current) => [draft, ...(loadedNoteId === noteId ? current.filter((item) => item.id !== draft.id) : [])]);
      setLoadedNoteId(noteId);
      setPrompt(""); setReference(""); setRule(""); setEditing(null);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося зберегти питання."); }
    finally { setBusy(false); }
  };

  const generate = async () => {
    if (!noteId || busy) return;
    if (!mentor.apiKey.trim() || !mentor.apiBaseUrl.trim() || !mentor.model.trim()) {
      setError("Налаштуйте AI у параметрах наставника або створіть питання вручну.");
      return;
    }
    setBusy(true); setError(null);
    try {
      const result = await api.generateNoteRecallDrafts(noteId, {
        api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
        fallback_models: mentor.fallbacks.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 1),
      });
      setDrafts((current) => [...result.drafts, ...(loadedNoteId === noteId ? current : [])]);
      setLoadedNoteId(noteId);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося створити чернетки."); }
    finally { setBusy(false); }
  };

  const publish = async (draftId: string) => {
    setBusy(true); setError(null);
    try {
      await api.publishNoteRecallDraft(draftId);
      setDrafts((current) => current.map((item) => item.id === draftId ? { ...item, status: "published" } : item));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося опублікувати питання."); }
    finally { setBusy(false); }
  };

  return <Modal isOpen={isOpen} onClose={onClose} title="Питання для активного пригадування">
    <div className="max-h-[75vh] space-y-5 overflow-y-auto text-sm">
      <p className="text-stone-600">{noteTitle || "Нотатка"}: перевірте питання, еталон і критерій перед додаванням у повторення.</p>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      <button type="button" onClick={generate} disabled={busy || !noteId}
        className="rounded-lg border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
        {busy ? "Зачекайте…" : "Запропонувати 3 чернетки з AI"}
      </button>
      <section className="space-y-3 rounded-xl border border-stone-200 p-4">
        <h3 className="font-bold">{editing ? "Редагувати чернетку" : "Створити вручну"}</h3>
        <label className="block">Питання<textarea value={prompt} onChange={(event) => setPrompt(event.target.value)}
          maxLength={8000} rows={2} className="mt-1 w-full rounded-lg border p-2" /></label>
        <label className="block">Еталон відповіді<textarea value={reference} onChange={(event) => setReference(event.target.value)}
          maxLength={8000} rows={2} className="mt-1 w-full rounded-lg border p-2" /></label>
        <label className="block">Що має бути у відповіді?<input value={rule} onChange={(event) => setRule(event.target.value)}
          maxLength={500} className="mt-1 w-full rounded-lg border p-2" /></label>
        <button type="button" onClick={save} disabled={busy || !prompt.trim() || !reference.trim() || !rule.trim()}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Зберегти чернетку</button>
      </section>
      <section className="space-y-3">
        <h3 className="font-bold">Питання з цієї нотатки</h3>
        {visibleDrafts.length === 0 && <p className="text-stone-500">Чернеток ще немає.</p>}
        {visibleDrafts.map((draft) => <article key={draft.id} className="space-y-2 rounded-xl border border-stone-200 p-4">
          <p className="font-semibold">{draft.prompt || "Текст видалено"}</p>
          <p className="text-stone-700">Еталон: {draft.reference || "—"}</p>
          <p className="text-stone-600">Критерії: {draft.rubric.map((entry) => entry.description).join("; ") || "—"}</p>
          <p className="text-xs text-stone-500">Стан: {statusLabel[draft.status] ?? draft.status}</p>
          {(draft.status === "draft" || draft.status === "stale") && <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => {
              setEditing(draft.id); setPrompt(draft.prompt || ""); setReference(draft.reference || "");
              setRule(draft.rubric[0]?.description || "");
            }} className="rounded-lg border px-3 py-1.5">Редагувати</button>
            {draft.status === "draft" && <button type="button" disabled={busy} onClick={() => publish(draft.id)}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white">Підтвердити й додати в повторення</button>}
          </div>}
        </article>)}
      </section>
    </div>
  </Modal>;
}
