"use client";

import { isNotesOffline, useNotesOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { NoteRecallDrafts } from "@/components/notes/NoteRecallDrafts";
import { NoteRecallEditor, type RecallCriterion } from "@/components/notes/NoteRecallEditor";
import { api } from "@/lib/api";
import type { NoteRecallDraft } from "@/lib/types";
import { useMentorStore } from "@/lib/store";

const emptyRubric = (): RecallCriterion[] => [{ criterion_id: "core", description: "" }];

export function NoteRecallPanel({ isOpen, onClose, noteId, noteTitle, noteContent }: {
  isOpen: boolean; onClose: () => void; noteId: string | null; noteTitle?: string;
  noteContent?: string;
}) {
  const { locale } = useTranslation();
  const offline = useNotesOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const mentor = useMentorStore();
  const hydrateMentor = useMentorStore((state) => state.hydrate);
  const [drafts, setDrafts] = React.useState<NoteRecallDraft[]>([]);
  const [loadingDrafts, setLoadingDrafts] = React.useState(false);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [loadRetry, setLoadRetry] = React.useState(0);
  const [loadedNoteId, setLoadedNoteId] = React.useState<string | null>(null);
  const [prompt, setPrompt] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [rubric, setRubric] = React.useState<RecallCriterion[]>(emptyRubric);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<string | null>(null);

  React.useEffect(() => { if (isOpen) hydrateMentor(); }, [isOpen, hydrateMentor]);
  React.useEffect(() => {
    if (!isOpen || !noteId) return;
    setDrafts([]);
    setLoadedNoteId(null);
    setError(null);
    setEditing(null);
    setPrompt(""); setReference(""); setRubric(emptyRubric());
  }, [isOpen, noteId]);
  React.useEffect(() => {
    if (!isOpen || !noteId) return;
    let active = true;
    if (isNotesOffline()) { setLoadFailed(true); setLoadingDrafts(false); return; }
    setLoadingDrafts(true);
    setLoadFailed(false);
    api.noteRecallDrafts(noteId).then((result) => { if (active) { setDrafts(result.drafts); setLoadedNoteId(noteId); } })
      .catch(() => { if (active) setLoadFailed(true); })
      .finally(() => { if (active) setLoadingDrafts(false); });
    return () => { active = false; };
  }, [isOpen, noteId, loadRetry]);

  const visibleDrafts = loadedNoteId === noteId ? drafts : [];

  const save = async () => {
    if (isNotesOffline() || !noteId || !prompt.trim() || !reference.trim() ||
        !rubric.length || rubric.some((entry) => !entry.description.trim()) || busy || loadingDrafts) return;
    setBusy(true); setError(null);
    try {
      const criteria = rubric.map((entry) => ({
        criterion_id: entry.criterion_id, description: entry.description.trim(),
      }));
      const draft = editing
        ? await api.editNoteRecallDraft(editing, prompt.trim(), reference.trim(), criteria)
        : await api.createNoteRecallDraft(noteId, prompt.trim(), reference.trim(), criteria);
      setDrafts((current) => [draft, ...(loadedNoteId === noteId ? current.filter((item) => item.id !== draft.id) : [])]);
      setLoadedNoteId(noteId);
      setPrompt(""); setReference(""); setRubric(emptyRubric()); setEditing(null);
    } catch { setError(t("Збереження питання не підтверджено. Чернетка залишилася у формі; оновіть список перед повтором.", "Question save was not confirmed. Your draft remains in the form; reload the list before retrying.")); }
    finally { setBusy(false); }
  };

  const generate = async () => {
    if (isNotesOffline() || !noteId || busy) return;
    if (!mentor.apiKey.trim() || !mentor.apiBaseUrl.trim() || !mentor.model.trim()) {
      setError(t("Налаштуйте AI у параметрах наставника або створіть питання вручну.", "Configure AI in mentor settings or create a question manually."));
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
    } catch { setError(t("Створення чернеток не підтверджено. Оновіть список перед повторним AI-запитом.", "Draft generation was not confirmed. Reload the list before requesting AI again.")); }
    finally { setBusy(false); }
  };

  const publish = async (draftId: string) => {
    if (isNotesOffline() || busy) return;
    setBusy(true); setError(null);
    try {
      await api.publishNoteRecallDraft(draftId);
      setDrafts((current) => current.map((item) => item.id === draftId ? { ...item, status: "published" } : item));
    } catch { setError(t("Додавання в повторення не підтверджено. Оновіть список перед повтором.", "Adding to review was not confirmed. Reload the list before retrying.")); }
    finally { setBusy(false); }
  };

  const edit = (draft: NoteRecallDraft) => {
    setEditing(draft.id);
    setPrompt(draft.prompt || "");
    setReference(draft.reference || "");
    setRubric(draft.rubric.length ? draft.rubric.map((entry) => ({ ...entry })) : emptyRubric());
  };

  const cancelEdit = () => {
    setEditing(null); setPrompt(""); setReference(""); setRubric(emptyRubric());
  };

  return <Modal isOpen={isOpen} onClose={onClose} title={t("Питання для активного пригадування", "Active recall questions")}>
    <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1 text-sm">
      <p className="text-stone-600"><strong className="text-stone-900">{noteTitle || t("Нотатка", "Note")}</strong>: {t("перевірте джерело, питання, еталон і критерії перед додаванням у повторення.", "check the source, question, reference and criteria before adding to reviews.")}</p>
      {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">{t("Немає з’єднання. Чернетку можна редагувати; збереження, AI та додавання в повторення потребують зв’язку.", "No connection. You can edit your draft; saving, AI and adding to reviews need connectivity.")}</p>}
      {loadFailed && <p role="alert" className="text-amber-900">{t("Список питань не завантажено.", "Question list not loaded.")}</p>}
      <button type="button" disabled={offline || busy || loadingDrafts} onClick={() => { if (!isNotesOffline()) setLoadRetry(value => value + 1); }} className="text-indigo-700 underline disabled:opacity-50">{t("Оновити список", "Reload list")}</button>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      <button type="button" onClick={generate} disabled={busy || loadingDrafts || offline || !noteId}
        className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50">
        {busy ? t("Зачекайте…", "Please wait…") : t("Запропонувати 3 чернетки з AI", "Suggest 3 drafts with AI")}
      </button>
      <NoteRecallEditor sourceExcerpt={(noteContent || "").slice(0, 500)} prompt={prompt}
        reference={reference} rubric={rubric} editing={Boolean(editing)} busy={busy || loadingDrafts} offline={offline}
        onPromptChange={setPrompt} onReferenceChange={setReference} onRubricChange={setRubric}
        onSave={save} onCancel={cancelEdit} />
      {loadedNoteId === noteId && <NoteRecallDrafts drafts={visibleDrafts} busy={busy || loadingDrafts} offline={offline} onEdit={edit} onPublish={publish} />}
    </div>
  </Modal>;
}
