"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { checklist as checklistUk, checklistEn, examples as examplesUk, examplesEn, makePrompts, reviewDiscardDecision, candidateReviewDiscardDecision, type Brief, type TaskKind } from "./workflow";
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
  const [candidateLabel, setCandidateLabel] = useState("");
  const [checks, setChecks] = useState<string[]>([]);
  const [evidence, setEvidence] = useState("");
  const [selectedPhase, setSelectedPhase] = useState(0);
  const [compactPrepared, setCompactPrepared] = useState(false);
  const copyRevision = useRef(0);
  const [copyState, setCopyState] = useState<{ target: CopyTarget; status: "ok" | "error" } | null>(null);
  useEphemeralHandoffGuard(hasEphemeralHandoffData([...briefValues(brief), candidateLabel, evidence, ...checks], exampleBaseline));
  const prompts = makePrompts(brief, locale);
  const selectedPrompt = prompts?.[selectedPhase];
  const reviewReady = Boolean(prompts && candidateLabel.trim());
  const finalReview = prompts && reviewReady ? prompts[2].text + t("\n\nCandidate label (learner-supplied, not verified): ", "\n\nПозначення версії (вказано учнем, не перевірено): ") + candidateLabel.trim() + t("\n\nMy manual checks (self-reported, not independently verified):\n", "\n\nМої ручні перевірки (самооцінка, без незалежної перевірки):\n") + checklist.map(([id, label]) => (checks.includes(id) ? "[x] " : "[ ] ") + label).join("\n") + t("\n\nObservations:\n", "\n\nСпостереження:\n") + (evidence.trim() || t("Not recorded", "Не записані")) : "";
  const compactReview = makeCompactReviewHandoff(checks, locale);
  const copyMessage = (target: CopyTarget) => copyState?.target !== target ? "" : copyState.status === "ok" ? (target === "compact" ? t("Copied to your clipboard, not shared.", "Скопійовано до буфера обміну, не поширено.") : t("Copied.", "Скопійовано.")) : t("Clipboard unavailable. Select the text and copy manually.", "Буфер обміну недоступний. Виділіть текст і скопіюйте вручну.");

  const resetCopyState = () => { copyRevision.current += 1; setCopyState(null); };

  function clearReview() {
    setChecks([]);
    setEvidence("");
    setCompactPrepared(false);
    resetCopyState();
  }

  function update(next: Brief, discardConfirmed = false) {
    const decision = reviewDiscardDecision(brief, next, checks, evidence, candidateLabel);
    if (decision === "unchanged") return;
    if (decision === "confirm" && !discardConfirmed && !window.confirm(t(
      "Changing this task clears the candidate label and its manual checks and observations. Discard them?",
      "Зміна задачі очистить позначення версії, її ручні перевірки та спостереження. Відкинути їх?",
    ))) return;
    setBrief(next);
    setCandidateLabel("");
    clearReview();
  }

  function updateCandidate(next: string) {
    const decision = candidateReviewDiscardDecision(candidateLabel, next, checks, evidence);
    if (decision === "unchanged") return;
    if (decision === "confirm" && !window.confirm(t(
      "Changing the candidate clears its previous manual checks and observations. Keep the task brief and start a new candidate review?",
      "Зміна версії очистить її попередні ручні перевірки та спостереження. Зберегти опис задачі й почати новий огляд версії?",
    ))) return;
    setCandidateLabel(next);
    clearReview();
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

  const completedFields = fields.filter(([key]) => brief[key].trim()).length;
  const primaryButton = "inline-flex min-h-11 max-w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-center text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-focus disabled:opacity-50";
  const secondaryButton = "inline-flex min-h-11 max-w-full items-center justify-center rounded-md border border-control-border bg-surface-raised px-4 py-2 text-center text-sm font-semibold text-primary-ink hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-focus disabled:opacity-50";
  const fieldControl = "mt-1 block min-h-11 min-w-0 w-full max-w-full rounded-md border border-control-border bg-surface-raised px-3 py-2.5 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-focus disabled:bg-surface-alt disabled:text-text-secondary";
  const quietLink = "inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-primary-ink underline decoration-primary-border underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-focus";

  return (
    <section aria-labelledby="ai-workbench-title" className="mx-auto min-w-0 max-w-6xl space-y-6 sm:space-y-8">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-semibold text-primary-ink">{t("AI practice / Local templates", "Практика з AI / Локальні шаблони")}</p>
        <h1 id="ai-workbench-title" className="mt-2 text-3xl font-bold leading-tight tracking-tight text-text-primary sm:text-4xl">{t("AI developer workbench", "Майстерня AI-розробника")}</h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-text-secondary">{t("Define the change, prepare the prompt, and verify the code yourself.", "Сформулюй зміну, підготуй запит і самостійно перевір код.")}</p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-text-secondary">
          <strong className="font-semibold text-text-primary">{t("Local only. ", "Лише локально. ")}</strong>
          {t("Templates, not AI output or mastery evidence. Nothing is sent automatically. Copy before leaving this tab; never enter keys, passwords or private data.", "Шаблони, а не відповідь AI чи докази знань. Нічого не надсилається автоматично. Скопіюй роботу перед виходом із вкладки; не вводь ключі, паролі чи приватні дані.")}
        </p>
      </header>

      <div className="grid min-w-0 overflow-hidden rounded-lg border border-border bg-surface-raised lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section aria-labelledby="workbench-task-title" className="min-w-0 space-y-4 p-4 sm:p-6">
          <div>
            <p className="text-xs font-semibold tabular-nums text-text-muted">01 / {t("Task brief", "Опис задачі")}</p>
            <h2 id="workbench-task-title" className="mt-1 text-xl font-semibold tracking-tight text-text-primary">{t("Define the task", "Сформулюй задачу")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">{t("Start with your own task or use a learning example.", "Почни зі своєї задачі або навчального прикладу.")}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-36 flex-1 text-sm font-medium text-text-primary">
              {t("Task type", "Тип задачі")}
              <select className={fieldControl} value={brief.kind} onChange={(event) => update({ ...brief, kind: event.target.value as TaskKind })}>
                {kinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
              </select>
            </label>
            <button type="button" className={completedFields === 0 ? primaryButton : secondaryButton} onClick={() => {
              const next = { kind: brief.kind, ...examples[brief.kind] };
              const decision = reviewDiscardDecision(brief, next, checks, evidence, candidateLabel);
              if (decision === "unchanged") return;
              const hasReviewWork = decision === "confirm";
              if ((fields.some(([key]) => brief[key].trim()) || hasReviewWork) && !window.confirm(hasReviewWork
                ? t("Replace your task with a learning example and discard the previous candidate label, checks and observations?", "Замінити задачу навчальним прикладом і відкинути позначення попередньої версії, перевірки та спостереження?")
                : t("Replace your current task with a learning example?", "Замінити поточну задачу навчальним прикладом?"))) return;
              setExampleBaseline([...briefValues(next), "", ""]);
              update(next, true);
            }}>{t("Fill with an example", "Заповнити навчальним прикладом")}</button>
          </div>
          {prompts && <a href="#workbench-prompts-title" className={quietLink + " lg:hidden"}>{t("Review prepared prompts ↓", "Переглянути підготовлені запити ↓")}</a>}
          {fields.map(([key, label, placeholder]) => (
            <label key={key} className="block text-sm font-medium text-text-primary">
              {label}
              <textarea value={brief[key]} onChange={(event) => update({ ...brief, [key]: event.target.value })} placeholder={placeholder} rows={3} maxLength={2000} className={fieldControl + " resize-y leading-relaxed placeholder:text-text-muted"} />
            </label>
          ))}
          <p className="border-t border-border pt-3 text-sm leading-relaxed text-text-secondary"><strong className="font-semibold tabular-nums text-text-primary">{completedFields} / 4</strong> {t("fields complete. Changing the task resets the candidate review.", "полів заповнено. Зміна задачі скидає огляд версії.")}</p>
        </section>

        <section aria-labelledby="workbench-prompts-title" className="min-w-0 space-y-4 border-t border-border bg-surface p-4 sm:p-6 lg:border-t-0 lg:border-l">
          <div>
            <p className="text-xs font-semibold tabular-nums text-text-muted">02 / {t("Prompt preparation", "Підготовка запитів")}</p>
            <h2 id="workbench-prompts-title" tabIndex={-1} className="mt-1 scroll-mt-20 rounded-sm text-xl font-semibold tracking-tight text-text-primary">{t("Prompts for AI", "Запити для AI")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">{t("Choose a phase, review the text, then copy it to the tool you use.", "Обери етап, переглянь текст і скопіюй його в потрібний інструмент.")}</p>
          </div>
          {!prompts ? <div className="space-y-4 border-y border-border py-5">
            <p className="text-sm font-semibold tabular-nums text-text-primary">{completedFields} / 4 {t("fields ready", "полів заповнено")}</p>
            <p className="text-sm leading-relaxed text-text-secondary">{t("Complete all four fields to prepare the prompts below.", "Заповни всі чотири поля, щоб підготувати ці запити.")}</p>
            <ol className="space-y-3 text-sm text-text-secondary">
              <li><strong className="font-semibold text-text-primary">1. {t("Plan", "Спланувати")}</strong><p className="mt-1">{t("Agree on scope and checks before changing code.", "Узгодь обсяг роботи та перевірки до змін коду.")}</p></li>
              <li><strong className="font-semibold text-text-primary">2. {t("Implement", "Реалізувати")}</strong><p className="mt-1">{t("Request the smallest sufficient change.", "Запроси найменшу достатню зміну.")}</p></li>
              <li><strong className="font-semibold text-text-primary">3. {t("Review", "Перевірити")}</strong><p className="mt-1">{t("Compare the actual change with your acceptance criteria. Never accept code you do not understand.", "Зістав фактичну зміну з критеріями приймання. Не приймай код, якого не розумієш.")}</p></li>
            </ol>
          </div> : selectedPrompt && (
            <div className="min-w-0 space-y-3">
              <label htmlFor="workbench-phase" className="block text-sm font-semibold text-text-primary">{t("Prompt phase", "Етап запиту")}</label>
              <select id="workbench-phase" value={selectedPhase} onChange={event => { setSelectedPhase(Number(event.target.value)); resetCopyState(); }} className={fieldControl}>
                {prompts.map((prompt, index) => <option key={index} value={index}>{prompt.title}</option>)}
              </select>
              <textarea aria-label={selectedPrompt.title} readOnly value={selectedPrompt.text} rows={12} wrap="soft"
                className={fieldControl + " resize-y font-mono leading-relaxed [overflow-wrap:anywhere]"} />
              <button type="button" aria-label={t("Copy prompt: ", "Копіювати запит: ") + selectedPrompt.title}
                className={primaryButton + " w-full"} onClick={() => void copy(selectedPrompt.text, "prompt")}>{t("Copy selected prompt", "Копіювати обраний запит")}</button>
            </div>
          )}
          <p role="status" className="text-sm text-primary-ink">{copyMessage("prompt")}</p>
          <Link href="/mentor" className={quietLink}>{t("Open AI mentor", "Відкрити AI-наставника")}</Link>
        </section>
      </div>

      <section aria-labelledby="workbench-review-title" className="min-w-0 space-y-5 rounded-lg border border-border bg-surface-raised p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tabular-nums text-text-muted">03 / {t("Candidate review", "Огляд версії")}</p>
            <h2 id="workbench-review-title" className="mt-1 text-xl font-semibold tracking-tight text-text-primary">{t("After receiving code: verify it yourself", "Після отримання коду: перевір сам")}</h2>
          </div>
          <div className="text-sm leading-relaxed text-text-secondary">
            <p className="font-semibold tabular-nums text-text-primary">{checks.length} / {checklist.length} {t("checked manually", "відмічено вручну")}</p>
            <p>{t("Self-reported, not verified", "Самооцінка, не верифіковано")}</p>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-text-secondary">{t("Mark only what you actually checked on this candidate. A new implementation of the same task needs fresh checks. This is self-assessment, not automatic verification.", "Позначай лише те, що справді перевірив у цій версії. Нова реалізація тієї самої задачі потребує нових перевірок. Це самооцінка, не автоматична верифікація.")}</p>
        <div className="min-w-0 space-y-3 border-y border-border bg-surface px-3 py-4 sm:px-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-52 flex-1 text-sm font-medium text-text-primary">{t("Candidate revision label", "Позначення версії для огляду")}
              <input value={candidateLabel} onChange={event => updateCandidate(event.target.value)} maxLength={120} disabled={!prompts}
                placeholder={t("e.g. Patch 1 or a short commit label", "Напр., патч 1 або коротке позначення коміту")}
                className={fieldControl + " placeholder:text-text-muted"} />
            </label>
            <button type="button" disabled={!candidateLabel.trim()} onClick={() => updateCandidate("")} className={secondaryButton}>{t("Start a new candidate review", "Почати огляд нової версії")}</button>
          </div>
          <p className="text-sm leading-relaxed text-text-secondary">{t("Use a non-confidential label you can recognize. The app does not check a commit or inspect code.", "Використай впізнаване неконфіденційне позначення. Застосунок не перевіряє коміт і не аналізує код.")}</p>
          {!reviewReady && <p role="status" className="text-sm font-semibold text-text-primary">{prompts ? t("Name the candidate before recording checks.", "Познач версію перед записом перевірок.") : t("Complete the task brief first.", "Спочатку заповни опис задачі.")}</p>}
        </div>
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2 lg:gap-8">
          <fieldset className="min-w-0">
            <legend className="mb-2 text-base font-semibold text-text-primary">{t("Manual checks", "Ручні перевірки")}</legend>
            <div className="divide-y divide-border border-y border-border">
              {checklist.map(([id, label]) => (
                <label key={id} className="flex min-h-11 items-start gap-3 px-1 py-3 text-sm leading-relaxed text-text-secondary has-[:focus-visible]:bg-primary-soft">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-focus" disabled={!reviewReady} checked={checks.includes(id)} onChange={(event) => { setChecks((previous) => event.target.checked ? [...previous, id] : previous.filter((value) => value !== id)); resetCopyState(); }} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block min-w-0 text-sm font-medium text-text-primary">{t("Record actual observations", "Запиши фактичні спостереження")}
            <textarea value={evidence} onChange={(event) => { setEvidence(event.target.value); resetCopyState(); }} disabled={!reviewReady} placeholder={t("What did you do, what did you observe, and what remains unchecked?", "Який крок виконав, що побачив, що ще не перевірив?")} maxLength={4000} rows={6} className={fieldControl + " resize-y leading-relaxed placeholder:text-text-muted [overflow-wrap:anywhere]"} />
          </label>
        </div>
        {reviewReady && <div className="space-y-5 border-t border-border pt-5">
          <h3 className="text-lg font-semibold tracking-tight text-text-primary">{t("Take your review with you", "Збережи підсумок перевірки")}</h3>
          <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8">
            <section className="min-w-0 space-y-3 border-l-2 border-primary-border pl-3 sm:pl-4" aria-labelledby="compact-review-title">
              <h4 id="compact-review-title" className="font-semibold text-text-primary">{t("Share a compact review handoff", "Поділися коротким підсумком перевірки")}</h4>
              <p className="text-sm leading-relaxed text-text-secondary">{t("Copy only the manual checklist and one suggested next action when you do not need to share the candidate label, task brief, prompts or private observations. Make sure the recipient knows the intended candidate. Your marks are self-reported, not verified by the app.", "Копіюй лише ручний список і одну пропоновану наступну дію, коли не потрібно поширювати позначення версії, опис задачі, запити чи приватні спостереження. Переконайся, що отримувач знає відповідну версію. Твої позначки — самооцінка, не перевірені застосунком докази.")}</p>
              {!compactPrepared ? <button type="button" onClick={() => { setCompactPrepared(true); resetCopyState(); }} className={primaryButton + " w-full sm:w-auto"}>{t("Prepare compact checklist", "Підготувати короткий список")}</button> : <>
                <label className="block text-sm font-medium text-text-primary">
                  {t("Compact checklist preview", "Перегляд короткого списку")}
                  <textarea readOnly value={compactReview} rows={9} wrap="soft" className={fieldControl + " resize-y font-mono leading-relaxed [overflow-wrap:anywhere]"} />
                </label>
                <p className="text-sm leading-relaxed text-text-secondary">{t("This preview updates with your manual marks. Review it before copying.", "Цей перегляд оновлюється за твоїми ручними позначками. Перевір його перед копіюванням.")}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copy(compactReview, "compact")} className={primaryButton}>{t("Copy compact checklist", "Копіювати короткий список")}</button>
                  <button type="button" onClick={() => { setCompactPrepared(false); resetCopyState(); }} className={secondaryButton}>{t("Close preview", "Закрити перегляд")}</button>
                </div>
                <p role="status" className="text-sm text-primary-ink">{copyMessage("compact")}</p>
              </>}
            </section>
            <section className="min-w-0 space-y-3" aria-labelledby="full-review-title">
              <h4 id="full-review-title" className="font-semibold text-text-primary">{t("Full review with context", "Повний огляд із контекстом")}</h4>
              <p className="text-sm leading-relaxed text-text-secondary">{t("The full review includes your candidate label, task brief, constraints, acceptance criteria and observations. Review private material before sharing.", "Повний огляд включає позначення версії, опис задачі, обмеження, критерії приймання та спостереження. Перевір приватні матеріали перед поширенням.")}</p>
              <button type="button" onClick={() => void copy(finalReview, "review")} className={secondaryButton + " w-full sm:w-auto"}>{t("Copy full review with observations", "Копіювати повний огляд зі спостереженнями")}</button>
              <p role="status" className="text-sm text-primary-ink">{copyMessage("review")}</p>
              {copyState?.target === "review" && copyState.status === "error" && <label className="block text-sm font-medium text-text-primary">
                {t("Review and observations — manual copy", "Огляд і спостереження — ручне копіювання")}
                <textarea readOnly value={finalReview} rows={8} wrap="soft" onFocus={event => event.currentTarget.select()} className={fieldControl + " resize-y leading-relaxed [overflow-wrap:anywhere]"} />
              </label>}
            </section>
          </div>
        </div>}
        <p className="text-sm leading-relaxed text-text-secondary">{t("Data stays on this page until it is closed. Copy the material if you want to save it.", "Дані залишаються на цій сторінці до її закриття. Скопіюй матеріали, якщо хочеш їх зберегти.")}</p>
      </section>

      <nav aria-labelledby="workbench-related-title" className="min-w-0 space-y-4 border-t border-border pt-5">
        <h2 id="workbench-related-title" className="text-lg font-semibold tracking-tight text-text-primary">{t("Related tools", "Пов’язані інструменти")}</h2>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <section aria-labelledby="workbench-related-plan" className="min-w-0">
            <h3 id="workbench-related-plan" className="text-sm font-semibold text-text-secondary">{t("Before you implement", "Перед реалізацією")}</h3>
            <ul className="mt-1 divide-y divide-border">
              <li><Link href="/ai-verification-path" className={quietLink}>{t("Choose an AI-assisted learning path →", "Обрати маршрут навчання з AI →")}</Link></li>
              <li><Link href="/agent-plan" className={quietLink}>{t("Coordinate multiple AI agents →", "Координувати кількох AI-агентів →")}</Link></li>
            </ul>
          </section>
          <section aria-labelledby="workbench-related-review" className="min-w-0">
            <h3 id="workbench-related-review" className="text-sm font-semibold text-text-secondary">{t("When reviewing a change", "Під час огляду змін")}</h3>
            <ul className="mt-1 divide-y divide-border">
              <li><Link href="/review-readiness" className={quietLink}>{t("Review a PR claim by claim →", "Перевірити PR твердження за твердженням →")}</Link></li>
              <li><Link href="/change-impact" className={quietLink}>{t("Trace the impact of an AI change →", "Простежити вплив змін AI →")}</Link></li>
            </ul>
          </section>
        </div>
      </nav>
    </section>
  );
}
