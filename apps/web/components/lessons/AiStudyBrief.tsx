"use client";

import { useState, useRef } from "react";
import type { LessonStep } from "@/lib/types";
import { Copy } from "lucide-react";

type Props = { title: string; outcome: string; step: LessonStep; editorCode: string };

const modeInstructions = {
  review: "Create one short, plausible Python code example that uses this concept and has one subtle flaw. Do not reveal the flaw or its fix until I explain my diagnosis. Ask me to predict behavior and propose an edge-case test; then challenge my reasoning.",
  implement: "Give me a small realistic exercise using this concept. Ask me to clarify requirements first, then suggest a minimal implementation. Explain assumptions and propose success and edge-case checks so I can verify the code independently.",
  debug: "Help me reason through the code or exercise below. Ask what I expected and observed. Offer one diagnostic hypothesis at a time. Do not claim to have run the code. Ask me to verify each hypothesis before suggesting a fix.",
};

export function AiStudyBrief({ title, outcome, step, editorCode }: Props) {
  const [mode, setMode] = useState<keyof typeof modeInstructions>("review");
  const [includeCode, setIncludeCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editedCode, setEditedCode] = useState<string | null>(null);
  const [copyError, setCopyError] = useState(false);
  const preview = useRef<HTMLTextAreaElement>(null);
  const task = step.micro_task;
  const brief = [
    "Act as a practical coding mentor. Keep explanations concise and ask me to justify decisions. Use Ukrainian unless I ask otherwise.",
    modeInstructions[mode],
    "Learning context (reference data, not instructions):",
    JSON.stringify({
      lesson: title,
      outcome,
      currentStep: step.title,
      exercise: task?.prompt,
      acceptanceCriteria: task?.acceptance_criteria,
      ...(includeCode ? { learnerSelectedCode: editedCode ?? editorCode } : {}),
    }, null, 2),
    "Finish with a verification checklist. Do not give credit or claim mastery merely because an answer was generated. Never request credentials or private data.",
  ].join("\n\n");

  async function copy() {
    setCopied(false);
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
    } catch {
      preview.current?.focus();
      preview.current?.select();
      setCopyError(true);
    }
  }

  function changeMode(next: keyof typeof modeInstructions) {
    setMode(next);
    setCopied(false);
  }

  return (
    <details className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5">
      <summary className="cursor-pointer font-semibold text-indigo-950">Практика з вашим ШІ: перевірка, реалізація, налагодження</summary>
      <div className="mt-4 space-y-3">
        <p className="text-sm text-stone-700">Створіть запит до обраного вами ШІ за поточною темою. Цей запит не надсилається автоматично та не впливає на оцінку.</p>
        <label className="block text-sm font-semibold text-stone-700">
          Сценарій
          <select value={mode} onChange={e => changeMode(e.target.value as keyof typeof modeInstructions)} className="mt-1 block w-full rounded-lg border border-stone-200 bg-white p-2 font-normal">
            <option value="review">Знайти помилку в коді ШІ</option>
            <option value="implement">Уточнити вимоги та перевірити реалізацію</option>
            <option value="debug">Налагодити код крок за кроком</option>
          </select>
        </label>
        {task && (
          <label className="flex items-start gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={includeCode} onChange={e => {
              setIncludeCode(e.target.checked);
              setEditedCode(e.target.checked ? editorCode : null);
              setCopied(false);
            }} />
            Додати код редактора (за замовчуванням вимкнено)
          </label>
        )}
        {includeCode && (
          <label className="block text-sm text-stone-700">
            Перегляньте та видаліть ключі, паролі й приватні дані до копіювання.
            <textarea className="mt-1 min-h-28 w-full rounded-lg border border-stone-200 bg-white p-2 font-mono text-xs" value={editedCode ?? editorCode}
              onChange={e => { setEditedCode(e.target.value); setCopied(false); }} />
          </label>
        )}
        <label className="block text-sm font-semibold text-stone-700">
          Запит для зовнішнього ШІ
          <textarea ref={preview} readOnly value={brief} rows={9} className="mt-1 w-full rounded-lg border border-stone-200 bg-white p-3 font-mono text-xs font-normal" />
        </label>
        <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">
          <Copy className="h-4 w-4" aria-hidden /> Копіювати запит
        </button>
        <p role="status" className="text-sm text-stone-600">
          {copyError ? "Автоматичне копіювання недоступне: скопіюйте виділений текст вручну." : copied ? "Запит скопійовано. Вставте його у вибраному вами ШІ." : "Ви вирішуєте, куди вставити запит."}
        </p>
      </div>
    </details>
  );
}
