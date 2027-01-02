"use client";

import { useState } from "react";
import Link from "next/link";
import { checklist, examples, makePrompts, type Brief, type TaskKind } from "./workflow";

const kinds: { value: TaskKind; label: string }[] = [
  { value: "feature", label: "Нова функція" },
  { value: "bug", label: "Виправлення помилки" },
  { value: "refactor", label: "Рефакторинг" },
];
const fields = [
  ["goal", "Що має змінитися?", "Одна конкретна ціль"],
  ["context", "Що вже відомо?", "Компонент, спостереження або наявна поведінка"],
  ["boundaries", "Що не можна змінювати?", "Наприклад, API або збережені дані"],
  ["acceptance", "Як перевірити результат?", "Конкретна дія та очікуваний результат"],
] as const;
const initial: Brief = { kind: "feature", goal: "", context: "", boundaries: "", acceptance: "" };

export default function AiWorkbenchPage() {
  const [brief, setBrief] = useState<Brief>(initial);
  const [checks, setChecks] = useState<string[]>([]);
  const [evidence, setEvidence] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const prompts = makePrompts(brief);

  function update(next: Brief) {
    setBrief(next);
    setChecks([]);
    setEvidence("");
    setCopyStatus("");
  }

  async function copy(text: string, title: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("Скопійовано: " + title);
    } catch {
      setCopyStatus("Буфер обміну недоступний. Виділіть текст запиту та скопіюйте вручну.");
    }
  }

  return (
    <main className="max-w-5xl mx-auto space-y-6">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Розробка з AI · Практика</span>
        <h1 className="text-3xl font-bold text-stone-900 mt-2">Майстерня AI-розробника</h1>
        <p className="text-stone-700 mt-2 max-w-2xl">Перетвори нечітку ідею на задачу, сформуй запити для AI та самостійно перевір зміни. Не приймай код, якого не розумієш.</p>
        <p className="text-sm text-stone-600 mt-3">Це локальний шаблон, а не відповідь AI. Дані не надсилаються автоматично й не впливають на оцінку знань. Не вводь паролі, ключі або приватні дані.</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
          <h2 className="text-xl font-bold">Сформулюй задачу</h2>
          <label className="block text-sm font-medium text-stone-700">
            Тип задачі
            <select className="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-2.5" value={brief.kind} onChange={(event) => update({ ...brief, kind: event.target.value as TaskKind })}>
              {kinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
            </select>
          </label>
          <button type="button" className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => {
            if (fields.some(([key]) => brief[key].trim()) && !window.confirm("Замінити поточну задачу навчальним прикладом?")) return;
            update({ kind: brief.kind, ...examples[brief.kind] });
          }}>Заповнити навчальним прикладом</button>
          {fields.map(([key, label, placeholder]) => (
            <label key={key} className="block text-sm font-medium text-stone-700">
              {label}
              <textarea value={brief[key]} onChange={(event) => update({ ...brief, [key]: event.target.value })} placeholder={placeholder} rows={3} maxLength={2000} className="mt-1 block w-full resize-y rounded-lg border border-stone-300 p-2.5 text-sm" />
            </label>
          ))}
          <p className="text-sm text-stone-500">{fields.filter(([key]) => brief[key].trim()).length} з 4 полів заповнено. Зміна задачі скидає ручний список перевірки.</p>
        </section>
        <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
          <h2 className="text-xl font-bold">Запити для AI</h2>
          {!prompts ? <p className="rounded-lg border border-dashed border-stone-300 p-4 text-stone-600">Заповни всі чотири поля; тут зʼявляться запити для планування, реалізації та огляду.</p> :
            prompts.map((prompt) => (
              <div key={prompt.title} className="rounded-xl border border-stone-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{prompt.title}</h3>
                  <button type="button" className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700" onClick={() => void copy(prompt.text, prompt.title)}>Копіювати</button>
                </div>
                <textarea aria-label={prompt.title} readOnly value={prompt.text} rows={7} className="mt-3 block w-full resize-y rounded-lg bg-stone-50 border border-stone-200 p-2.5 text-sm" />
              </div>
            ))}
          <p role="status" className="text-sm text-indigo-700">{copyStatus}</p>
          <Link href="/mentor" className="inline-block text-sm font-semibold text-indigo-700 underline">Відкрити AI-наставника</Link>
        </section>
      </div>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Після отримання коду: перевір сам</h2>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold">{checks.length} / {checklist.length} відмічено вручну</span>
        </div>
        <p className="text-sm text-stone-600">Позначай лише те, що справді перевірив. Це самооцінка, не автоматична верифікація.</p>
        <div className="grid gap-2">
          {checklist.map(([id, label]) => (
            <label key={id} className="flex items-start gap-3 rounded-lg bg-stone-50 p-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-indigo-600" disabled={!prompts} checked={checks.includes(id)} onChange={(event) => setChecks((previous) => event.target.checked ? [...previous, id] : previous.filter((value) => value !== id))} />
              {label}
            </label>
          ))}
        </div>
        <label className="block text-sm font-medium text-stone-700">Запиши фактичні спостереження
          <textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} disabled={!prompts} placeholder="Який крок виконав, що побачив, що ще не перевірив?" maxLength={4000} rows={4} className="mt-1 block w-full rounded-lg border border-stone-300 p-3 disabled:bg-stone-50" />
        </label>
        {prompts && <button type="button" onClick={() => void copy(
          prompts[2].text + "\n\nМої ручні перевірки:\n" + checklist.map(([id, label]) => (checks.includes(id) ? "[x] " : "[ ] ") + label).join("\n") + "\n\nСпостереження:\n" + (evidence.trim() || "Не записані"), "Огляд і спостереження"
        )} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Копіювати огляд зі спостереженнями</button>}
        <p className="text-xs text-stone-500">Дані залишаються на цій сторінці до її закриття. Скопіюй матеріали, якщо хочеш їх зберегти.</p>
      </section>
    </main>
  );
}
