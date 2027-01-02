"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { checklist as checklistUk, checklistEn, examples as examplesUk, examplesEn, makePrompts, reviewDiscardDecision, type Brief, type TaskKind } from "./workflow";
import { useTranslation } from "@/lib/i18n";
import { makeCompactReviewHandoff } from "./compactReviewHandoff";
import { hasEphemeralHandoffData, useEphemeralHandoffGuard } from "@/hooks/useEphemeralHandoffGuard";

const kindsUk: { value: TaskKind; label: string }[] = [
  { value: "feature", label: "Нова функція" },
  { value: "bug", label: "Виправлення помилки" },
  { value: "refactor", label: "Рефакторинг" },
];
const fieldsUk = [
  ["goal", "Що має змінитися?", "Одна конкретна ціль"],
  ["context", "Що вже відомо?", "Компонент, спостереження або наявна поведінка"],
  ["boundaries", "Що не можна змінювати?", "Наприклад, API або збережені дані"],
  ["acceptance", "Як перевірити результат?", "Конкретна дія та очікуваний результат"],
] as const;
const kindsEn: typeof kindsUk = [
  { value: "feature", label: "New feature" },
  { value: "bug", label: "Bug fix" },
  { value: "refactor", label: "Refactor" },
];
const fieldsEn = [
  ["goal", "What should change?", "One concrete goal"],
  ["context", "What is already known?", "Component, observation, or current behavior"],
  ["boundaries", "What must not change?", "For example, the API or persisted data"],
  ["acceptance", "How will you verify the result?", "Specific action and expected result"],
] as const;
const initial: Brief = { kind: "feature", goal: "", context: "", boundaries: "", acceptance: "" };
type CopyTarget = "prompt" | "review" | "compact";
const briefValues = (brief: Brief) => [brief.goal, brief.context, brief.boundaries, brief.acceptance, ...(brief.goal.trim() || brief.context.trim() || brief.boundaries.trim() || brief.acceptance.trim() ? [brief.kind] : [])];

export default function AiWorkbenchPage() {
  const { locale } = useTranslation();
  const en = locale === "en";
  const t = (english: string, ukrainian: string) => en ? english : ukrainian;
  const kinds = en ? kindsEn : kindsUk;
  const fields = en ? fieldsEn : fieldsUk;
  const checklist = en ? checklistEn : checklistUk;
  const examples = en ? examplesEn : examplesUk;
  const [brief, setBrief] = useState<Brief>(initial);
  const [exampleBaseline, setExampleBaseline] = useState<string[] | null>(null);
  const [checks, setChecks] = useState<string[]>([]);
  const [evidence, setEvidence] = useState("");
  const [selectedPhase, setSelectedPhase] = useState(0);
  const [compactPrepared, setCompactPrepared] = useState(false);
  const copyRevision = useRef(0);
  const [copyState, setCopyState] = useState<{ target: CopyTarget; status: "ok" | "error" } | null>(null);
  useEphemeralHandoffGuard(hasEphemeralHandoffData([...briefValues(brief), evidence, ...checks], exampleBaseline));
  const prompts = makePrompts(brief, locale);
  const selectedPrompt = prompts?.[selectedPhase];
  const finalReview = prompts ? prompts[2].text + t("\n\nMy manual checks:\n", "\n\nМої ручні перевірки:\n") + checklist.map(([id, label]) => (checks.includes(id) ? "[x] " : "[ ] ") + label).join("\n") + t("\n\nObservations:\n", "\n\nСпостереження:\n") + (evidence.trim() || t("Not recorded", "Не записані")) : "";
  const compactReview = makeCompactReviewHandoff(checks, locale);
  const copyMessage = (target: CopyTarget) => copyState?.target !== target ? "" : copyState.status === "ok" ? (target === "compact" ? t("Copied to your clipboard, not shared.", "Скопійовано до буфера обміну, не поширено.") : t("Copied.", "Скопійовано.")) : t("Clipboard unavailable. Select the text and copy manually.", "Буфер обміну недоступний. Виділіть текст і скопіюйте вручну.");

  const resetCopyState = () => { copyRevision.current += 1; setCopyState(null); };

  function update(next: Brief, discardConfirmed = false) {
    const decision = reviewDiscardDecision(brief, next, checks, evidence);
    if (decision === "unchanged") return;
    if (decision === "confirm" && !discardConfirmed && !window.confirm(t(
      "Changing this task clears your manual checks and observations for the previous revision. Discard them?",
      "Зміна задачі очистить ручні перевірки та спостереження попередньої версії. Відкинути їх?",
    ))) return;
    setBrief(next);
    setChecks([]);
    setEvidence("");
    setCompactPrepared(false);
    resetCopyState();
  }

  async function copy(text: string, target: CopyTarget) {
    const revision = ++copyRevision.current;
    setCopyState(null);
    try {
      await navigator.clipboard.writeText(text);
      if (copyRevision.current === revision) setCopyState({ target, status: "ok" });
    } catch {
      if (copyRevision.current === revision) setCopyState({ target, status: "error" });
    }
  }

  return (
    <section aria-labelledby="ai-workbench-title" className="min-w-0 max-w-5xl mx-auto space-y-6">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 sm:p-6">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t("AI development · Practice", "Розробка з AI · Практика")}</span>
        <h1 id="ai-workbench-title" className="text-3xl font-bold text-stone-900 mt-2">{t("AI developer workbench", "Майстерня AI-розробника")}</h1>
        <p className="text-stone-700 mt-2 max-w-2xl">{t("Turn an unclear idea into a task, prepare AI prompts and verify the changes yourself. Do not accept code you do not understand.", "Перетвори нечітку ідею на задачу, сформуй запити для AI та самостійно перевір зміни. Не приймай код, якого не розумієш.")}</p>
        <p className="text-sm text-stone-600 mt-3">{t("This is a local template, not AI output. Nothing is sent automatically or counted as mastery. Entries exist only in this tab; copy your work before leaving. Do not enter passwords, keys or private data.", "Це локальний шаблон, а не відповідь AI. Дані не надсилаються автоматично й не впливають на оцінку знань. Записи існують лише в цій вкладці; скопіюйте роботу перед виходом. Не вводь паролі, ключі або приватні дані.")}</p>
        <Link href="/ai-verification-path" className="mt-4 mr-3 inline-block rounded-lg border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-700">{t("Choose an AI-assisted learning path →", "Обрати маршрут навчання з AI →")}</Link>
        <Link href="/review-readiness" className="mt-4 inline-block rounded-lg border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-700">{t("Review a PR claim by claim →", "Перевірити PR твердження за твердженням →")}</Link>
        <Link href="/agent-plan" className="mt-4 ml-0 sm:ml-3 inline-block rounded-lg border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-700">{t("Coordinate multiple AI agents →", "Координувати кількох AI-агентів →")}</Link>
        <Link href="/change-impact" className="mt-4 ml-0 sm:ml-3 inline-block rounded-lg border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-700">{t("Trace the impact of an AI change →", "Простежити вплив змін AI →")}</Link>
      </header>
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
          <h2 className="text-xl font-bold">{t("Define the task", "Сформулюй задачу")}</h2>
          <label className="block text-sm font-medium text-stone-700">
            {t("Task type", "Тип задачі")}
            <select className="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-2.5" value={brief.kind} onChange={(event) => update({ ...brief, kind: event.target.value as TaskKind })}>
              {kinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
            </select>
          </label>
          <button type="button" className="min-h-11 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => {
            const next = { kind: brief.kind, ...examples[brief.kind] };
            const decision = reviewDiscardDecision(brief, next, checks, evidence);
            if (decision === "unchanged") return;
            const hasReviewWork = decision === "confirm";
            if ((fields.some(([key]) => brief[key].trim()) || hasReviewWork) && !window.confirm(hasReviewWork
              ? t("Replace your task with a learning example and discard the previous checks and observations?", "Замінити задачу навчальним прикладом і відкинути попередні перевірки та спостереження?")
              : t("Replace your current task with a learning example?", "Замінити поточну задачу навчальним прикладом?"))) return;
            setExampleBaseline([...briefValues(next), ""]);
            update(next, true);
          }}>{t("Fill with an example", "Заповнити навчальним прикладом")}</button>
          {fields.map(([key, label, placeholder]) => (
            <label key={key} className="block text-sm font-medium text-stone-700">
              {label}
              <textarea value={brief[key]} onChange={(event) => update({ ...brief, [key]: event.target.value })} placeholder={placeholder} rows={3} maxLength={2000} className="mt-1 block min-w-0 max-w-full w-full resize-y rounded-lg border border-stone-300 p-2.5 text-sm" />
            </label>
          ))}
          <p className="text-sm text-stone-500">{fields.filter(([key]) => brief[key].trim()).length} {t("of 4 fields complete. Changing the task resets your checklist and observations.", "з 4 полів заповнено. Зміна задачі скидає ручний список перевірки та спостереження.")}</p>
        </section>
        <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
          <h2 className="text-xl font-bold">{t("Prompts for AI", "Запити для AI")}</h2>
          {!prompts ? <p className="rounded-lg border border-dashed border-stone-300 p-4 text-stone-600">{t("Complete all four fields to generate planning, implementation and review prompts.", "Заповни всі чотири поля; тут зʼявляться запити для планування, реалізації та огляду.")}</p> : selectedPrompt && (
            <div className="min-w-0 rounded-xl border border-stone-200 p-3">
              <label htmlFor="workbench-phase" className="block text-sm font-semibold">{t("Prompt phase", "Етап запиту")}</label>
              <select id="workbench-phase" value={selectedPhase} onChange={event => { setSelectedPhase(Number(event.target.value)); resetCopyState(); }} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 p-2 text-sm">
                {prompts.map((prompt, index) => <option key={index} value={index}>{prompt.title}</option>)}
              </select>
              <textarea aria-label={selectedPrompt.title} readOnly value={selectedPrompt.text} rows={9} wrap="soft"
                className="mt-3 block min-w-0 max-w-full w-full resize-y rounded-lg bg-stone-50 border border-stone-200 p-2.5 text-sm [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-indigo-600" />
              <button type="button" aria-label={t("Copy prompt: ", "Копіювати запит: ") + selectedPrompt.title}
                className="mt-3 min-h-11 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" onClick={() => void copy(selectedPrompt.text, "prompt")}>{t("Copy selected prompt", "Копіювати обраний запит")}</button>
            </div>
          )}
          <p role="status" className="text-sm text-indigo-700">{copyMessage("prompt")}</p>
          <Link href="/mentor" className="inline-block text-sm font-semibold text-indigo-700 underline">{t("Open AI mentor", "Відкрити AI-наставника")}</Link>
        </section>
      </div>
      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{t("After receiving code: verify it yourself", "Після отримання коду: перевір сам")}</h2>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold">{checks.length} / {checklist.length} {t("checked manually", "відмічено вручну")}</span>
        </div>
        <p className="text-sm text-stone-600">{t("Mark only what you actually checked. This is self-assessment, not automatic verification.", "Позначай лише те, що справді перевірив. Це самооцінка, не автоматична верифікація.")}</p>
        <div className="grid gap-2">
          {checklist.map(([id, label]) => (
            <label key={id} className="flex items-start gap-3 rounded-lg bg-stone-50 p-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-indigo-600" disabled={!prompts} checked={checks.includes(id)} onChange={(event) => { setChecks((previous) => event.target.checked ? [...previous, id] : previous.filter((value) => value !== id)); resetCopyState(); }} />
              {label}
            </label>
          ))}
        </div>
        <label className="block text-sm font-medium text-stone-700">{t("Record actual observations", "Запиши фактичні спостереження")}
          <textarea value={evidence} onChange={(event) => { setEvidence(event.target.value); resetCopyState(); }} disabled={!prompts} placeholder={t("What did you do, what did you observe, and what remains unchecked?", "Який крок виконав, що побачив, що ще не перевірив?")} maxLength={4000} rows={4} className="mt-1 block min-w-0 max-w-full w-full rounded-lg border border-stone-300 p-3 disabled:bg-stone-50 [overflow-wrap:anywhere]" />
        </label>
        {prompts && <div className="space-y-4">
          <section className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3" aria-labelledby="compact-review-title">
            <h3 id="compact-review-title" className="font-semibold text-stone-900">{t("Share a compact review handoff", "Поділися коротким підсумком перевірки")}</h3>
            <p className="text-sm text-stone-600">{t("Copy only the manual checklist and one suggested next action when you do not need to share the task brief, prompts or private observations. Your marks are self-reported, not verified by the app.", "Копіюй лише ручний список і одну пропоновану наступну дію, коли не потрібно поширювати опис задачі, запити чи приватні спостереження. Твої позначки — самооцінка, не перевірені застосунком докази.")}</p>
            {!compactPrepared ? <button type="button" onClick={() => { setCompactPrepared(true); resetCopyState(); }} className="min-h-11 w-full sm:w-auto rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">{t("Prepare compact checklist", "Підготувати короткий список")}</button> : <>
              <label className="block text-sm font-medium text-stone-700">
                {t("Compact checklist preview", "Перегляд короткого списку")}
                <textarea readOnly value={compactReview} rows={9} wrap="soft" className="mt-1 block min-w-0 max-w-full w-full resize-y rounded-lg border border-stone-300 bg-white p-3 font-mono text-xs [overflow-wrap:anywhere]" />
              </label>
              <p className="text-xs text-stone-600">{t("This preview updates with your manual marks. Review it before copying.", "Цей перегляд оновлюється за твоїми ручними позначками. Перевір його перед копіюванням.")}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copy(compactReview, "compact")} className="min-h-11 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">{t("Copy compact checklist", "Копіювати короткий список")}</button>
                <button type="button" onClick={() => { setCompactPrepared(false); resetCopyState(); }} className="min-h-11 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700">{t("Close preview", "Закрити перегляд")}</button>
              </div>
              <p role="status" className="text-sm text-indigo-700">{copyMessage("compact")}</p>
            </>}
          </section>
          <div className="space-y-2">
          <p className="text-xs text-stone-600">{t("The full review includes your task brief, constraints, acceptance criteria and observations. Review private material before sharing.", "Повний огляд включає опис задачі, обмеження, критерії приймання та спостереження. Перевір приватні матеріали перед поширенням.")}</p>
          <button type="button" onClick={() => void copy(finalReview, "review")} className="min-h-11 w-full sm:w-auto rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">{t("Copy full review with observations", "Копіювати повний огляд зі спостереженнями")}</button>
          <p role="status" className="text-sm text-indigo-700">{copyMessage("review")}</p>
          {copyState?.target === "review" && copyState.status === "error" && <label className="block text-sm font-medium text-stone-700">
            {t("Review and observations — manual copy", "Огляд і спостереження — ручне копіювання")}
            <textarea readOnly value={finalReview} rows={8} wrap="soft" onFocus={event => event.currentTarget.select()} className="mt-1 block min-w-0 max-w-full w-full resize-y rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm [overflow-wrap:anywhere]" />
          </label>}
          </div>
        </div>}
        <p className="text-xs text-stone-500">{t("Data stays on this page until it is closed. Copy the material if you want to save it.", "Дані залишаються на цій сторінці до її закриття. Скопіюй матеріали, якщо хочеш їх зберегти.")}</p>
      </section>
    </section>
  );
}
