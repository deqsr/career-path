"use client";

import { Plus, Quote, X } from "lucide-react";

export type RecallCriterion = { criterion_id: string; description: string };

export function NoteRecallEditor({
  sourceExcerpt, prompt, reference, rubric, editing, busy,
  onPromptChange, onReferenceChange, onRubricChange, onSave, onCancel,
}: {
  sourceExcerpt: string;
  prompt: string;
  reference: string;
  rubric: RecallCriterion[];
  editing: boolean;
  busy: boolean;
  onPromptChange: (value: string) => void;
  onReferenceChange: (value: string) => void;
  onRubricChange: (value: RecallCriterion[]) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const updateCriterion = (index: number, description: string) => {
    onRubricChange(rubric.map((entry, position) => position === index ? { ...entry, description } : entry));
  };
  const addCriterion = () => {
    const used = new Set(rubric.map((entry) => entry.criterion_id));
    let number = 1;
    while (used.has(`criterion_${number}`)) number += 1;
    onRubricChange([...rubric, { criterion_id: `criterion_${number}`, description: "" }]);
  };
  const valid = Boolean(prompt.trim() && reference.trim() && rubric.length &&
    rubric.every((entry) => entry.description.trim()));

  return <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-sm">
    <div className="space-y-1">
      <h3 className="text-base font-bold text-stone-900">{editing ? "Редагувати чернетку" : "Створити власне питання"}</h3>
      <p className="text-xs leading-relaxed text-stone-500">Питання має перевіряти конкретну думку з нотатки. Еталон і критерії з’являться після відповіді.</p>
    </div>
    {sourceExcerpt.trim() && <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-indigo-800"><Quote className="h-3.5 w-3.5" /> Джерело в нотатці</p>
      <blockquote className="max-h-28 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-stone-700">{sourceExcerpt}</blockquote>
    </div>}
    <label className="block space-y-1.5 text-sm font-semibold text-stone-800">Питання
      <textarea value={prompt} onChange={(event) => onPromptChange(event.target.value)} maxLength={8000} rows={2}
        placeholder="Наприклад: що зміниться у списку після append(3)?"
        className="w-full resize-y rounded-xl border border-stone-300 bg-white p-3 font-normal leading-relaxed outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
    </label>
    <label className="block space-y-1.5 text-sm font-semibold text-stone-800">Еталон відповіді
      <textarea value={reference} onChange={(event) => onReferenceChange(event.target.value)} maxLength={8000} rows={3}
        placeholder="Коротка, конкретна відповідь з нотатки"
        className="w-full resize-y rounded-xl border border-stone-300 bg-white p-3 font-normal leading-relaxed outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
    </label>
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-stone-800">Критерії перевірки</h4>
        <span className="text-xs text-stone-500">{rubric.length}/5</span>
      </div>
      {rubric.map((entry, index) => <div key={entry.criterion_id} className="flex items-end gap-2">
        <label className="block flex-1 space-y-1.5 text-xs font-medium text-stone-600">
          {index === 0 ? "Що має бути у відповіді?" : `Критерій ${index + 1}`}
          <input value={entry.description} onChange={(event) => updateCriterion(index, event.target.value)} maxLength={500}
            placeholder="Один перевірюваний факт або крок"
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-normal text-stone-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
        </label>
        {rubric.length > 1 && <button type="button" aria-label={`Видалити критерій ${index + 1}`}
          onClick={() => onRubricChange(rubric.filter((_, position) => position !== index))}
          className="rounded-xl border border-stone-200 p-2.5 text-stone-500 hover:bg-stone-50"><X className="h-4 w-4" /></button>}
      </div>)}
      {rubric.length < 5 && <button type="button" onClick={addCriterion}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
        <Plus className="h-3.5 w-3.5" /> Додати критерій
      </button>}
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
      <button type="button" onClick={onSave} disabled={busy || !valid}
        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
        Зберегти чернетку
      </button>
      {editing && <button type="button" onClick={onCancel} disabled={busy}
        className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100">Скасувати</button>}
    </div>
  </section>;
}
