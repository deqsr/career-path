"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cases as casesUk, casesEn, makeHandoff } from "./cases";
import { DebuggingAttemptComparison, type DebuggingTrial } from "./DebuggingAttemptComparison";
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
  const [previousTrial, setPreviousTrial] = useState<DebuggingTrial | null>(null);
  const [status, setStatus] = useState<"" | "copied" | "error">("");
  const scenario = cases[index];
  const selectedExperiment = scenario.experiments.find((item) => item.id === experiment);
  const selectedCause = scenario.causes.find((item) => item.id === cause);
  const handoff = reviewed ? makeHandoff(scenario, cause, experiment, locale) : null;
  const observationRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const conclusionRef = useRef<HTMLHeadingElement>(null);
  const handoffRef = useRef<HTMLTextAreaElement>(null);
  const focusAfterUpdate = useRef<"observation" | "result" | "conclusion" | null>(null);
  const copyRevision = useRef(0);

  useEffect(() => {
    const target = focusAfterUpdate.current;
    focusAfterUpdate.current = null;
    if (target === "observation") observationRef.current?.focus();
    if (target === "result") resultRef.current?.focus();
    if (target === "conclusion") conclusionRef.current?.focus();
  }, [index, observed, reviewed]);

  function resetAttempt(returnToObservation = false) {
    if (returnToObservation) focusAfterUpdate.current = "observation";
    copyRevision.current += 1;
    setCause("");
    setExperiment("");
    setObserved(false);
    setReviewed(false);
    setStatus("");
  }

  function chooseCase(next: number, returnToObservation = false) {
    setPreviousTrial(null);
    setIndex(next);
    resetAttempt(returnToObservation);
  }

  function compareAnotherAttempt() {
    if (!reviewed || !selectedCause || !selectedExperiment) return;
    setPreviousTrial({ caseId: scenario.id, causeId: cause, experimentId: experiment });
    resetAttempt(true);
  }

  async function copy() {
    if (!handoff) return;
    const revision = ++copyRevision.current;
    setStatus("");
    try {
      await navigator.clipboard.writeText(handoff);
      if (copyRevision.current === revision) setStatus("copied");
    } catch {
      if (copyRevision.current === revision) setStatus("error");
    }
  }

  return (
    <div className="min-w-0 max-w-5xl mx-auto space-y-6">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t("Python Backend · Learning incidents", "Python Backend · Навчальні інциденти")}</p>
        <h1 className="text-3xl font-bold text-stone-900 mt-2">{t("AI debugging lab", "Лабораторія налагодження з AI")}</h1>
        <p className="text-stone-700 mt-2">{t("Reproduce the symptom, choose a hypothesis and a discriminating experiment, then verify your conclusion. Do not trust a green status or an AI response alone.", "Спочатку відтвори симптом, обери гіпотезу і дискримінуючий експеримент, а потім перевір висновок. Не довіряй лише зеленому статусу або відповіді AI.")}</p>
        <p className="text-xs text-stone-600 mt-3">{t("Fictional learning examples with fixed logs and outcomes. No code execution, external requests, XP or mastery changes.", "Вигадані навчальні приклади з фіксованими логами та результатами. Код не виконується, зовнішніх запитів немає, XP і майстерність не змінюються.")}</p>
      </header>
      <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label={t("Learning cases", "Навчальні випадки")}>
        {cases.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={index === i} onClick={() => chooseCase(i)} className={`min-h-11 min-w-0 max-w-full break-words rounded-lg border px-3 py-2 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${index === i ? "border-indigo-600 bg-indigo-600 text-white" : "border-stone-200 bg-white text-stone-700"}`}>
            {item.title}
          </button>
        ))}
      </div>
      {previousTrial && !reviewed && <div role="status" className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-sm text-stone-700">
        <p className="font-semibold">{t("Earlier attempt retained for comparison", "Попередню спробу збережено для порівняння")}</p>
        <p className="mt-1">{scenario.causes.find(item => item.id === previousTrial.causeId)?.label} · {scenario.experiments.find(item => item.id === previousTrial.experimentId)?.label}</p>
        <p className="mt-1 text-xs">{t("Try a different choice and review its simulated outcome. Restarting or changing cases clears the earlier attempt.", "Спробуй інший вибір і розглянь його симульований результат. Перезапуск або зміна випадку очищує попередню спробу.")}</p>
      </div>}
      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 space-y-4">
          <h2 ref={observationRef} tabIndex={-1} className="scroll-mt-24 text-xl font-bold focus-visible:outline-2 focus-visible:outline-indigo-600">{t("1. Observation", "1. Спостереження")}</h2>
          <p><strong>{t("Symptom:", "Симптом:")}</strong> {scenario.symptom}</p>
          <p><strong>{t("Expected:", "Очікувано:")}</strong> {scenario.expected}</p>
          <p><strong>{t("Reproduction:", "Відтворення:")}</strong> {scenario.setup}</p>
          <h3 className="text-sm font-semibold">{t("Example code", "Код прикладу")}</h3>
          <pre tabIndex={0} aria-label={t("Example code — scroll horizontally if needed", "Код прикладу — за потреби прокрутіть горизонтально")} className="max-w-full overflow-x-auto rounded-xl bg-stone-900 p-4 text-sm text-stone-100"><code>{scenario.code}</code></pre>
          <h3 className="text-sm font-semibold">{t("Provided log", "Наданий лог")}</h3>
          <pre tabIndex={0} aria-label={t("Provided log — scroll horizontally if needed", "Наданий лог — за потреби прокрутіть горизонтально")} className="max-w-full overflow-x-auto rounded-xl bg-stone-100 p-4 text-sm text-stone-800"><code>{scenario.log}</code></pre>
        </section>
        <section className="min-w-0 rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 space-y-5">
          <fieldset disabled={observed} className="min-w-0 space-y-2">
            <legend className="mb-2 max-w-full break-words text-xl font-bold">{t("2. Most likely cause", "2. Найімовірніша причина")}</legend>
            {scenario.causes.map((item) => (
              <label key={item.id} className="flex min-h-11 min-w-0 items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="cause" type="radio" className="mt-1 size-4 shrink-0 accent-indigo-600" checked={cause === item.id} onChange={() => setCause(item.id)} />
                <span className="min-w-0 break-words">{item.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={observed} className="min-w-0 space-y-2">
            <legend className="mb-2 max-w-full break-words text-xl font-bold">{t("3. Which experiment tests the hypothesis?", "3. Який експеримент перевірить гіпотезу?")}</legend>
            {scenario.experiments.map((item) => (
              <label key={item.id} className="flex min-h-11 min-w-0 items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
                <input name="experiment" type="radio" className="mt-1 size-4 shrink-0 accent-indigo-600" checked={experiment === item.id} onChange={() => setExperiment(item.id)} />
                <span className="min-w-0 break-words">{item.label}</span>
              </label>
            ))}
          </fieldset>
          <button type="button" disabled={!cause || !experiment || observed} onClick={() => { focusAfterUpdate.current = "result"; setObserved(true); }} className="min-h-11 w-full sm:w-auto rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("Show simulated outcome", "Показати симульований результат")}</button>
          {observed && selectedExperiment && (
            <div aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3 text-sm">
              <p ref={resultRef} tabIndex={-1} className="scroll-mt-24 break-words font-semibold focus-visible:outline-2 focus-visible:outline-indigo-600">{selectedExperiment.observation}</p>
              {!reviewed && <button type="button" onClick={() => { focusAfterUpdate.current = "conclusion"; setReviewed(true); }} className="min-h-11 w-full sm:w-auto rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white">{t("Compare with explanation", "Зіставити з поясненням")}</button>}
              {reviewed && <p>{selectedExperiment.explanation}</p>}
            </div>
          )}
          {observed && <button type="button" onClick={() => chooseCase(index, true)} className="min-h-11 text-sm text-indigo-700 underline">{t("Restart case", "Почати випадок заново")}</button>}
        </section>
      </div>
      {reviewed && selectedCause && (
        <section className="min-w-0 rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 space-y-3">
          <h2 ref={conclusionRef} tabIndex={-1} className="scroll-mt-24 text-xl font-bold focus-visible:outline-2 focus-visible:outline-indigo-600">{t("4. Conclusion and regression", "4. Висновок і регресія")}</h2>
          <p><strong>{cause === scenario.correctCause ? t("The hypothesis fits the log.", "Гіпотеза узгоджується з логом.") : t("The hypothesis does not explain the entire log.", "Гіпотеза не пояснює весь лог.")}</strong> {selectedCause.explanation}</p>
          <p><strong>{experiment === scenario.correctExperiment ? t("The experiment distinguishes the key conditions.", "Експеримент розрізняє ключові умови.") : t("The selected experiment is insufficient.", "Обраний експеримент недостатній.")}</strong> {t("Most revealing:", "Найбільш показовий:")} {scenario.experiments.find((item) => item.id === scenario.correctExperiment)?.label}.</p>
          <p><strong>{t("Explanation:", "Розбір:")}</strong> {scenario.causes.find((item) => item.id === scenario.correctCause)?.explanation}</p>
          <p><strong>{t("Minimal fix:", "Мінімальне виправлення:")}</strong> {scenario.fix}</p>
          <p><strong>{t("Regression checks:", "Перевірки регресії:")}</strong> {scenario.regression}</p>
          {previousTrial && <DebuggingAttemptComparison
            scenario={scenario}
            previous={previousTrial}
            current={{ caseId: scenario.id, causeId: cause, experimentId: experiment }}
            english={english}
          />}
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
            <button type="button" onClick={compareAnotherAttempt} className="min-h-11 rounded-lg border border-indigo-300 bg-white px-3 py-2 font-semibold text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600">
              {t("Try another approach and compare", "Спробувати інший підхід і порівняти")}
            </button>
            <p className="mt-1 text-xs text-stone-600">{t("Keep this attempt temporarily, then choose again. Only the immediately preceding attempt is retained; no score or actual execution.", "Тимчасово збережи цю спробу, потім обери знову. Залишається лише безпосередньо попередня спроба; без балів чи реального виконання.")}</p>
          </div>
          <h3 className="font-semibold mt-4">{t("Give the AI mentor facts, not assumptions", "Передати AI-наставнику факти, а не припущення")}</h3>
          <textarea ref={handoffRef} readOnly aria-label={t("Learning prompt", "Навчальний запит")} value={handoff ?? ""} rows={10} wrap="soft" className="block min-w-0 max-w-full w-full resize-y rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm [overflow-wrap:anywhere]" />
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:flex-wrap">
            <button type="button" onClick={() => void copy()} className="min-h-11 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">{t("Copy prompt", "Копіювати запит")}</button>
            <Link href="/mentor" className="inline-flex min-h-11 items-center text-indigo-700 underline text-sm">{t("Open mentor", "Відкрити наставника")}</Link>
            {index < cases.length - 1 && <button type="button" className="min-h-11 text-indigo-700 font-semibold text-sm" onClick={() => chooseCase(index + 1, true)}>{t("Next case →", "Наступний випадок →")}</button>}
          </div>
          {status === "error" && <button type="button" className="min-h-11 text-left text-sm font-semibold text-indigo-700 underline" onClick={() => { handoffRef.current?.focus(); handoffRef.current?.select(); }}>{t("Select the handoff text", "Виділити текст для передачі")}</button>}
          <p role="status" className="text-sm text-stone-600">{status === "copied" ? t("Copied.", "Скопійовано.") : status === "error" ? t("Could not copy. Select the text manually.", "Не вдалося скопіювати. Виділи текст вручну.") : ""}</p>
        </section>
      )}
    </div>
  );
}
