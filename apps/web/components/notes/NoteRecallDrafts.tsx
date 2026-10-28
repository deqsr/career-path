"use client";

import * as React from "react";
import { CheckCircle2, Quote } from "lucide-react";
import type { NoteRecallDraft } from "@/lib/types";

const statusLabel: Record<string, string> = {
  draft: "Чернетка", published: "Опубліковано", stale: "Потрібно звірити з нотаткою",
  suspended: "Призупинено", deleted: "Видалено", deleted_source: "Джерело видалено",
};

export function NoteRecallDrafts({ drafts, busy, onEdit, onPublish }: {
  drafts: NoteRecallDraft[];
  busy: boolean;
  onEdit: (draft: NoteRecallDraft) => void;
  onPublish: (draftId: string) => void;
}) {
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  return <section className="space-y-3">
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-base font-bold text-stone-900">Питання з цієї нотатки</h3>
      <span className="text-xs text-stone-500">{drafts.length}</span>
    </div>
    {drafts.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">Чернеток ще немає.</p>}
    {drafts.map((draft) => <article key={draft.id} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="min-w-0 flex-1 whitespace-pre-wrap font-semibold leading-relaxed text-stone-900">{draft.prompt || "Текст видалено"}</h4>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${draft.status === "published"
          ? "bg-emerald-50 text-emerald-700" : draft.status === "draft"
            ? "bg-indigo-50 text-indigo-700" : "bg-amber-50 text-amber-800"}`}>
          Стан: {statusLabel[draft.status] ?? draft.status}
        </span>
      </div>
      {draft.source_excerpt && <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2.5">
        <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-indigo-800"><Quote className="h-3.5 w-3.5" /> Фрагмент джерела</p>
        <blockquote className="whitespace-pre-wrap text-xs leading-relaxed text-stone-700">{draft.source_excerpt}</blockquote>
      </div>}
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-3"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-stone-500">Еталон</p>
          <p className="whitespace-pre-wrap leading-relaxed text-stone-800">{draft.reference || "—"}</p></div>
        <div className="rounded-xl bg-stone-50 p-3"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-stone-500">Критерії</p>
          <ol className="list-inside list-decimal space-y-1 text-stone-800">{draft.rubric.map((entry) =>
            <li key={entry.criterion_id}>{entry.description}</li>)}</ol></div>
      </div>
      {(draft.status === "draft" || draft.status === "stale") && <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
        <button type="button" disabled={busy} onClick={() => { setConfirmId(null); onEdit(draft); }}
          className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">Редагувати</button>
        {draft.status === "draft" && <button type="button" disabled={busy}
          onClick={() => setConfirmId(confirmId === draft.id ? null : draft.id)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          <CheckCircle2 className="h-4 w-4" /> Підтвердити й додати в повторення
        </button>}
      </div>}
      {confirmId === draft.id && draft.status === "draft" && <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
        <p className="text-emerald-950">Перевірили питання, еталон і критерії за фрагментом нотатки? Після підтвердження питання з’явиться в повторенні.</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => { setConfirmId(null); onPublish(draft.id); }}
            className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Так, додати в повторення</button>
          <button type="button" disabled={busy} onClick={() => setConfirmId(null)}
            className="rounded-lg px-3 py-2 font-semibold text-stone-600 hover:bg-white">Повернутися</button>
        </div>
      </div>}
    </article>)}
  </section>;
}
