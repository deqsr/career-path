"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { CheckCircle2, Quote } from "lucide-react";
import type { NoteRecallDraft } from "@/lib/types";



export function NoteRecallDrafts({ drafts, busy, offline = false, sourceRevision, onEdit, onPublish }: {
  drafts: NoteRecallDraft[];
  busy: boolean;
  offline?: boolean;
  sourceRevision: string | null;
  onEdit: (draft: NoteRecallDraft) => void;
  onPublish: (draftId: string) => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const statusLabel: Record<string, string> = {
    draft: t("Чернетка", "Draft"), published: t("Опубліковано", "Published"), stale: t("Потрібно звірити з нотаткою", "Needs source check"),
    suspended: t("Призупинено", "Suspended"), deleted: t("Видалено", "Deleted"), deleted_source: t("Джерело видалено", "Source deleted"),
  };
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  return <section className="space-y-3">
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-base font-bold text-stone-900">{t("Питання з цієї нотатки", "Questions from this note")}</h3>
      <span className="text-xs text-stone-500">{drafts.length}</span>
    </div>
    {drafts.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">{t("Чернеток ще немає.", "No drafts yet.")}</p>}
    {drafts.map((draft) => <article key={draft.id} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="min-w-0 flex-1 whitespace-pre-wrap font-semibold leading-relaxed text-stone-900">{draft.prompt || t("Текст видалено", "Text deleted")}</h4>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${draft.status === "published"
          ? "bg-emerald-50 text-emerald-700" : draft.status === "draft"
            ? "bg-indigo-50 text-indigo-700" : "bg-amber-50 text-amber-800"}`}>
          {t("Стан:", "Status:")} {statusLabel[draft.status] ?? draft.status}
        </span>
      </div>
      {draft.source_excerpt && <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2.5">
        <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-indigo-800"><Quote className="h-3.5 w-3.5" /> {t("Фрагмент джерела", "Source excerpt")}</p>
        <blockquote className="whitespace-pre-wrap text-xs leading-relaxed text-stone-700">{draft.source_excerpt}</blockquote>
      </div>}
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-stone-500">{t("Еталон", "Reference")}</p>
          <p className="whitespace-pre-wrap leading-relaxed text-stone-800">{draft.reference || "—"}</p></div>
        <div className="rounded-xl bg-stone-50 p-3"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-stone-500">{t("Критерії", "Criteria")}</p>
          <ol className="list-inside list-decimal space-y-1 text-stone-800">{draft.rubric.map((entry) =>
            <li key={entry.criterion_id}>{entry.description}</li>)}</ol></div>
      </div>
      {draft.status === "draft" && sourceRevision && draft.source_revision !== sourceRevision && <p className="text-xs font-medium text-amber-900">{t("Чернетка належить іншій версії джерела. Перевірте та збережіть її за поточною нотаткою перед підтвердженням.", "This draft belongs to another source revision. Check and save it against the current note before confirming.")}</p>}
      {(draft.status === "draft" || draft.status === "stale") && <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
        <button type="button" disabled={busy} onClick={() => { setConfirmId(null); onEdit(draft); }}
          className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">{t("Редагувати", "Edit")}</button>
        {draft.status === "draft" && <button type="button" disabled={busy || offline || !sourceRevision || draft.source_revision !== sourceRevision}
          onClick={() => setConfirmId(confirmId === draft.id ? null : draft.id)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          <CheckCircle2 className="h-4 w-4" /> {t("Підтвердити й додати в повторення", "Confirm and add to review")}
        </button>}
      </div>}
      {confirmId === draft.id && draft.status === "draft" && sourceRevision && draft.source_revision === sourceRevision && <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
        <p className="text-emerald-950">{t("Перевірили питання, еталон і критерії за фрагментом нотатки? Після підтвердження питання з’явиться в повторенні.", "Checked the question, reference and criteria against the note excerpt? Confirm to add it to review.")}</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy || offline} onClick={() => { setConfirmId(null); onPublish(draft.id); }}
            className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{t("Так, додати в повторення", "Yes, add to reviews")}</button>
          <button type="button" disabled={busy} onClick={() => setConfirmId(null)}
            className="rounded-lg px-3 py-2 font-semibold text-stone-600 hover:bg-white">{t("Повернутися", "Back")}</button>
        </div>
      </div>}
    </article>)}
  </section>;
}
