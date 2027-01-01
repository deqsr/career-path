"use client";

import { useState } from "react";
import Link from "next/link";
import { cases as casesUk, casesEn, makeHandoff } from "./cases";
import { useTranslation } from "@/lib/i18n";

export default function DebuggingLab() {
  const { locale } = useTranslation();
  const english = locale === "en";
  const t = (en: string, uk: string) => english ? en : uk;
  const cases = english ? casesEn : casesUk;
  const [index, setIndex] = useState(0);
  const [cause, setCause] = useState("");
  const [experiment, setExperiment] = useState("");
  const [observed, setObserved] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [status, setStatus] = useState<"" | "copied" | "error">("");
  const scenario = cases[index];
  const selectedExperiment = scenario.experiments.find((item) => item.id === experiment);
  const selectedCause = scenario.causes.find((item) => item.id === cause);
  const handoff = reviewed ? makeHandoff(scenario, cause, experiment, locale) : null;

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
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t("Python Backend · Learning incidents", "Python Backend · Навчальні інциденти")}</p>
        <h1 className="text-3xl font-bold text-stone-900 mt-2">{t("AI debugging lab", "Лабораторія налагодження з AI")}</h1>
        <p className="text-stone-700 mt-2">{t("Reproduce the symptom, choose a hypothesis and a discriminating experiment, then verify your conclusion. Do not trust a green status or an AI response alone.", "Спочатку відтвори симптом, обери гіпотезу і дискримінуючий експеримент, а потім перевір висновок. Не довіряй лише зеленому статусу або відповіді AI.")}</p>
        <p className="text-xs text-stone-600 mt-3">{t("Fictional learning examples with fixed logs and outcomes. No code execution, external requests, XP or mastery changes.", "Вигадані навчальні приклади з фіксованими логами та результатами. Код не виконується, зовнішніх запитів немає, XP і майстерність не змінюються.")}</p>
      </header>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Learning cases", "Навчальні випадки")}>
        {cases.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={index === i} onClick={() => chooseCase(i)} className={`rounded-lg border px-3 py-2 text-sm font-medium ${index === i ? "border-indigo-600 bg-indigo-600 text-white" : "border-stone-200 bg-white text-stone-700"}`}>
            {item.title}
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4 min-w-0">
          <h2 className="text-xl font-bold">{t("1. Observation", "1. Спостереження")}</h2>
          <p><strong>{t("Symptom:", "Симптом:")}</strong> {scenario.symptom}</p>
          <p><strong>{t("Expected:", "Очікувано:")}</strong> {scenario.expected}</p>
          <p><strong>{t("Reproduction:", "Відтворення:")}</strong> {scenario.setup}</p>
          <h3 className="text-sm font-semibold">{t("Example code", "Код прикладу")}</h3>
          <pre className="overflow-x-auto rounded-xl bg-stone-900 p-4 text-sm text-stone-100"><code>{scenario.code}</code></pre>
          <h3 className="text-sm font-semibold">{t("Provided log", "Наданий лог")}</h3>
          <pre className="overflow-x-auto rounded-xl bg-stone-100 p-4 text-sm text-stone-800"><code>{scenario.log}</code></pre>
        </section>
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-5">
          <fieldset disabled={observed} className="space-y-2">
            <legend className="text-xl font-bold mb-2">{t("2. Most likely cause", "2. Найімовірніша причина")}</legend>
            {scenario.causes.map((item) => (
              <label key={item.id} className="flex items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="cause" type="radio" className="mt-1 accent-indigo-600" checked={cause === item.id} onChange={() => setCause(item.id)} />
                {item.label}
              </label>
            ))}
          </fieldset>
          <fieldset disabled={observed} className="space-y-2">
            <legend className="text-xl font-bold mb-2">{t("3. Which experiment tests the hypothesis?", "3. Який експеримент перевірить гіпотезу?")}</legend>
            {scenario.experiments.map((item) => (
              <label key={item.id} className="flex items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="experiment" type="radio" className="mt-1 accent-indigo-600" checked={experiment === item.id} onChange={() => setExperiment(item.id)} />
                {item.label}
              </label>
            ))}
          </fieldset>
          <button type="button" disabled={!cause || !experiment || observed} onClick={() => setObserved(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("Show simulated outcome", "Показати симульований результат")}</button>
          {observed && selectedExperiment && (
            <div aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3 text-sm">
              <p className="font-semibold">{selectedExperiment.observation}</p>
              {!reviewed && <button type="button" onClick={() => setReviewed(true)} className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white">{t("Compare with explanation", "Зіставити з поясненням")}</button>}
              {reviewed && <p>{selectedExperiment.explanation}</p>}
            </div>
          )}
          {observed && <button type="button" onClick={() => chooseCase(index)} className="text-sm text-indigo-700 underline">{t("Restart case", "Почати випадок заново")}</button>}
        </section>
      </div>
      {reviewed && selectedCause && (
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-xl font-bold">{t("4. Conclusion and regression", "4. Висновок і регресія")}</h2>
          <p><strong>{cause === scenario.correctCause ? t("The hypothesis fits the log.", "Гіпотеза узгоджується з логом.") : t("The hypothesis does not explain the entire log.", "Гіпотеза не пояснює весь лог.")}</strong> {selectedCause.explanation}</p>
          <p><strong>{experiment === scenario.correctExperiment ? t("The experiment distinguishes the key conditions.", "Експеримент розрізняє ключові умови.") : t("The selected experiment is insufficient.", "Обраний експеримент недостатній.")}</strong> {t("Most revealing:", "Найбільш показовий:")} {scenario.experiments.find((item) => item.id === scenario.correctExperiment)?.label}.</p>
          <p><strong>{t("Explanation:", "Розбір:")}</strong> {scenario.causes.find((item) => item.id === scenario.correctCause)?.explanation}</p>
          <p><strong>{t("Minimal fix:", "Мінімальне виправлення:")}</strong> {scenario.fix}</p>
          <p><strong>{t("Regression checks:", "Перевірки регресії:")}</strong> {scenario.regression}</p>
          <h3 className="font-semibold mt-4">{t("Give the AI mentor facts, not assumptions", "Передати AI-наставнику факти, а не припущення")}</h3>
          <textarea readOnly aria-label={t("Learning prompt", "Навчальний запит")} value={handoff ?? ""} rows={10} className="block w-full resize-y rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm" />
          <div className="flex items-center flex-wrap gap-4">
            <button type="button" onClick={() => void copy()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">{t("Copy prompt", "Копіювати запит")}</button>
            <Link href="/mentor" className="text-indigo-700 underline text-sm">{t("Open mentor", "Відкрити наставника")}</Link>
            {index < cases.length - 1 && <button type="button" className="text-indigo-700 font-semibold text-sm" onClick={() => chooseCase(index + 1)}>{t("Next case →", "Наступний випадок →")}</button>}
          </div>
          <p role="status" className="text-sm text-stone-600">{status === "copied" ? t("Copied.", "Скопійовано.") : status === "error" ? t("Could not copy. Select the text manually.", "Не вдалося скопіювати. Виділи текст вручну.") : ""}</p>
        </section>
      )}
    </div>
  );
}
