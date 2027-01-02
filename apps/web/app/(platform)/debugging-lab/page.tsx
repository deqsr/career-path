"use client";

import { useState } from "react";
import Link from "next/link";
import { cases, makeHandoff } from "./cases";

export default function DebuggingLab() {
  const [index, setIndex] = useState(0);
  const [cause, setCause] = useState("");
  const [experiment, setExperiment] = useState("");
  const [observed, setObserved] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [status, setStatus] = useState("");
  const scenario = cases[index];
  const selectedExperiment = scenario.experiments.find((item) => item.id === experiment);
  const selectedCause = scenario.causes.find((item) => item.id === cause);
  const handoff = reviewed ? makeHandoff(scenario, cause, experiment) : null;

  function chooseCase(next: number) {
    setIndex(next);
    setCause("");
    setExperiment("");
    setObserved(false);
    setReviewed(false);
    setStatus("");
  }

  async function copy() {
    if (!handoff) return;
    try {
      await navigator.clipboard.writeText(handoff);
      setStatus("Скопійовано.");
    } catch {
      setStatus("Не вдалося скопіювати. Виділи текст вручну.");
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Python Backend · Навчальні інциденти</p>
        <h1 className="text-3xl font-bold text-stone-900 mt-2">Лабораторія налагодження з AI</h1>
        <p className="text-stone-700 mt-2">Спочатку відтвори симптом, обери гіпотезу і дискримінуючий експеримент, а потім перевір висновок. Не довіряй лише зеленому статусу або відповіді AI.</p>
        <p className="text-xs text-stone-600 mt-3">Вигадані навчальні приклади з фіксованими логами та результатами. Код не виконується, зовнішніх запитів немає, XP і майстерність не змінюються.</p>
      </header>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Навчальні випадки">
        {cases.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={index === i} onClick={() => chooseCase(i)} className={`rounded-lg border px-3 py-2 text-sm font-medium ${index === i ? "border-indigo-600 bg-indigo-600 text-white" : "border-stone-200 bg-white text-stone-700"}`}>
            {item.title}
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4 min-w-0">
          <h2 className="text-xl font-bold">1. Спостереження</h2>
          <p><strong>Симптом:</strong> {scenario.symptom}</p>
          <p><strong>Очікувано:</strong> {scenario.expected}</p>
          <p><strong>Відтворення:</strong> {scenario.setup}</p>
          <h3 className="text-sm font-semibold">Код прикладу</h3>
          <pre className="overflow-x-auto rounded-xl bg-stone-900 p-4 text-sm text-stone-100"><code>{scenario.code}</code></pre>
          <h3 className="text-sm font-semibold">Наданий лог</h3>
          <pre className="overflow-x-auto rounded-xl bg-stone-100 p-4 text-sm text-stone-800"><code>{scenario.log}</code></pre>
        </section>
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-5">
          <fieldset disabled={observed} className="space-y-2">
            <legend className="text-xl font-bold mb-2">2. Найімовірніша причина</legend>
            {scenario.causes.map((item) => (
              <label key={item.id} className="flex items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="cause" type="radio" className="mt-1 accent-indigo-600" checked={cause === item.id} onChange={() => setCause(item.id)} />
                {item.label}
              </label>
            ))}
          </fieldset>
          <fieldset disabled={observed} className="space-y-2">
            <legend className="text-xl font-bold mb-2">3. Який експеримент перевірить гіпотезу?</legend>
            {scenario.experiments.map((item) => (
              <label key={item.id} className="flex items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="experiment" type="radio" className="mt-1 accent-indigo-600" checked={experiment === item.id} onChange={() => setExperiment(item.id)} />
                {item.label}
              </label>
            ))}
          </fieldset>
          <button type="button" disabled={!cause || !experiment || observed} onClick={() => setObserved(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Показати симульований результат</button>
          {observed && selectedExperiment && (
            <div aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3 text-sm">
              <p className="font-semibold">{selectedExperiment.observation}</p>
              {!reviewed && <button type="button" onClick={() => setReviewed(true)} className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white">Зіставити з поясненням</button>}
              {reviewed && <p>{selectedExperiment.explanation}</p>}
            </div>
          )}
          {observed && <button type="button" onClick={() => chooseCase(index)} className="text-sm text-indigo-700 underline">Почати випадок заново</button>}
        </section>
      </div>
      {reviewed && selectedCause && (
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-xl font-bold">4. Висновок і регресія</h2>
          <p><strong>{cause === scenario.correctCause ? "Гіпотеза узгоджується з логом." : "Гіпотеза не пояснює весь лог."}</strong> {selectedCause.explanation}</p>
          <p><strong>{experiment === scenario.correctExperiment ? "Експеримент розрізняє ключові умови." : "Обраний експеримент недостатній."}</strong> Найбільш показовий: {scenario.experiments.find((item) => item.id === scenario.correctExperiment)?.label}.</p>
          <p><strong>Розбір:</strong> {scenario.causes.find((item) => item.id === scenario.correctCause)?.explanation}</p>
          <p><strong>Мінімальне виправлення:</strong> {scenario.fix}</p>
          <p><strong>Перевірки регресії:</strong> {scenario.regression}</p>
          <h3 className="font-semibold mt-4">Передати AI-наставнику факти, а не припущення</h3>
          <textarea readOnly aria-label="Навчальний запит" value={handoff ?? ""} rows={10} className="block w-full resize-y rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm" />
          <div className="flex items-center flex-wrap gap-4">
            <button type="button" onClick={() => void copy()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">Копіювати запит</button>
            <Link href="/mentor" className="text-indigo-700 underline text-sm">Відкрити наставника</Link>
            {index < cases.length - 1 && <button type="button" className="text-indigo-700 font-semibold text-sm" onClick={() => chooseCase(index + 1)}>Наступний випадок →</button>}
          </div>
          <p role="status" className="text-sm text-stone-600">{status}</p>
        </section>
      )}
    </div>
  );
}
