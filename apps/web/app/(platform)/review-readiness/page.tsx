"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { EvidenceTriagePractice } from "./EvidenceTriagePractice";
import { hasEphemeralHandoffData, useEphemeralHandoffGuard } from "@/hooks/useEphemeralHandoffGuard";

type Outcome = "unrecorded" | "matches" | "differs" | "blocked";
type Claim = { id: number; claim: string; check: string; expected: string; observed: string; outcome: Outcome; next: string };
const empty = (id: number): Claim => ({ id, claim: "", check: "", expected: "", observed: "", outcome: "unrecorded", next: "" });
const claimValues = (c: Claim) => [c.claim, c.check, c.expected, c.observed, c.outcome === "unrecorded" ? "" : c.outcome, c.next];
const hasReviewData = (c: Claim) => Boolean(c.observed.trim() || c.outcome !== "unrecorded" || c.next.trim());
const clearReviewData = (c: Claim): Claim => ({ ...c, observed: "", outcome: "unrecorded", next: "" });
const boardValues = (scope: string, claims: Claim[]) => [scope, ...claims.flatMap(c => { const values = claimValues(c); return values.some(value => value.trim()) ? values : []; })];

export default function ReviewReadinessPage() {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const [claims, setClaims] = useState<Claim[]>([empty(1)]);
  const [scope, setScope] = useState("");
  const [example, setExample] = useState(false);
  const [exampleBaseline, setExampleBaseline] = useState<string[] | null>(null);
  useEphemeralHandoffGuard(hasEphemeralHandoffData(boardValues(scope, claims), exampleBaseline));
  const id = useRef(2);
  const [copyStatus, setCopyStatus] = useState("");
  const revision = useRef(0);
  const resetCopy = () => { revision.current += 1; setCopyStatus(""); };
  const update = (claimId: number, field: keyof Omit<Claim, "id">, value: string) => {
    const current = claims.find(c => c.id === claimId);
    if (!current || current[field] === value) return;
    // An observation belongs to the exact claim, check and expected result it describes.
    const contextChanged = field === "claim" || field === "check" || field === "expected";
    if (contextChanged && hasReviewData(current) && !window.confirm(t(
      "Changing this claim, check or expected result clears its recorded observation, comparison and next action. Discard those records?",
      "Зміна твердження, перевірки або очікуваного результату очистить записані спостереження, порівняння та наступну дію. Відкинути ці записи?",
    ))) return;
    setClaims(old => old.map(c => c.id !== claimId ? c : {
      ...(contextChanged ? clearReviewData(c) : c), [field]: value,
      ...(field === "observed" ? { outcome: "unrecorded" as Outcome } : {}),
    }));
    resetCopy();
  };
  const updateScope = (value: string) => {
    if (value === scope) return;
    if (claims.some(hasReviewData) && !window.confirm(t(
      "Changing the scope of the change clears recorded observations, comparisons and next actions for all claims. Discard those records?",
      "Зміна обсягу змін очистить записані спостереження, порівняння та наступні дії всіх тверджень. Відкинути ці записи?",
    ))) return;
    setScope(value);
    setClaims(old => old.map(clearReviewData));
    resetCopy();
  };
  const removeClaim = (claimId: number) => {
    const current = claims.find(c => c.id === claimId);
    if (!current || claims.length <= 1) return;
    // This board is kept only in the tab. Do not silently discard a populated row.
    if (claimValues(current).some(value => value.trim()) && !window.confirm(t(
      "Remove this claim and discard its recorded check, expected result, observations, comparison and next action? This cannot be undone.",
      "Видалити це твердження та відкинути записані перевірку, очікуваний результат, спостереження, порівняння й наступну дію? Це не можна скасувати.",
    ))) return;
    setClaims(old => old.length > 1 ? old.filter(c => c.id !== claimId) : old);
    resetCopy();
  };
  const labels: Record<Outcome, string> = {
    unrecorded: t("Not compared", "Не порівняно"),
    matches: t("I observed a match", "Я спостеріг збіг"),
    differs: t("I observed a difference", "Я спостеріг відмінність"),
    blocked: t("Unable to perform the check", "Не вдалося виконати перевірку"),
  };
  const complete = (c: Claim) => Boolean(c.claim.trim() && c.check.trim() && c.expected.trim());
  const open = (c: Claim) => !complete(c) || c.outcome !== "matches" || !c.observed.trim();
  const count = claims.filter(open).length;
  const packet = [
    t("REVIEW HANDOFF — self-reported, not independently verified", "ПЕРЕДАЧА ОГЛЯДУ — за власними записами, без незалежної перевірки"),
    example ? t("Contains hypothetical training inputs. Replace with actual observations before sharing.", "Містить умовний навчальний приклад. Замініть фактичними спостереженнями перед поширенням.") : "",
    t("Change scope: ", "Обсяг змін: ") + (scope.trim() || t("Not specified", "Не вказано")),
    ...claims.map((c, index) => [
      `${index + 1}. ${c.claim.trim() || t("Claim not recorded", "Твердження не записано")}`,
      t("Check: ", "Перевірка: ") + (c.check.trim() || t("Missing", "Відсутня")),
      t("Expected: ", "Очікування: ") + (c.expected.trim() || t("Missing", "Відсутнє")),
      t("My observation: ", "Моє спостереження: ") + (c.observed.trim() || t("Not recorded", "Не записано")),
      t("My comparison: ", "Моє порівняння: ") + labels[c.outcome],
      t("Next action: ", "Наступна дія: ") + (c.next.trim() || (open(c) ? t("Specify what must be checked or resolved.", "Вкажіть, що треба перевірити або вирішити.") : t("Independent reviewer to assess the evidence.", "Незалежний рецензент має оцінити докази."))),
      open(c) ? t("Open question remains.", "Питання ще відкрите.") : t("Self-reported match; independent review still required.", "Збіг за власним спостереженням; потрібен незалежний огляд."),
    ].join("\n")),
    t("This packet is a planning aid. It does not decide whether to merge or prove correctness, security, or mastery.", "Цей пакет допомагає планувати огляд. Він не вирішує, чи зливати зміни, і не підтверджує коректність, безпеку чи майстерність."),
  ].filter(Boolean).join("\n\n");
  const copy = async () => {
    const token = ++revision.current;
    setCopyStatus("");
    try { await navigator.clipboard.writeText(packet); if (revision.current === token) setCopyStatus(t("Copied.", "Скопійовано.")); }
    catch { if (revision.current === token) setCopyStatus(t("Clipboard unavailable. Select and copy the packet manually.", "Буфер обміну недоступний. Виділіть та скопіюйте пакет вручну.")); }
  };
  const field = "mt-1 block w-full min-w-0 rounded-lg border border-stone-300 p-2.5 text-sm [overflow-wrap:anywhere]";
  const loadExample = () => {
    if ((scope.trim() || claims.some(c => claimValues(c).some(value => value.trim()))) &&
      !window.confirm(t("Replace this board with a hypothetical example?", "Замінити дошку умовним навчальним прикладом?"))) return;
    const nextScope = t("Hypothetical: order quantity validation", "Умовний приклад: перевірка кількості замовлення");
    const nextClaims: Claim[] = [
      { ...empty(id.current++), claim: t("The change rejects zero quantity.", "Зміна відхиляє нульову кількість."), check: t("Submit quantity 0 in a test environment.", "Надіслати кількість 0 у тестовому середовищі."), expected: t("Validation error, no order created.", "Помилка валідації, замовлення не створене.") },
      { ...empty(id.current++), claim: t("Existing valid orders still work.", "Наявні коректні замовлення працюють."), check: t("Repeat the normal quantity 1 scenario.", "Повторити звичайний сценарій з кількістю 1."), expected: t("One order created, correct total.", "Одне замовлення створене, сума правильна.") },
    ];
    setExampleBaseline(boardValues(nextScope, nextClaims));
    setExample(true); setScope(nextScope); setClaims(nextClaims); resetCopy();
  };
  return <section aria-labelledby="review-readiness-title" className="mx-auto max-w-5xl min-w-0 space-y-6">
    <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 sm:p-6">
      <p className="text-xs font-semibold text-indigo-700 uppercase">{t("AI-first engineering · Review practice", "AI-орієнтована інженерія · Практика огляду")}</p>
      <h1 id="review-readiness-title" className="mt-2 text-3xl font-bold text-stone-900">{t("Can you defend this change?", "Чи можете ви обґрунтувати цю зміну?")}</h1>
      <p className="mt-2 text-stone-700">{t("Turn each AI or teammate claim into a concrete check, expected result and actual observation before handing off a PR.", "Перетворіть кожне твердження AI чи колеги на конкретну перевірку, очікуваний результат і фактичне спостереження перед передачею PR.")}</p>
      <p className="mt-3 text-sm text-stone-600">{t("Local practice only. This board does not inspect code, run tests, call AI, save your entries or verify results. Entries exist only in this tab; copy your work before leaving. Use non-confidential summaries; never enter code, credentials, or sensitive data.", "Лише локальна практика. Дошка не аналізує код, не запускає тести, не викликає AI, не зберігає записи і не підтверджує результати. Записи існують лише в цій вкладці; скопіюйте роботу перед виходом. Використовуйте неконфіденційні описи; не вводьте код, ключі чи приватні дані.")}</p>
      <Link href="/ai-workbench" className="mt-3 inline-block text-sm font-semibold text-indigo-700 underline">{t("Back to AI developer workbench", "До майстерні AI-розробника")}</Link>
    </header>
    <EvidenceTriagePractice locale={locale} />
    <section className="min-w-0 space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t("Claim → check → observation", "Твердження → перевірка → спостереження")}</h2>
        <button type="button" onClick={loadExample} className="min-h-11 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700">{t("Try hypothetical example", "Спробувати умовний приклад")}</button>
      </div>
      <button type="button" className="min-h-11 text-sm text-stone-700 underline" onClick={()=>{if(!window.confirm(t("Clear the local board?","Очистити локальну дошку?")))return;setExample(false);setExampleBaseline(null);setScope("");setClaims([empty(id.current++)]);resetCopy();}}>{t("Start a blank board","Почати з порожньої дошки")}</button>
      {example && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{t("Hypothetical example — no checks have been performed by the app.", "Умовний приклад — застосунок не виконав жодної перевірки.")}</p>}
      <p className="text-sm text-stone-600">{t("An observation belongs to the exact scope, claim, check and expected result you recorded. If those change, confirm that you want to clear the affected review records and record a new observation before marking a match or difference.", "Спостереження стосується конкретного обсягу, твердження, перевірки й очікуваного результату. Якщо вони змінюються, підтвердьте очищення відповідних записів огляду та запишіть нове спостереження, перш ніж позначити збіг або відмінність.")}</p>
      <label className="block text-sm font-semibold">{t("Change scope (non-confidential summary)", "Обсяг змін (неконфіденційний опис)")}<input className={field} value={scope} maxLength={200} onChange={e=>updateScope(e.target.value)} /></label>
      {claims.map((c,i)=><fieldset key={c.id} className="min-w-0 space-y-3 rounded-xl border border-stone-200 p-3">
        <legend className="px-1 font-semibold">{t("Claim", "Твердження")} {i+1}</legend>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {([["claim",t("What does the change claim?", "Що обіцяє зміна?")],["check",t("Exact check to perform", "Конкретна перевірка")],["expected",t("Expected result", "Очікуваний результат")],["observed",t("What did you actually observe?", "Що ви фактично спостерігали?")]] as const).map(([k,label])=><label key={k} className="block min-w-0 text-sm font-medium">{label}<textarea className={field} rows={2} maxLength={1000} value={c[k]} onChange={e=>update(c.id,k,e.target.value)} /></label>)}
        </div>
        <label className="block text-sm font-medium">{t("Your comparison (not independent verification)", "Ваше порівняння (не незалежна перевірка)")}
          <select className={field} value={c.outcome} onChange={e=>update(c.id,"outcome",e.target.value)}>
            {Object.entries(labels).map(([value,label])=><option key={value} value={value} disabled={(value==="matches"||value==="differs")&&(!complete(c)||!c.observed.trim())}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">{t("Next review action or blocker", "Наступна дія огляду або перешкода")}<textarea className={field} rows={2} maxLength={1000} value={c.next} onChange={e=>update(c.id,"next",e.target.value)} /></label>
        <p className={open(c)?"text-sm text-amber-800":"text-sm text-stone-600"}>{!complete(c)?t("Missing claim, check or expected result.", "Бракує твердження, перевірки або очікування."):open(c)?t("Still open: record or resolve the comparison.", "Питання відкрите: запишіть або вирішіть результат порівняння."):t("Self-reported match only; independent review still needed.", "Збіг за власним записом; незалежний огляд ще потрібен.")}</p>
        {claims.length>1&&<button type="button" className="min-h-11 text-sm text-stone-700 underline" onClick={()=>removeClaim(c.id)}>{t("Remove claim", "Видалити твердження")} {i+1}</button>}
      </fieldset>)}
      <button type="button" disabled={claims.length>=6} onClick={()=>{const row=empty(id.current++);setClaims(old=>old.length<6?[...old,row]:old);resetCopy();}} className="min-h-11 rounded-lg border border-indigo-200 px-4 py-2 font-semibold text-indigo-700 disabled:opacity-50">{t("Add another claim (up to 6)", "Додати твердження (до 6)")}</button>
    </section>
    <section className="min-w-0 space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <h2 className="text-xl font-bold">{t("Review handoff", "Передача огляду")}</h2>
      <p role="status" className="text-sm text-stone-700">{count} {t("open claims · not a readiness or mastery score", "відкритих тверджень · не оцінка готовності чи майстерності")}</p>
      <textarea aria-label={t("Review packet", "Пакет огляду")} readOnly value={packet} rows={12} className={field}/>
      <button type="button" onClick={()=>void copy()} className="min-h-11 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">{t("Copy review handoff", "Копіювати пакет огляду")}</button>
      <p role="status" className="text-sm text-indigo-700">{copyStatus}</p>
    </section>
  </section>;
}
