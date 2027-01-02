"use client";

import { isNotesOffline, useNotesOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { NoteRecallDrafts } from "@/components/notes/NoteRecallDrafts";
import { NoteRecallEditor, type RecallCriterion } from "@/components/notes/NoteRecallEditor";
import { api, ApiError } from "@/lib/api";
import type { NoteRecallDraft } from "@/lib/types";
import { isCurrentAuthSession, useAuthStore, useMentorStore } from "@/lib/store";
import { confirmsRecallSave, confirmsRecallPublish, recallEditorFingerprint } from "./recallReceipts";
import { NoteAIConsent } from "./NoteAIConsent";
import { NoteSourceFinder } from "./NoteSourceFinder";
import { NoteRecallStudySheet, studySourceRevision } from "./NoteRecallStudySheet";
import { installNoteBeforeUnloadGuard } from "./noteNavigationGuard";
import { useNoteAIPreview } from "./noteAIPreview";

const emptyRubric = (): RecallCriterion[] => [{ criterion_id: "core", description: "" }];

export function NoteRecallPanel({ isOpen, onClose, noteId, noteTitle, noteContent, noteNodeId, noteLessonId, onRefreshSource }: {
  isOpen: boolean; onClose: () => void; noteId: string | null; noteTitle?: string;
  noteContent?: string; noteNodeId?: string | null; noteLessonId?: string | null;
  onRefreshSource: () => Promise<boolean>;
}) {
  const { locale } = useTranslation();
  const offline = useNotesOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const hydrateMentor = useMentorStore((state) => state.hydrate);
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const [drafts, setDrafts] = React.useState<NoteRecallDraft[]>([]);
  const [loadingDrafts, setLoadingDrafts] = React.useState(false);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [loadRetry, setLoadRetry] = React.useState(0);
  const [loadedNoteId, setLoadedNoteId] = React.useState<string | null>(null);
  const [loadedSourceRevision, setLoadedSourceRevision] = React.useState<string | null>(null);
  const source = React.useMemo(() => typeof noteTitle === "string" && typeof noteContent === "string"
    ? { title: noteTitle, content: noteContent, nodeId: noteNodeId ?? null, lessonId: noteLessonId ?? null }
    : null, [noteTitle, noteContent, noteNodeId, noteLessonId]);
  const [sourceCheck, setSourceCheck] = React.useState<{ source: typeof source; revision: string; matched: boolean } | null>(null);
  const [prompt, setPrompt] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [rubric, setRubric] = React.useState<RecallCriterion[]>(emptyRubric);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<string | null>(null);
  const gate = useNoteAIPreview(isOpen, noteId ?? "", () => api.previewNoteRecallDrafts(noteId!), preview =>
    preview.scope === "single_note" && preview.count === 3 && preview.content_limit_chars === 12000 &&
      typeof preview.source?.title === "string" && typeof preview.source?.content === "string" &&
      typeof preview.source?.truncated === "boolean");

  React.useEffect(() => { if (isOpen) hydrateMentor(); }, [isOpen, hydrateMentor]);
  const scopeRef = React.useRef<object | null>(null);
  const requestRef = React.useRef<{ scope: object; kind: "save" | "generate" | "publish" | "refresh" } | null>(null);
  const latestEditor = React.useRef("");
  const fingerprint = recallEditorFingerprint(editing, prompt, reference, rubric);
  const emptyFingerprint = recallEditorFingerprint(null, "", "", emptyRubric());
  const savedEditor = React.useRef(emptyFingerprint);
  const [notice, setNotice] = React.useState(false);
  React.useLayoutEffect(() => { latestEditor.current = fingerprint; }, [fingerprint]);
  React.useLayoutEffect(() => {
    scopeRef.current = isOpen && noteId ? {} : null;
    requestRef.current = null;
    setBusy(false);
    setLoadingDrafts(Boolean(isOpen && noteId));
    setNotice(false);
    if (!isOpen || !noteId) return;
    savedEditor.current = emptyFingerprint;
    setDrafts([]);
    setLoadedNoteId(null);
    setLoadedSourceRevision(null);
    setSourceCheck(null);
    setError(null);
    setEditing(null);
    setPrompt(""); setReference(""); setRubric(emptyRubric());
    return () => { scopeRef.current = null; requestRef.current = null; };
  }, [isOpen, noteId, sessionEpoch, emptyFingerprint]);
  React.useEffect(() => {
    if (!isOpen || !noteId) return;
    let active = true;
    const scope = scopeRef.current;
    const current = () => active && scope !== null && scopeRef.current === scope && isCurrentAuthSession(sessionEpoch);
    if (!current()) return;
    setLoadedSourceRevision(null);
    if (isNotesOffline()) { setLoadFailed(true); setLoadingDrafts(false); return; }
    setLoadingDrafts(true);
    setLoadFailed(false);
    api.noteRecallDrafts(noteId).then((result) => {
      if (!current()) return;
      if (!Array.isArray(result.drafts)) throw new Error("Recall list not confirmed");
      setDrafts(result.drafts.filter(draft => draft.note_id === noteId)); setLoadedNoteId(noteId);
      // The existing list response carries a source revision, even on older
      // clients that only consumed its drafts. Do not accept a missing receipt.
      const revision = "source_revision" in result ? result.source_revision : null;
      setLoadedSourceRevision(typeof revision === "string" && /^[0-9a-f]{64}$/.test(revision) ? revision : null);
    })
      .catch(() => { if (current()) setLoadFailed(true); })
      .finally(() => { if (current()) setLoadingDrafts(false); });
    return () => { active = false; };
  }, [isOpen, noteId, loadRetry, sessionEpoch]);

  React.useEffect(() => {
    if (!isOpen || !source || !loadedSourceRevision || loadedNoteId !== noteId || !isCurrentAuthSession(sessionEpoch)) return;
    let active = true;
    const confirm = async () => {
      let matched = false;
      try { matched = await studySourceRevision(source) === loadedSourceRevision; } catch { /* fail closed */ }
      if (active && isCurrentAuthSession(sessionEpoch)) setSourceCheck({ source, revision: loadedSourceRevision, matched });
    };
    void confirm();
    return () => { active = false; };
  }, [isOpen, source, loadedSourceRevision, loadedNoteId, noteId, sessionEpoch]);
  const checkedSource = sourceCheck !== null && sourceCheck.source === source && sourceCheck.revision === loadedSourceRevision;
  const sourceReady = loadedNoteId === noteId && !loadingDrafts && !loadFailed && checkedSource && sourceCheck.matched;
  const visibleDrafts = loadedNoteId === noteId ? drafts : [];

  const beginOperation = (kind: "save" | "generate" | "publish" | "refresh") => {
    if (!scopeRef.current || requestRef.current || !isCurrentAuthSession(sessionEpoch)) return null;
    const request = { scope: scopeRef.current, kind };
    requestRef.current = request;
    setBusy(true); setError(null); setNotice(false);
    return request;
  };
  const isCurrentOperation = (request: { scope: object }) =>
    requestRef.current === request && scopeRef.current === request.scope && isCurrentAuthSession(sessionEpoch);
  const endOperation = (request: { scope: object }) => {
    if (isCurrentOperation(request)) { requestRef.current = null; setBusy(false); }
  };

  const refreshSource = async () => {
    if (isNotesOffline() || busy || loadingDrafts) return;
    const request = beginOperation("refresh");
    if (!request) return;
    setLoadedSourceRevision(null);
    try {
      if (!await onRefreshSource()) throw new Error("Source refresh not confirmed");
      if (!isCurrentOperation(request)) return;
      setLoadingDrafts(true);
      setLoadRetry(value => value + 1);
    } catch { if (isCurrentOperation(request)) setError(t("Не вдалося оновити саме цю нотатку. Чернетка питання залишилася у формі; спробуйте ще раз.", "Could not refresh this note. Your question remains in the form; try again.")); }
    finally { endOperation(request); }
  };

  const save = async () => {
    if (isNotesOffline() || !noteId || !sourceReady || !loadedSourceRevision || !prompt.trim() || !reference.trim() ||
        !rubric.length || rubric.some((entry) => !entry.description.trim()) || busy || loadingDrafts) return;
    const request = beginOperation("save");
    if (!request) return;
    const submittedFingerprint = fingerprint;
    const snapshot = { noteId, sourceRevision: loadedSourceRevision, editing, prompt: prompt.trim(), reference: reference.trim(),
      rubric: rubric.map(entry => ({ criterion_id: entry.criterion_id, description: entry.description.trim() })) };
    try {
      const draft = editing
        ? await api.editNoteRecallDraft(editing, snapshot.prompt, snapshot.reference, snapshot.rubric, snapshot.sourceRevision)
        : await api.createNoteRecallDraft(noteId, snapshot.prompt, snapshot.reference, snapshot.rubric, snapshot.sourceRevision);
      if (!isCurrentOperation(request)) return;
      if (!confirmsRecallSave(draft, snapshot)) {
        // Manual save may have raced a note edit in another tab. Keep the form,
        // and if the exact submitted question exists under a different source,
        // remember its ID to update it instead of creating a duplicate.
        if (typeof draft?.source_revision === "string" && confirmsRecallSave(draft, { ...snapshot, sourceRevision: draft.source_revision })) {
          setDrafts(current => [draft, ...current.filter(item => item.id !== draft.id)]);
          setEditing(draft.id);
          setLoadedSourceRevision(null);
          setError(t("Сервер повернув чернетку для іншої версії джерела.", "The server returned a draft for a different source revision."));
          return;
        }
        throw new Error("Recall save not confirmed");
      }
      setDrafts((current) => [draft, ...(loadedNoteId === noteId ? current.filter((item) => item.id !== draft.id) : [])]);
      setLoadedNoteId(noteId);
      if (latestEditor.current === submittedFingerprint) {
        savedEditor.current = emptyFingerprint;
        setPrompt(""); setReference(""); setRubric(emptyRubric()); setEditing(null);
      } else {
        // The confirmed question exists already. Preserve newer edits and update
        // that draft on the next explicit save, rather than creating a duplicate.
        savedEditor.current = recallEditorFingerprint(draft.id, snapshot.prompt, snapshot.reference, snapshot.rubric);
        setEditing(draft.id);
        setNotice(true);
      }
    } catch (failure) {
      if (isCurrentOperation(request)) {
        if (failure instanceof ApiError && failure.code === "source_changed") {
          setLoadedSourceRevision(null);
          setError(t("Джерело змінилося до збереження. Чернетка залишилася у формі; оновіть нотатку й питання.", "The source changed before saving. Your draft remains in the form; refresh the note and questions."));
        } else setError(t("Збереження питання не підтверджено. Чернетка залишилася у формі; оновіть список перед повтором.", "Question save was not confirmed. Your draft remains in the form; reload the list before retrying."));
      }
    }
    finally { endOperation(request); }
  };

  const generate = async () => {
    if (isNotesOffline() || !noteId || busy || loadingDrafts || requestRef.current) return;
    const approval = gate.takeConsent();
    if (!approval) return;
    const request = beginOperation("generate");
    if (!request) return;
    try {
      const result = await api.generateNoteRecallDrafts(noteId, approval);
      if (!gate.isCurrent() || !isCurrentOperation(request)) return;
      setDrafts((current) => [...result.drafts, ...(loadedNoteId === noteId ? current : [])]);
      setLoadedNoteId(noteId);
    } catch { if (gate.isCurrent() && isCurrentOperation(request)) setError(t("Створення чернеток не підтверджено. Оновіть список і перегляньте дані знову перед повтором.", "Draft generation was not confirmed. Reload the list and preview the data again before retrying.")); }
    finally { endOperation(request); }
  };

  const publish = async (draftId: string) => {
    if (isNotesOffline() || busy || !sourceReady || !loadedSourceRevision || !visibleDrafts.some(draft =>
      draft.id === draftId && draft.note_id === noteId && draft.status === "draft" && draft.source_revision === loadedSourceRevision)) return;
    const request = beginOperation("publish");
    if (!request) return;
    try {
      const receipt = await api.publishNoteRecallDraft(draftId, loadedSourceRevision);
      if (!isCurrentOperation(request)) return;
      if (!confirmsRecallPublish(receipt, draftId)) throw new Error("Recall publish not confirmed");
      setDrafts((current) => current.map((item) => item.id === draftId ? { ...item, status: "published" } : item));
    } catch (failure) {
      if (isCurrentOperation(request)) {
        if (failure instanceof ApiError && failure.code === "source_changed") {
          setLoadedSourceRevision(null);
          setError(t("Джерело змінилося до підтвердження. Оновіть нотатку й перевірте питання ще раз.", "The source changed before confirmation. Refresh the note and check the question again."));
        } else setError(t("Додавання в повторення не підтверджено. Оновіть список перед повтором.", "Adding to review was not confirmed. Reload the list before retrying."));
      }
    }
    finally { endOperation(request); }
  };

  React.useLayoutEffect(() => {
    if (!isOpen || !noteId) return;
    const needsProtection = () => isCurrentAuthSession(sessionEpoch) &&
      (latestEditor.current !== savedEditor.current || requestRef.current?.kind === "save");
    if (needsProtection()) return installNoteBeforeUnloadGuard(needsProtection);
  }, [isOpen, noteId, sessionEpoch, fingerprint, busy]);

  const allowDiscard = () => {
    if (!isCurrentAuthSession(sessionEpoch)) return true;
    if (requestRef.current?.kind === "save") return window.confirm(t(
      "Збереження питання ще не підтверджено. Залишити форму? Перед повтором оновіть список питань.",
      "Question save is still unconfirmed. Leave the form? Reload the question list before retrying.",
    ));
    if (latestEditor.current === savedEditor.current) return true;
    return window.confirm(t("Зміни питання не збережено. Відкинути зміни?", "Question edits are unsaved. Discard these changes?"));
  };
  const close = () => { if (allowDiscard()) onClose(); };

  const edit = (draft: NoteRecallDraft) => {
    if (requestRef.current || !allowDiscard()) return;
    const nextPrompt = draft.prompt || "";
    const nextReference = draft.reference || "";
    const nextRubric = draft.rubric.length ? draft.rubric.map(entry => ({ ...entry })) : emptyRubric();
    savedEditor.current = recallEditorFingerprint(draft.id, nextPrompt, nextReference, nextRubric);
    setNotice(false);
    setEditing(draft.id);
    setPrompt(nextPrompt);
    setReference(nextReference);
    setRubric(nextRubric);
  };

  const cancelEdit = () => {
    if (requestRef.current || !allowDiscard()) return;
    savedEditor.current = emptyFingerprint;
    setNotice(false);
    setEditing(null); setPrompt(""); setReference(""); setRubric(emptyRubric());
  };

  return <Modal isOpen={isOpen} onClose={close} title={t("Питання для активного пригадування", "Active recall questions")}>
    <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1 text-sm">
      <p className="text-stone-600"><strong className="text-stone-900">{noteTitle || t("Нотатка", "Note")}</strong>: {t("перевірте джерело, питання, еталон і критерії перед додаванням у повторення.", "check the source, question, reference and criteria before adding to reviews.")}</p>
      {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">{t("Немає з’єднання. Чернетку можна редагувати; збереження, AI та додавання в повторення потребують зв’язку.", "No connection. You can edit your draft; saving, AI and adding to reviews need connectivity.")}</p>}
      {loadFailed && <p role="alert" className="text-amber-900">{t("Список питань не завантажено.", "Question list not loaded.")}</p>}
      <div className="space-y-2 rounded-xl border border-stone-200 p-3">
        <p role="status" className={sourceReady ? "text-emerald-800" : "text-amber-900"}>{sourceReady
          ? t("Підтверджено поточну збережену версію нотатки.", "Current saved note revision confirmed.")
          : loadingDrafts || (source && loadedSourceRevision && !checkedSource && !loadFailed)
            ? t("Перевіряємо версію джерела…", "Checking the source revision…")
            : t("Показана збережена нотатка не відповідає підтвердженому джерелу питань.", "The displayed saved note does not match the confirmed question source.")}</p>
        {!sourceReady && !loadingDrafts && <p className="text-xs text-stone-600">{t("Оновіть нотатку й питання, звірте нове джерело та перевірте чернетку перед збереженням. Написаний текст залишиться у формі.", "Refresh the note and questions, then check the new source and your draft before saving. Your written question stays in the form.")}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={offline || busy || loadingDrafts} onClick={() => { if (!isNotesOffline()) setLoadRetry(value => value + 1); }} className="text-indigo-700 underline disabled:opacity-50">{t("Оновити список", "Reload list")}</button>
          <button type="button" disabled={offline || busy || loadingDrafts} onClick={() => void refreshSource()} className="text-indigo-700 underline disabled:opacity-50">{t("Оновити нотатку й питання", "Refresh note and questions")}</button>
        </div>
      </div>
      {isOpen && noteId && <NoteRecallStudySheet
        key={`${sessionEpoch}:${noteId}:${loadedSourceRevision ?? "unconfirmed"}`}
        noteId={noteId} noteTitle={noteTitle} noteContent={noteContent} nodeId={noteNodeId} lessonId={noteLessonId}
        sourceRevision={loadedNoteId === noteId && !loadFailed && !loadingDrafts ? loadedSourceRevision : null}
        drafts={visibleDrafts} sessionEpoch={sessionEpoch} busy={busy || loadingDrafts} />}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">{t("Попередню версію збережено. Наступне збереження оновить це питання, а не створить нове.", "The previous version was saved. The next save updates this question rather than creating a new one.")}</p>}
      {gate.previewFailed && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">{t("Попередній перегляд не підтверджено. AI не викликано.", "Preview was not confirmed. No AI request was made.")}</p>}
      <NoteAIConsent
        scope={t("Одна поточна збережена нотатка: назва й до 12 000 символів вмісту. Запит створить до трьох чернеток.", "One selected saved note: title and up to 12,000 characters of content. The request proposes up to three drafts.") +
          (gate.preview?.source.truncated ? t(" Вміст обрізано до показаного фрагмента.", " Content is truncated to the displayed excerpt.") : "")}
        model={gate.model} fallbackModel={gate.fallbackModel} destination={gate.destination}
        previewText={gate.preview ? `Count: 3\nNote title: ${gate.preview.source.title}\nNote content:\n${gate.preview.source.content}` : null}
        previewLoading={gate.previewLoading} previewAvailable={gate.previewAvailable}
        busy={busy || loadingDrafts} offline={offline} consent={gate.consent}
        onPreview={gate.prepare} onConsent={gate.check} onSend={generate}
        sendLabel={t("Підтвердити й створити чернетки", "Consent and generate drafts")}
      />
      {isOpen && <NoteSourceFinder source={noteContent} scope={noteId ?? ""} sessionEpoch={sessionEpoch} />}
      <NoteRecallEditor sourceExcerpt={(noteContent || "").slice(0, 500)} prompt={prompt}
        reference={reference} rubric={rubric} editing={Boolean(editing)} busy={busy || loadingDrafts} offline={offline} sourceConfirmed={sourceReady}
        onPromptChange={setPrompt} onReferenceChange={setReference} onRubricChange={setRubric}
        onSave={save} onCancel={cancelEdit} />
      {loadedNoteId === noteId && <NoteRecallDrafts key={`${noteId}:${sourceReady ? loadedSourceRevision : "unconfirmed"}`} drafts={visibleDrafts}
        busy={busy || loadingDrafts} offline={offline} sourceRevision={sourceReady ? loadedSourceRevision : null} onEdit={edit} onPublish={publish} />}
    </div>
  </Modal>;
}
