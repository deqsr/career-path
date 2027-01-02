"use client";

import { isNotesOffline, useNotesOffline } from "@/components/notes/connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { api } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { confirmsNoteSave } from "@/components/notes/confirmNoteSave";
import { installNoteNavigationGuard } from "@/components/notes/noteNavigationGuard";
import { NoteDetail } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

import {
  MODULE_OPTIONS,
  NoteTemplate,
  stripMarkdown,
  extractNoteIcon,
  stripLeadingEmoji,
  formatFriendlyDate,
} from "@/components/notes/NoteUtils";
import { NoteMarkdownImport, isValidNoteImport, type NoteImportDraft, type NoteImportResult } from "@/components/notes/NoteMarkdownImport";
import { NoteSelectedBundle } from "@/components/notes/NoteSelectedBundle";
import { NoteMarkdownExport } from "@/components/notes/NoteMarkdownExport";
import { NoteVisualCanvas } from "@/components/notes/NoteVisualCanvas";
import { NoteTemplatesGallery } from "@/components/notes/NoteTemplatesGallery";
import { NoteEmojiPicker } from "@/components/notes/NoteEmojiPicker";
import { NoteRecallPanel } from "@/components/notes/NoteRecallPanel";
import { NoteTopicQuizPanel } from "@/components/notes/NoteTopicQuizPanel";

import {
  Search,
  Plus,
  Trash2,
  Pin,
  Brain,
  BookOpen,
  Sparkles,
  X,
  FileText,
} from "lucide-react";

export default function NotesPage() {
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const { locale } = useTranslation();
  const offline = useNotesOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const englishAlerts: Record<string, string> = { "Нотатку не збережено": "Note not saved", "Збереження не підтверджено. Чернетка залишилася у вкладці; повторіть вручну.": "Save not confirmed. Your draft remains in the tab; retry manually.", "Помилка видалення": "Delete failed", "Не вдалося видалити нотатку. Спробуйте ще раз.": "Could not delete the note. Try again." };
  const [notes, setNotes] = React.useState<NoteDetail[]>([]);
  const [selectedNoteId, setSelectedNoteId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [selectedModuleFilter, setSelectedModuleFilter] = React.useState<string>("all");
  const [onlyPinned, setOnlyPinned] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadFailed, setLoadFailed] = React.useState(false);

  // Editor State
  const [title, setTitle] = React.useState("");
  const [contentMarkdown, setContentMarkdown] = React.useState("");
  const [nodeId, setNodeId] = React.useState<string>("");
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState("");
  const [isPinned, setIsPinned] = React.useState(false);
  const [autosavePaused, setAutosavePaused] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "unsaved">("saved");

  // Modals & Popovers
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = React.useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = React.useState(false);
  const templateDialogRef = React.useRef<HTMLDivElement>(null);
  const templateTrigger = React.useRef<HTMLElement | null>(null);
  const templateTarget = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!showTemplatesModal) { templateTrigger.current?.focus(); templateTrigger.current = null; templateTarget.current = null; return; }
    const dialog = templateDialogRef.current;
    dialog?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setShowTemplatesModal(false); return; }
      if (event.key !== "Tab" || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled)"));
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    dialog?.addEventListener("keydown", onKey);
    return () => dialog?.removeEventListener("keydown", onKey);
  }, [showTemplatesModal]);

  // Owner-reviewed recall questions for the selected note.
  const [isQuizOpen, setIsQuizOpen] = React.useState(false);
  const [isRecallDraftOpen, setIsRecallDraftOpen] = React.useState(false);

  // Dialog States
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isCreating, setIsCreating] = React.useState(false);
  const createLock = React.useRef(false);
  const deleteLock = React.useRef(false);
  const listLock = React.useRef(false);
  const [alertInfo, setAlertInfo] = React.useState<{ title: string; message: string } | null>(null);

  const autoSaveTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const autoSaveRequestRef = React.useRef<Promise<void> | null>(null);
  const selectedNoteIdRef = React.useRef(selectedNoteId);
  const pauseAutosaveRef = React.useRef(false);
  const pauseEpochRef = React.useRef(0);
  const manualSaveLock = React.useRef(false);
  React.useEffect(() => { selectedNoteIdRef.current = selectedNoteId; }, [selectedNoteId]);

  const pauseAutosave = React.useCallback(() => {
    pauseEpochRef.current += 1;
    pauseAutosaveRef.current = true;
    setAutosavePaused(true);
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = null;
  }, []);
  React.useEffect(() => {
    if (isNotesOffline()) pauseAutosave();
    window.addEventListener("offline", pauseAutosave);
    return () => window.removeEventListener("offline", pauseAutosave);
  }, [pauseAutosave]);

  const currentSavedNote = notes.find((note) => note.id === selectedNoteId);
  const hasUnsavedChanges = Boolean(currentSavedNote && (
    (title || "Без назви") !== currentSavedNote.title || contentMarkdown !== currentSavedNote.content_markdown ||
    nodeId !== (currentSavedNote.node_id || "") || JSON.stringify(tags) !== JSON.stringify(currentSavedNote.tags || []) ||
    isPinned !== Boolean(currentSavedNote.is_pinned)
  ));
  // Never discard a dirty or unconfirmed editor, including the online debounce window.
  const protectDraft = Boolean(selectedNoteId && (hasUnsavedChanges || saveStatus !== "saved"));
  const editorFingerprint = JSON.stringify([selectedNoteId, title, contentMarkdown, nodeId, tags, isPinned]);
  const latestEditor = React.useRef({ fingerprint: editorFingerprint, protectDraft });
  React.useLayoutEffect(() => { latestEditor.current = { fingerprint: editorFingerprint, protectDraft }; }, [editorFingerprint, protectDraft]);
  React.useLayoutEffect(() => {
    if (!protectDraft) return;
    return installNoteNavigationGuard(
      () => latestEditor.current.protectDraft && isCurrentAuthSession(sessionEpoch),
      () => window.confirm(locale === "en"
        ? "Current note changes are not confirmed. Leave without saving? Select Cancel to stay and save or export."
        : "Зміни нотатки не підтверджено. Залишити без збереження? Натисніть «Скасувати», щоб залишитися та зберегти або експортувати."),
    );
  }, [protectDraft, sessionEpoch, locale]);
  const transitionBlocked = () => latestEditor.current.protectDraft || manualSaveLock.current || Boolean(autoSaveRequestRef.current) || Boolean(autoSaveTimerRef.current) || createLock.current || deleteLock.current || listLock.current;
  const populateEditor = React.useCallback((note: NoteDetail) => {
    setTitle(note.title || "");
    setContentMarkdown(note.content_markdown || "");
    setNodeId(note.node_id || "");
    setTags(note.tags || []);
    setIsPinned(Boolean(note.is_pinned));
    setSaveStatus("saved");
  }, []);

  const loadNotes = React.useCallback(async (refreshCurrentOnly = false): Promise<boolean> => {
    if (!isCurrentAuthSession(sessionEpoch) || isNotesOffline()) { setLoadFailed(true); setIsLoading(false); return false; }
    if (listLock.current || latestEditor.current.protectDraft || createLock.current || deleteLock.current || manualSaveLock.current || autoSaveRequestRef.current) return false;
    const requestedNoteId = selectedNoteIdRef.current;
    if (refreshCurrentOnly && !requestedNoteId) return false;
    listLock.current = true;
    const loadFingerprint = latestEditor.current.fingerprint;
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const data = await api.notes();
      if (!isCurrentAuthSession(sessionEpoch)) return false;
      if (!Array.isArray(data.notes)) throw new Error("Note list not confirmed");
      const loaded = data.notes;
      const selectedId = selectedNoteIdRef.current;
      const editorChanged = latestEditor.current.protectDraft || latestEditor.current.fingerprint !== loadFingerprint;
      if (refreshCurrentOnly) {
        // Recall recovery must not switch to a different note and lose a question
        // draft if its source was deleted, changed locally, or deselected.
        if (editorChanged || selectedId !== requestedNoteId) return false;
        const refreshed = loaded.find(note => note.id === requestedNoteId);
        if (!refreshed) return false;
        setNotes(previous => previous.map(note => note.id === requestedNoteId ? refreshed : note));
        populateEditor(refreshed);
        return true;
      }
      if (editorChanged) {
        // Preserve the active editor and its latest confirmed baseline on a stale list response.
        setNotes(previous => {
          const selected = previous.find(note => note.id === selectedId);
          if (!selected) return loaded;
          return loaded.some(note => note.id === selected.id) ? loaded.map(note => note.id === selected.id ? selected : note) : [selected, ...loaded];
        });
      } else {
        setNotes(loaded);
        const selected = loaded.find(note => note.id === selectedId) ?? loaded[0] ?? null;
        selectedNoteIdRef.current = selected?.id ?? null;
        setSelectedNoteId(selected?.id ?? null);
        if (selected) populateEditor(selected);
        else { setTitle(""); setContentMarkdown(""); setSaveStatus("saved"); }
      }
      return true;
    } catch {
      setLoadFailed(true);
      return false;
    } finally {
      listLock.current = false;
      setIsLoading(false);
    }
  }, [populateEditor, sessionEpoch]);

  React.useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Debounced Autosave effect
  React.useEffect(() => {
    if (!selectedNoteId || !isCurrentAuthSession(sessionEpoch)) return;

    const currentNote = notes.find((n) => n.id === selectedNoteId);
    if (!currentNote) return;

    const hasChanges =
      (title || "Без назви") !== currentNote.title ||
      contentMarkdown !== currentNote.content_markdown ||
      nodeId !== (currentNote.node_id || "") ||
      JSON.stringify(tags) !== JSON.stringify(currentNote.tags || []) ||
      isPinned !== Boolean(currentNote.is_pinned);

    if (!hasChanges) return;

    setSaveStatus("unsaved");
    if (isNotesOffline()) { pauseAutosave(); return; }
    if (pauseAutosaveRef.current || manualSaveLock.current) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    const epoch = pauseEpochRef.current;
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      const previous = autoSaveRequestRef.current;
      const request = (async () => {
        if (previous) await previous;
        if (!isCurrentAuthSession(sessionEpoch) || isNotesOffline() || pauseAutosaveRef.current || pauseEpochRef.current !== epoch || selectedNoteIdRef.current !== selectedNoteId) return;
        setSaveStatus("saving");
        try {
          const snapshot = {
            title: title || "Без назви",
            content_markdown: contentMarkdown,
            node_id: nodeId || null,
            tags,
            is_pinned: isPinned,
          };
          const updated = await api.updateNote(selectedNoteId, snapshot);
          if (!isCurrentAuthSession(sessionEpoch)) return;
          if (!confirmsNoteSave(updated, selectedNoteId, snapshot)) throw new Error("Note save not confirmed");
          setNotes((prev) =>
            prev.map((n) => (n.id === selectedNoteId ? { ...n, ...updated } : n))
          );
          setSaveStatus("saved");
        } catch {
          pauseAutosave();
          setSaveStatus("unsaved");
        }
      })();
      autoSaveRequestRef.current = request;
      void request.finally(() => {
        if (autoSaveRequestRef.current === request) autoSaveRequestRef.current = null;
      });
    }, 400);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    };
  }, [title, contentMarkdown, nodeId, tags, isPinned, selectedNoteId, notes, pauseAutosave, sessionEpoch]);

  const handleManualSave = React.useCallback(async () => {
    if (!isCurrentAuthSession(sessionEpoch) || !selectedNoteId || manualSaveLock.current || isNotesOffline()) return false;
    manualSaveLock.current = true;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = null;
    const pendingAutosave = autoSaveRequestRef.current;
    if (pendingAutosave) await pendingAutosave;
    if (!isCurrentAuthSession(sessionEpoch) || isNotesOffline() || selectedNoteIdRef.current !== selectedNoteId || latestEditor.current.fingerprint !== editorFingerprint) { manualSaveLock.current = false; return false; }
    const savedFingerprint = editorFingerprint;
    const epoch = pauseEpochRef.current;
    const currentNote = notes.find((note) => note.id === selectedNoteId);
    if (!pendingAutosave && saveStatus === "saved" && currentNote &&
        (title || "Без назви") === currentNote.title && contentMarkdown === currentNote.content_markdown &&
        nodeId === (currentNote.node_id || "") &&
        JSON.stringify(tags) === JSON.stringify(currentNote.tags || []) &&
        isPinned === Boolean(currentNote.is_pinned)) {
      if (!isNotesOffline() && pauseEpochRef.current === epoch) {
        pauseAutosaveRef.current = false;
        setAutosavePaused(false);
      }
      manualSaveLock.current = false;
      return latestEditor.current.fingerprint === savedFingerprint;
    }
    setSaveStatus("saving");
    try {
      const snapshot = {
        title: title || "Без назви",
        content_markdown: contentMarkdown,
        node_id: nodeId || null,
        tags,
        is_pinned: isPinned,
      };
      const updated = await api.updateNote(selectedNoteId, snapshot);
      if (!isCurrentAuthSession(sessionEpoch)) return false;
      if (!confirmsNoteSave(updated, selectedNoteId, snapshot)) throw new Error("Note save not confirmed");

      setNotes((prev) =>
        prev.map((n) => (n.id === selectedNoteId ? { ...n, ...updated } : n))
      );
      if (!isNotesOffline() && pauseEpochRef.current === epoch) {
        pauseAutosaveRef.current = false;
        setAutosavePaused(false);
      }
      setSaveStatus("saved");
      return latestEditor.current.fingerprint === savedFingerprint;
    } catch {
      pauseAutosave();
      setSaveStatus("unsaved");
      setAlertInfo({ title: "Нотатку не збережено", message: "Збереження не підтверджено. Чернетка залишилася у вкладці; повторіть вручну." });
      return false;
    } finally { manualSaveLock.current = false; }
  }, [selectedNoteId, title, contentMarkdown, nodeId, tags, isPinned, notes, saveStatus, pauseAutosave, editorFingerprint, sessionEpoch]);

  const handleSelectNote = (note: NoteDetail) => {
    if (note.id === selectedNoteId || transitionBlocked()) return;
    selectedNoteIdRef.current = note.id;
    setSelectedNoteId(note.id);
    populateEditor(note);
  };

  // Single primary create function: Creates a clean empty note
  const handleCreateNewNote = async (template?: NoteTemplate) => {
    if (!isCurrentAuthSession(sessionEpoch) || isNotesOffline() || transitionBlocked()) return;
    createLock.current = true;
    setIsCreating(true);
    const previousFingerprint = latestEditor.current.fingerprint;
    const initialTitle =
      template && template.id !== "blank"
        ? `${template.icon} ${template.title}`
        : t("📝 Нова нотатка", "📝 New note");
    const initialContent = template ? template.content : "";
    const defaultModule =
      selectedModuleFilter !== "all" ? selectedModuleFilter : "python-core";

    try {
      const created = await api.createNote({
        title: initialTitle,
        content_markdown: initialContent,
        node_id: defaultModule,
        tags:
          template && template.id !== "blank"
            ? [template.badge.toLowerCase().replace(/\s+/g, "_")]
            : ["engineering"],
        is_pinned: false,
      });

      if (!isCurrentAuthSession(sessionEpoch)) return;
      setNotes((prev) => [created, ...prev]);
      // The previous note may have been edited after the explicit create click.
      if (latestEditor.current.fingerprint !== previousFingerprint || latestEditor.current.protectDraft) return;
      selectedNoteIdRef.current = created.id;
      setSelectedNoteId(created.id);
      populateEditor(created);

      // Auto-focus on title input
      setTimeout(() => {
        if (!isCurrentAuthSession(sessionEpoch)) return;
        const titleInput = document.getElementById("note-title-input");
        if (titleInput) {
          titleInput.focus();
        }
      }, 50);
    } catch {
      setAlertInfo({ title: t("Створення не підтверджено", "Creation not confirmed"), message: t("Оновіть список нотаток перед повтором.", "Refresh the notes list before retrying.") });
    } finally { createLock.current = false; setIsCreating(false); }
  };

  // Preview is local; only the explicit confirmed create uses the Notes API.
  const handleSaveImportedNote = async (draft: NoteImportDraft): Promise<NoteImportResult> => {
    if (!isCurrentAuthSession(sessionEpoch) || isNotesOffline() || transitionBlocked() || !isValidNoteImport(draft)) return "blocked";
    createLock.current = true;
    setIsCreating(true);
    try {
      const created = await api.createNote({
        title: draft.title,
        content_markdown: draft.body,
        node_id: selectedModuleFilter !== "all" ? selectedModuleFilter : "python-core",
        tags: [],
        is_pinned: false,
      });
      if (!isCurrentAuthSession(sessionEpoch) || !created?.id) return "unconfirmed";
      setNotes(previous => [created, ...previous.filter(note => note.id !== created.id)]);
      setSearch("");
      setOnlyPinned(false);
      // Do not activate the visual canvas or its autosave: keep current editor untouched.
      return "saved";
    } catch {
      return "unconfirmed";
    } finally {
      createLock.current = false;
      setIsCreating(false);
    }
  };

  const handleSelectTemplate = (tmpl: NoteTemplate) => {
    const targetId = templateTarget.current;
    if (!targetId || targetId !== selectedNoteId || targetId !== selectedNoteIdRef.current || !isCurrentAuthSession(sessionEpoch)) {
      setShowTemplatesModal(false);
      return;
    }
    const cleanTitle = stripLeadingEmoji(title).trim();
    const defaultTitle = !cleanTitle || cleanTitle === "Нова нотатка" || cleanTitle === "New note";
    // Applying a template edits the open document, not a new note. Protect
    // existing saved AND unconfirmed text (and a meaningful blank-note title).
    const replacesContent = contentMarkdown.length > 0 && contentMarkdown !== tmpl.content;
    const resetsTitle = tmpl.id === "blank" && !defaultTitle;
    if (replacesContent || resetsTitle) {
      if (!window.confirm(t(
        "Замінити вміст або назву поточної нотатки? Якщо автозбереження активне, зміни буде збережено автоматично. Щоб зберегти стару нотатку, скасуйте дію й спочатку створіть нову.",
        "Replace the current note's content or title? If autosave is active, this change will be saved automatically. To keep this note, cancel and create a new note first.",
      ))) return;
      if (!isCurrentAuthSession(sessionEpoch) || templateTarget.current !== targetId || selectedNoteIdRef.current !== targetId) return;
    }
    if (tmpl.id === "blank") {
      setTitle(t("📝 Нова нотатка", "📝 New note"));
      setContentMarkdown("");
    } else {
      if (defaultTitle) setTitle(`${tmpl.icon} ${tmpl.title}`);
      setContentMarkdown(tmpl.content);
    }
    setShowTemplatesModal(false);
  };

  const handleDelete = (idToDelete: string) => {
    if (!isNotesOffline() && !transitionBlocked()) setDeleteTargetId(idToDelete);
  };

  const confirmDeleteAction = async () => {
    if (!isCurrentAuthSession(sessionEpoch) || !deleteTargetId || isNotesOffline() || transitionBlocked()) return;
    deleteLock.current = true;
    setIsDeleting(true);
    try {
      await api.deleteNote(deleteTargetId);
      if (!isCurrentAuthSession(sessionEpoch)) return;
      const remaining = notes.filter((n) => n.id !== deleteTargetId);
      setNotes(previous => previous.filter(note => note.id !== deleteTargetId));
      // Deleting another note must never replace the open editor.
      if (selectedNoteIdRef.current === deleteTargetId) {
        const replacement = remaining[0] ?? null;
        selectedNoteIdRef.current = replacement?.id ?? null;
        setSelectedNoteId(replacement?.id ?? null);
        if (replacement) populateEditor(replacement);
        else { setTitle(""); setContentMarkdown(""); setSaveStatus("saved"); }
      }
      setDeleteTargetId(null);
    } catch {
      setAlertInfo({
        title: "Помилка видалення",
        message: "Не вдалося видалити нотатку. Спробуйте ще раз.",
      });
    } finally {
      deleteLock.current = false;
      setIsDeleting(false);
    }
  };

  // Emoji picker handler
  const handleSelectEmoji = (newEmoji: string) => {
    const cleanTitle = stripLeadingEmoji(title);
    setTitle(`${newEmoji} ${cleanTitle}`);
  };

  // Tags management
  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = tagInput.trim().replace(/^#/, "");
      if (val && !tags.includes(val)) {
        setTags([...tags, val]);
      }
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleOpenQuiz = async () => {
    if (isNotesOffline()) return;
    const noteId = selectedNoteId;
    if (await handleManualSave() && isCurrentAuthSession(sessionEpoch) && !isNotesOffline() && selectedNoteIdRef.current === noteId) setIsQuizOpen(true);
  };

  const handleOpenRecallDraft = async () => {
    const noteId = selectedNoteId;
    if (await handleManualSave() && isCurrentAuthSession(sessionEpoch) && !isNotesOffline() && selectedNoteIdRef.current === noteId) setIsRecallDraftOpen(true);
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content_markdown.toLowerCase().includes(search.toLowerCase()) ||
      (n.tags && n.tags.some((t) => t.toLowerCase().includes(search.toLowerCase())));
    const matchesModule =
      selectedModuleFilter === "all" || n.node_id === selectedModuleFilter;
    const matchesPinned = !onlyPinned || n.is_pinned;
    return matchesSearch && matchesModule && matchesPinned;
  });

  const selectedNote = notes.find((n) => n.id === selectedNoteId);
  const currentEmoji = extractNoteIcon(title || selectedNote?.title || "");

  return (
    <div className="space-y-6 w-full min-w-0 max-w-7xl mx-auto pb-12">
      {(offline || autosavePaused || protectDraft) && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {offline ? t("Браузер повідомляє про відсутність з’єднання. Редагуйте нотатку в цій вкладці й за потреби експортуйте Markdown. Не оновлюйте сторінку. Збереження та AI-дії потребують зв’язку.", "Your browser reports no connection. Edit this note in the open tab or export Markdown. Do not reload. Saving and AI actions require connectivity.") : autosavePaused ? t("Автозбереження призупинено. Натисніть «Зберегти зараз», щоб вручну підтвердити поточну чернетку та відновити автозбереження.", "Autosave is paused. Select Save now to explicitly save the current draft and resume autosave.") : t("Зміни поточної нотатки ще не підтверджено.", "Current note edits are not yet confirmed.")}
        {protectDraft && <span className="block mt-1">{t("Збережіть поточну нотатку перед переходом до іншої.", "Save the current note before switching.")}</span>}
      </p>}
      {/* Top Header: Title, Description & Active Recall Quiz action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-3 sm:p-6 rounded-2xl border border-stone-200/80 shadow-2xs">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              {t("База знань та нотатки", "Knowledge base and notes")}
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3 text-amber-500" />
              {t("Візуальний редактор", "Visual editor")}
            </span>
          </div>
          <p className="text-stone-500 text-xs sm:text-sm leading-relaxed">
            {t("Зберігайте інженерні інсайти, рішення проблем, таблиці та блоки коду. Повторюйте матеріал через Active Recall.", "Save engineering insights, solutions, tables, and code blocks. Review material with Active Recall.")}
          </p>
          {locale === "en" && <p className="text-xs text-stone-500">Note content, template text, course names and AI-generated questions retain their source language.</p>}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <Button
            onClick={handleOpenQuiz}
            disabled={!selectedNoteId || offline || saveStatus === "saving"}
            variant="secondary"
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 border-purple-200 text-purple-700 bg-purple-50 hover:bg-purple-100 hover:border-purple-300 font-semibold text-xs sm:text-sm"
          >
            <Brain className="w-4 h-4 mr-1.5 text-purple-600" />
            {t("Квіз за всіма нотатками теми", "Quiz across topic notes")}
          </Button>
          <Button onClick={handleOpenRecallDraft} disabled={!selectedNoteId || offline || saveStatus === "saving"}
            variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-xs sm:text-sm">{t("Власне питання", "My own question")}</Button>
        </div>
      </div>

      {/* Main Workspace Layout (Sidebar Explorer + Visual Document Canvas) */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Note Explorer & Search (4 cols) */}
        <div className="min-w-0 lg:col-span-4 space-y-3">
          <Card className="p-3.5 bg-white border-stone-200 shadow-2xs space-y-3 rounded-2xl">
            {/* Explorer Header with the Single Primary t("Нова нотатка", "New note") Button */}
            <div className="flex items-center justify-between px-0.5 pb-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-stone-600 uppercase tracking-wider">
                  {t("Нотатки", "Notes")}
                </span>
                <span className="text-[11px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full font-semibold">
                  {notes.length}
                </span>
              </div>

              <Button
                size="sm"
                disabled={offline || protectDraft || isCreating || isDeleting || isLoading}
                onClick={() => handleCreateNewNote()}
                className="bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs min-h-11 h-auto whitespace-normal px-3 rounded-xl shadow-2xs transition-all"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> {t("Нова нотатка", "New note")}
              </Button>
            </div>

            <button type="button" disabled={offline || isLoading || protectDraft || isCreating || isDeleting} onClick={() => void loadNotes()} className="min-h-11 text-xs font-semibold text-indigo-700 underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Оновити список", "Refresh list")}</button>
            <NoteMarkdownImport key={sessionEpoch} sessionEpoch={sessionEpoch} savedNotes={notes}
              canSave={!offline && !protectDraft && !isCreating && !isDeleting && !isLoading}
              onSave={handleSaveImportedNote} />
            <NoteSelectedBundle key={`bundle-${sessionEpoch}`} notes={notes} sessionEpoch={sessionEpoch}
              excludedId={protectDraft ? selectedNoteId : null} busy={isLoading || isCreating || isDeleting} />
            {/* Search Input with Clear Button */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                aria-label={t("Пошук нотаток", "Search notes")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Пошук нотаток або #тегів...", "Search notes or #tags...")}
                className="min-h-11 w-full pl-9 pr-12 py-2 bg-stone-50 text-xs sm:text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-stone-900"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={t("Очистити пошук", "Clear search")}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center text-stone-400 hover:text-stone-600 focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                aria-pressed={onlyPinned}
                onClick={() => setOnlyPinned(!onlyPinned)}
                className={`min-h-11 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                  onlyPinned
                    ? "bg-amber-100 text-amber-800 border border-amber-300"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                <Pin className={`w-3 h-3 ${onlyPinned ? "fill-current" : ""}`} />
                {t("Закріплені", "Pinned")}
              </button>

              <select
                aria-label={t("Фільтр модуля", "Module filter")}
                value={selectedModuleFilter}
                onChange={(e) => setSelectedModuleFilter(e.target.value)}
                className="min-h-11 max-w-full bg-stone-100 text-stone-700 px-2.5 py-1 rounded-lg text-xs font-medium border-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">{t("Усі модулі", "All modules")} ({notes.length})</option>
                {MODULE_OPTIONS.map((m) => {
                  const count = notes.filter((n) => n.node_id === m.id).length;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          </Card>

          {/* Notes List */}
          <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1 lg:max-h-[680px]">
            {isLoading && notes.length === 0 ? <p role="status" className="p-4 text-sm text-stone-600">{t("Завантажуємо нотатки…", "Loading notes…")}</p> : loadFailed && notes.length === 0 ? <div role="alert" className="space-y-2 p-4 text-sm text-rose-800"><p>{t("Не вдалося завантажити нотатки.", "Could not load notes.")}</p><button type="button" disabled={offline} className="underline disabled:opacity-50" onClick={() => void loadNotes()}>{t("Повторити", "Retry")}</button></div> : filteredNotes.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white rounded-2xl border border-dashed border-stone-200 text-stone-500 text-xs space-y-3 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-center mx-auto text-stone-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-stone-700">{t("Нотаток не знайдено", "No notes found")}</p>
                  <p className="text-stone-400 mt-0.5">
                    {search ? t("Спробуйте змінити пошуковий запит", "Try changing your search") : t("Створіть вашу першу нотатку прямо зараз", "Create your first note now")}
                  </p>
                </div>
              </div>
            ) : (
              filteredNotes.map((n) => {
                const isSelected = n.id === selectedNoteId;
                const icon = extractNoteIcon(n.title);
                const displayTitle = stripLeadingEmoji(n.title).trim() || t("Без назви", "Untitled");
                const snippet = stripMarkdown(n.content_markdown || "");
                const moduleOption = MODULE_OPTIONS.find((m) => m.id === n.node_id);

                return (
                  <div
                    key={n.id}
                    className={`group relative w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-white border-indigo-400 shadow-sm ring-2 ring-indigo-500/10"
                        : "bg-white border-stone-200/80 hover:border-stone-300 hover:bg-stone-50/60 shadow-2xs"
                    }`}
                  >
                    <button type="button" aria-current={isSelected ? "true" : undefined} aria-label={t("Відкрити нотатку:", "Open note:") + " " + displayTitle} disabled={(!isSelected && protectDraft) || isCreating || isDeleting || isLoading} onClick={() => handleSelectNote(n)} className="absolute inset-0 z-10 rounded-2xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset disabled:cursor-not-allowed" />
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg shrink-0 leading-none">{icon}</span>
                        <h4
                          className={`text-sm font-bold truncate ${
                            isSelected ? "text-indigo-950 font-extrabold" : "text-stone-900"
                          }`}
                        >
                          {displayTitle}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {n.is_pinned && (
                          <Pin className="w-3.5 h-3.5 text-amber-500 fill-current" />
                        )}
                        <button
                          type="button"
                          disabled={offline || protectDraft || isCreating || isDeleting || isLoading}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(n.id);
                          }}
                          aria-label={t("Видалити нотатку:", "Delete note:") + " " + displayTitle}
                          className="relative z-20 min-h-11 min-w-11 flex items-center justify-center text-stone-500 hover:text-rose-600 focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                          title={t("Видалити", "Delete")}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Plaintext snippet */}
                    <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed mb-2.5 pl-6">
                      {snippet || t("Порожня нотатка...", "Empty note...")}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] pl-6">
                      <div className="flex flex-wrap items-center gap-1">
                        {moduleOption && (
                          <span
                            className={`px-1.5 py-0.5 rounded font-medium border ${moduleOption.color}`}
                          >
                            {moduleOption.label.split(". ")[1] || moduleOption.label}
                          </span>
                        )}
                        {n.tags &&
                          n.tags.slice(0, 2).map((t) => (
                            <span
                              key={t}
                              className="bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded font-medium"
                            >
                              #{t}
                            </span>
                          ))}
                      </div>

                      <span className="text-stone-400 font-medium">
                        {locale === "en" && n.updated_at ? new Date(n.updated_at).toLocaleDateString("en-US") : formatFriendlyDate(n.updated_at)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Visual Document Canvas (WYSIWYG - 8 cols) */}
        <div className="min-w-0 lg:col-span-8" inert={isDeleting}>
          {selectedNote ? (
            <Card className="bg-white border-stone-200/90 shadow-2xs rounded-2xl overflow-hidden">
              {/* Document Header (Notion-style) */}
              <div className="p-3 sm:p-8 min-w-0 space-y-4 border-b border-stone-100">
                {/* Icon & Document Title Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    {/* Clickable Emoji Picker */}
                    <div className="relative shrink-0 mt-0.5">
                      <button
                        type="button"
                        aria-expanded={isEmojiPickerOpen}
                        data-note-emoji-trigger
                        onClick={() => setIsEmojiPickerOpen(!isEmojiPickerOpen)}
                        className="min-h-11 min-w-11 text-3xl sm:text-4xl p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                        title={t("Змінити іконку", "Change icon")}
                      >
                        {currentEmoji}
                      </button>
                      <NoteEmojiPicker
                        currentEmoji={currentEmoji}
                        onSelectEmoji={handleSelectEmoji}
                        isOpen={isEmojiPickerOpen}
                        onClose={() => setIsEmojiPickerOpen(false)}
                      />
                    </div>

                    {/* Clean Document Title Input */}
                    <input
                      id="note-title-input"
                      aria-label={t("Заголовок нотатки", "Note title")}
                      type="text"
                      value={stripLeadingEmoji(title)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTitle(`${currentEmoji} ${val}`);
                      }}
                      placeholder={t("Без назви...", "Untitled...")}
                      className="min-h-11 min-w-0 text-2xl sm:text-3xl font-extrabold text-stone-900 w-full bg-transparent border-none focus-visible:ring-2 focus-visible:ring-indigo-500 placeholder-stone-300 leading-tight"
                    />
                  </div>

                  {/* Actions (Pin, Delete) */}
                  <div className="flex items-center gap-2 shrink-0">

                    <button
                      type="button"
                      aria-pressed={isPinned}
                      onClick={() => setIsPinned(!isPinned)}
                      className={`min-h-11 min-w-11 p-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        isPinned
                          ? "bg-amber-50 text-amber-600 border-amber-200"
                          : "bg-white text-stone-400 border-stone-200 hover:text-stone-700"
                      }`}
                      title={isPinned ? t("Відкріпити", "Unpin") : t("Закріпити зверху", "Pin to top")}
                    >
                      <Pin className={`w-4 h-4 ${isPinned ? "fill-current" : ""}`} />
                    </button>

                    <button
                      type="button"
                      disabled={offline || protectDraft || isCreating || isDeleting || isLoading}
                      onClick={() => handleDelete(selectedNote.id)}
                      className="min-h-11 min-w-11 p-2 rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                      title={t("Видалити нотатку", "Delete note")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metadata Row: Module Dropdown, Interactive Tags */}
                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                  {/* Module Pill */}
                  <div className="flex items-center gap-1.5 bg-stone-50 px-2.5 py-1 rounded-xl border border-stone-200 text-stone-600">
                    <BookOpen className="w-3.5 h-3.5 text-stone-400" />
                    <span className="font-medium text-stone-500">{t("Модуль:", "Module:")}</span>
                    <select
                      aria-label={t("Модуль нотатки", "Note module")}
                      value={nodeId}
                      onChange={(e) => setNodeId(e.target.value)}
                      style={{ outline: "none", boxShadow: "none" }}
                      className="min-h-11 min-w-0 max-w-full bg-transparent text-stone-800 font-semibold border-none outline-none focus:outline-none ring-0 focus:ring-0 cursor-pointer"
                    >
                      <option value="">{t("Не прив'язано", "Unlinked")}</option>
                      {MODULE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tags List & Add Input */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-100 text-indigo-700 px-2.5 py-1 rounded-lg font-medium text-xs"
                      >
                        #{t}
                        <button
                          type="button"
                          aria-label={locale === "en" ? "Remove tag " + t : "Видалити тег " + t}
                          onClick={() => handleRemoveTag(t)}
                          className="min-h-11 min-w-8 hover:text-indigo-900 text-stone-400 hover:font-bold ml-0.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      aria-label={t("Додати тег", "Add tag")}
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleAddTag}
                      placeholder={t("+ додати #тег...", "+ add #tag...")}
                      style={{ outline: "none", boxShadow: "none" }}
                      className="min-h-11 w-28 text-sm bg-stone-50 px-2.5 py-1 rounded-lg border border-stone-200 border-none outline-none focus:outline-none ring-0 focus:ring-0 placeholder-stone-400"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <p role="status" aria-atomic="true" className="text-xs text-stone-500">{saveStatus === "saving" ? t("Зберігаємо…", "Saving…") : hasUnsavedChanges || saveStatus === "unsaved" ? t("Незбережені / непідтверджені зміни", "Unsaved / unconfirmed changes") : t("Збережено", "Saved")}</p>
                  <Button size="sm" variant="secondary" className="min-h-11 h-auto whitespace-normal py-2" disabled={offline || saveStatus === "saving"} onClick={() => void handleManualSave()}>{t("Зберегти зараз", "Save now")}</Button>
                </div>
                <NoteMarkdownExport key={selectedNote.id} title={title} body={contentMarkdown} />
              </div>

              {/* Visual Block Document Canvas (WYSIWYG - Screenshot 2 Styled) */}
              <NoteVisualCanvas
                markdown={contentMarkdown}
                onChangeMarkdown={setContentMarkdown}
                onOpenTemplates={() => {
                  if (!selectedNoteId || !isCurrentAuthSession(sessionEpoch)) return;
                  templateTarget.current = selectedNoteId;
                  templateTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                  setShowTemplatesModal(true);
                }}
              />
            </Card>
          ) : (
            /* Empty Selection State */
            <div className="py-24 text-center bg-white rounded-2xl border border-stone-200/80 shadow-2xs space-y-4 max-w-xl mx-auto p-8">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto">
                <FileText className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-stone-900">
                  {t("Оберіть нотатку або створіть нову", "Select or create a note")}
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 max-w-sm mx-auto">
                  {t("Створюйте конспекти, фіксуйте рішення проблем, таблиці та закріплюйте матеріал за допомогою Active Recall.", "Make notes, record problem solutions and tables, and reinforce material with Active Recall.")}
                </p>
              </div>
              <Button
                disabled={offline || protectDraft || isCreating || isDeleting || isLoading}
                onClick={() => handleCreateNewNote()}
                className="bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs sm:text-sm"
              >
                <Plus className="w-4 h-4 mr-1.5" /> {t("Створити нотатку", "Create note")}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Templates Modal (Accessible when clicking 'Шаблони' in Visual Canvas toolbar) */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div ref={templateDialogRef} role="dialog" aria-modal="true" aria-labelledby="note-templates-title" tabIndex={-1} className="relative min-w-0 bg-white rounded-3xl max-w-4xl w-full p-3 sm:p-8 shadow-2xl border border-stone-200 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 id="note-templates-title" className="text-lg font-bold text-stone-900">
                  {t("Виберіть інженерний шаблон", "Choose an engineering template")}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t("Закрити шаблони", "Close templates")}
                onClick={() => setShowTemplatesModal(false)}
                className="min-h-11 min-w-11 p-1.5 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{t(
              "Шаблон застосовується до поточної нотатки. Щоб зберегти попередню нотатку окремо, спочатку створіть нову.",
              "Templates apply to the current note. To keep the existing note separate, create a new note first.",
            )}</p>
            <NoteTemplatesGallery onSelectTemplate={handleSelectTemplate} />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetId) && (!offline || isDeleting)}
        onClose={() => { if (!deleteLock.current) setDeleteTargetId(null); }}
        onConfirm={confirmDeleteAction}
        title={t("Видалити цю нотатку?", "Delete this note?")}
        description={t("Цю дію неможливо буде скасувати. Всі записи та пов'язані матеріали буде видалено назавжди.", "This cannot be undone. All note content and associated material will be deleted permanently.")}
        confirmText={t("Видалити назавжди", "Delete permanently")}
        cancelText={t("Скасувати", "Cancel")}
        variant="danger"
        iconType="trash"
        isLoading={isDeleting}
      />

      <NoteRecallPanel
        isOpen={isRecallDraftOpen}
        onClose={() => setIsRecallDraftOpen(false)}
        noteId={selectedNoteId}
        noteTitle={selectedNote?.title}
        noteContent={protectDraft ? undefined : selectedNote?.content_markdown}
        noteNodeId={selectedNote?.node_id}
        noteLessonId={selectedNote?.lesson_id}
        onRefreshSource={() => loadNotes(true)}
      />
      <NoteTopicQuizPanel isOpen={isQuizOpen} onClose={() => setIsQuizOpen(false)}
        nodeId={selectedNote?.node_id ?? null} lessonId={selectedNote?.lesson_id ?? null}
        topicName={MODULE_OPTIONS.find((option) => option.id === selectedNote?.node_id)?.label ?? selectedNote?.title ?? t("Нотатки", "Notes")} />

      {/* Alert Dialog */}
      <ConfirmDialog
        isOpen={Boolean(alertInfo)}
        onClose={() => setAlertInfo(null)}
        onConfirm={() => setAlertInfo(null)}
        title={alertInfo?.title ? (locale === "en" ? englishAlerts[alertInfo.title] ?? alertInfo.title : alertInfo.title) : t("Повідомлення", "Notice")}
        description={alertInfo?.message ? (locale === "en" ? englishAlerts[alertInfo.message] ?? alertInfo.message : alertInfo.message) : ""}
        confirmText={t("Зрозуміло", "Understood")}
        cancelText={t("Закрити", "Close")}
        variant="info"
        iconType="info"
      />
    </div>
  );
}
