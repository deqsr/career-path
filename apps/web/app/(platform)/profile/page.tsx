"use client";

import { isProfileOffline, useProfileOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import type { EvaluationDetail, ProfileResponse } from "@/lib/types";
import { PortfolioEvidenceExport } from "./PortfolioEvidenceExport";
import { DelayedRecallCard } from "./DelayedRecallCard";
import { ProfileCoachingPreviewCard } from "./ProfileCoachingPreviewCard";

export default function ProfilePage() {
  const { locale } = useTranslation();
  const offline = useProfileOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [report, setReport] = useState<EvaluationDetail | null>(null);
  // Keep per-report export edits in this mounted page only, never browser storage.
  const [portfolioDrafts, setPortfolioDrafts] = useState<Record<string, { includeRefs: boolean; editedDraft: string | null }>>({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [withAI, setWithAI] = useState(false);
  const [aiMode, setAiMode] = useState<"question" | "action_narrative">("question");
  const [requestedPlanReportId, setRequestedPlanReportId] = useState<string | null>(null);
  const generateLock = useRef(false);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const reportFocus = useRef(false);
  const [reportStatus, setReportStatus] = useState<"generated" | "opened" | null>(null);
  useEffect(() => {
    if (!reportFocus.current) return;
    reportFocus.current = false;
    reportHeading.current?.focus();
  }, [report]);
  const mentor = useMentorStore();
  const configured = Boolean(mentor.apiKey.trim() && mentor.apiBaseUrl.trim() && mentor.model.trim());

  const refresh = useCallback(async () => {
    if (isProfileOffline()) { setError("Не вдалося завантажити профіль."); setBusy(false); return; }
    if (generateLock.current) return;
    generateLock.current = true;
    setBusy(true);
    setError("");
    try {
      const current = await api.getProfile();
      setProfile(current);
      // Refreshing history must not replace the open report or its local export draft.
      setReport(previous => previous ?? current.latest_evaluation);
    } catch {
      setError("Не вдалося завантажити профіль.");
    } finally {
      generateLock.current = false;
      setBusy(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const generate = async () => {
    if (busy || generateLock.current || isProfileOffline()) return;
    generateLock.current = true;
    const trigger = document.activeElement;
    setReportStatus(null);
    setBusy(true);
    setError("");
    const useNarrative = withAI && configured && aiMode === "action_narrative";
    try {
      const next = await api.generateEvaluation({
        focus_notes: notes.trim() || undefined,
        ai_report_kind: useNarrative ? "action_narrative" : undefined,
        ai_connection: withAI && configured ? {
          api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
          fallback_models: mentor.fallbacks.split(",").map((it) => it.trim()).filter(Boolean).slice(0, 1),
        } : undefined,
      });
      reportFocus.current = document.activeElement === trigger || document.activeElement === document.body;
      setReportStatus("generated");
      setReport(next);
      setRequestedPlanReportId(useNarrative ? next.id : null);
      setProfile((previous) => previous && ({
        ...previous, latest_evaluation: next, evaluations_history: [next, ...previous.evaluations_history],
      }));
      setNotes(current => current === notes ? "" : current);
    } catch {
      setError("Формування звіту не підтверджено. Сервер міг отримати запит; перевірте історію перед повтором.");
    } finally {
      generateLock.current = false;
      setBusy(false);
    }
  };

  const openReport = async (id: string) => {
    if (busy || generateLock.current || isProfileOffline()) return;
    if (report?.id === id) return;
    generateLock.current = true;
    const trigger = document.activeElement;
    setReportStatus(null);
    setBusy(true);
    setError("");
    try {
      const next = await api.getEvaluation(id);
      reportFocus.current = document.activeElement === trigger || document.activeElement === document.body;
      setReportStatus("opened");
      setReport(next);
    }
    catch { setError("Цей звіт не вдалося відкрити."); }
    finally { generateLock.current = false; setBusy(false); }
  };
  const localError: Record<string, string> = { "Не вдалося завантажити профіль.": "Could not load the profile.", "Формування звіту не підтверджено. Сервер міг отримати запит; перевірте історію перед повтором.": "Report generation was not confirmed. The server may have received the request; check history before retrying.", "Цей звіт не вдалося відкрити.": "Could not open this report." };
  const isEvidenceReport = (entry: { version_title: string; evaluator_type: string; evaluator_name: string }) =>
    entry.version_title === "Звіт за перевіреними спробами" && (
      (entry.evaluator_type === "rules" && entry.evaluator_name === "За перевіреними даними") ||
      (entry.evaluator_type === "hybrid" && ["Докази + AI-питання", "Докази + AI-план"].includes(entry.evaluator_name))
    );
  const isCurrentFormat = Boolean(report && isEvidenceReport(report));
  // Opening history changes the report being inspected, not the latest
  // evidence snapshot. Legacy summaries may contain unverified readiness claims.
  const latestReport = profile?.latest_evaluation;
  const latestSnapshot = latestReport && isEvidenceReport(latestReport) ? latestReport : null;
  const nextStep = latestSnapshot?.action_plan[0]?.desc;
  const viewingEarlierReport = Boolean(report && report.id !== latestReport?.id);
  return (
    <section aria-labelledby="profile-page-title" className="mx-auto w-full min-w-0 max-w-4xl space-y-6 pb-12">
      {offline && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{t("Браузер повідомляє про відсутність з’єднання. Завантажені звіти й докази та локальна чернетка Markdown залишаються тут. Нові мережеві запити потребують зв’язку; повторіть вручну після відновлення. Нічого не надсилається автоматично.", "Your browser reports no connection. Loaded reports, evidence and the local Markdown draft remain here. New network requests need connectivity; retry manually when connected. Nothing is resubmitted automatically.")}</p>}
      <section className="min-w-0 rounded-3xl bg-indigo-950 p-4 text-white sm:p-9">
        <div className="flex items-center gap-2 text-sm text-indigo-200"><ClipboardCheck size={20} /> {t("Мій профіль · перевірка знань", "My profile · evidence of knowledge")}</div>
        <h1 id="profile-page-title" className="mt-4 max-w-3xl [overflow-wrap:anywhere] text-2xl font-bold tracking-tight sm:text-4xl">
          {busy && !profile ? t("Завантажуємо профіль…", "Loading profile…") : nextStep || t("Що я можу перевірити без підказки?", "What can I verify without hints?")}
        </h1>
        {latestSnapshot && <p className="mt-3 text-xs font-medium text-indigo-200">
          {t("Останній доказовий зріз", "Latest evidence snapshot")} · {new Date(latestSnapshot.created_at).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA")}. {t("Це збережений звіт, не оцінка в реальному часі.", "This is a saved report, not a live assessment.")}
        </p>}
        <p className="mt-3 [overflow-wrap:anywhere] text-indigo-100">{latestSnapshot?.summary || t("Почніть з однієї самостійної відповіді. Звіт покаже, що вдалося і який приклад перевірити далі.", "Start with one independent answer. The report shows what worked and a next example to verify.")}</p>
        <Link href="/reviews" className="mt-5 inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-amber-300 px-4 py-2 font-semibold text-indigo-950 focus-visible:ring-2 focus-visible:ring-white">{t("До повторення", "Start review")} <ArrowRight size={16} className="shrink-0" aria-hidden="true" /></Link>
      </section>
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-900">{locale === "en" ? localError[error] ?? error : error} {<button type="button" disabled={offline || busy} onClick={refresh} className="ml-2 min-h-11 underline focus-visible:ring-2 focus-visible:ring-rose-700 disabled:opacity-50">{profile ? t("Оновити історію", "Refresh history") : t("Повторити", "Retry")}</button>}</div>}
      {profile && <>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-600">
          <span>{profile.stats.completed_lessons_count} {t("уроків завершено", "lessons completed")}</span>
          <span>{profile.stats.completed_tasks_count} {t("задач виконано", "tasks completed")}</span>
          <span>{t("Рівень", "Level")} {profile.level} · {profile.xp} XP</span>
        </div>
        <DelayedRecallCard />
        <Link href="/evidence" className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Переглянути докази за цілями", "View evidence by objective")} <ArrowRight size={16} className="shrink-0" aria-hidden="true" /></Link>
        <Card className="min-w-0 space-y-4 p-3 sm:p-5">
          <h2 className="text-xl font-semibold">{t("Зробити зріз", "Generate snapshot")}</h2>
          <p className="text-sm text-stone-600">{t("До 12 останніх перевірених відповідей на завдання курсу. Підказки, повторні спроби та відкриті уроки не зараховуються.", "Up to 12 recent verified course answers. Hints, retries and opened lessons do not count.")}</p>
          <label className="block text-sm">{t("Мій коментар (необов’язково)", "My comment (optional)")}
            <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 block w-full min-w-0 max-w-full resize-y rounded-xl border p-3 focus-visible:ring-2 focus-visible:ring-indigo-500" />
          </label>
          {configured && <div className="space-y-2 rounded-xl border border-stone-200 p-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-indigo-600" checked={withAI} disabled={busy} onChange={(e) => setWithAI(e.target.checked)} />
              <span>{t("Додати навчальну підказку від мого AI. Лише після натискання «Сформувати звіт» провайдер може отримати тему, вердикт і критерії однієї спроби без ідентифікаторів учня, відповіді, коду чи коментаря.", "Add coaching from my AI. Only after clicking Generate report may the provider receive one attempt’s topic, verdict and criteria, not learner identifiers, answers, code or comments.")}</span>
            </label>
            {withAI && <ProfileCoachingPreviewCard offline={offline} disabled={busy} />}
            {withAI && <label className="block text-sm font-medium">{t("Формат навчальної підказки", "Coaching format")}
              <select disabled={busy} value={aiMode} onChange={event => setAiMode(event.target.value === "action_narrative" ? "action_narrative" : "question")}
                className="mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-stone-200 p-2 text-sm focus-visible:ring-2 focus-visible:ring-indigo-500">
                <option value="question">{t("Одне запитання для самоперевірки", "One self-check question")}</option>
                <option value="action_narrative">{t("Два кроки: прогноз → перевірка", "Two steps: predict → verify")}</option>
              </select>
              <span className="mt-1 block text-xs text-stone-500">{t("Обидва формати використовують ті самі анонімізовані дані. AI може запропонувати лише майбутні дії, не оцінки чи докази знань.", "Both formats use the same anonymized metadata. AI can suggest future actions, not grades or evidence of your knowledge.")}</span>
            </label>}
          </div>}
          <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={busy || offline} onClick={generate}><RefreshCw size={16} className="shrink-0 mr-2" aria-hidden="true" /> {busy ? t("Зачекайте…", "Please wait…") : t("Сформувати звіт", "Generate report")}</Button>
        </Card>
        <p role="status" aria-atomic="true" className="text-sm text-stone-600">{busy ? t("Завантажуємо звіт…", "Loading report…") : reportStatus === "generated" ? t("Звіт сформовано.", "Report generated.") : reportStatus === "opened" ? t("Звіт відкрито.", "Report opened.") : ""}</p>
        {report && <Card className="min-w-0 space-y-3 [overflow-wrap:anywhere] p-3 sm:p-5">
          {viewingEarlierReport && <p className="text-sm font-medium text-stone-600">{t("Переглядається попередній звіт. Він не замінює останній зріз у заголовку профілю.", "Viewing an earlier report. It does not replace the latest snapshot in the profile header.")}</p>}
          {isCurrentFormat && <p className="text-xs text-stone-500">{t("Звіт показано мовою оригіналу.", "Generated reports and authored topic names are shown in their source language.")}</p>}
          <div className="text-sm text-stone-500">{new Date(report.created_at).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA")} · {isCurrentFormat ? report.evaluator_name : t("Архівний прогрес", "Archived progress")}</div>
          <h2 ref={reportHeading} tabIndex={-1} className="text-xl font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{isCurrentFormat ? report.version_title : t("Архівний звіт про прогрес", "Archived progress report")}</h2>
          <p>{isCurrentFormat ? report.summary : t("Цей звіт збережено в історії, але створено до доказових оцінок. Старі бали й висновки не є перевіреними доказами знань.", "This report remains in history but predates evidence-based reporting. Old scores and conclusions are not verified evidence of knowledge.")}</p>
          {isCurrentFormat && report.action_plan.length > 0 && <section className="space-y-2 rounded-xl bg-stone-50 p-3">
            <h3 className="font-semibold">{report.evaluator_type === "hybrid" ? t("AI-підказка для наступної перевірки", "AI coaching for the next check") : t("Наступна перевірка за правилами", "Rule-based next check")}</h3>
            <p className="text-xs text-stone-600">{t("Це пропозиція майбутніх дій. Вона не змінює факти перевірених спроб чи показники нижче.", "These are prospective actions; they do not change the verified attempts or metrics below.")}</p>
            {requestedPlanReportId === report.id && (report.evaluator_type !== "hybrid" || report.action_plan.length !== 2) &&
              <p className="text-xs text-amber-900" role="status">{t("Двоетапний AI-план не повернувся. Показано фактично отриману підказку.", "The two-step AI plan was not returned. Showing the actual guidance received.")}</p>}
            <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-800">
              {report.action_plan.map((step, index) => <li key={index}>{step.desc}</li>)}
            </ol>
          </section>}
          {isCurrentFormat && report.overall_score != null && <p className="text-sm">{report.current_level_label}: {report.overall_score}/10</p>}
          {isCurrentFormat && <details><summary className="cursor-pointer py-2 font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Підстави та повний звіт", "Evidence and full report")}</summary><div className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{report.full_report_markdown}</div></details>}
        </Card>}
        {report && isCurrentFormat && <PortfolioEvidenceExport key={report.id} report={report}
          draftState={portfolioDrafts[report.id] ?? { includeRefs: false, editedDraft: null }}
          onDraftStateChange={draftState => setPortfolioDrafts(previous => ({ ...previous, [report.id]: draftState }))} />}
        {(profile.evaluations_history.length > 1 || (!profile.latest_evaluation && profile.evaluations_history.length > 0)) && <section>
          <h2 className="mb-2 text-lg font-semibold">{t("Попередні звіти", "Previous reports")}</h2>
          <ul className="space-y-2">{profile.evaluations_history.map((entry) => <li key={entry.id}>
            <button type="button" disabled={busy || offline} onClick={() => openReport(entry.id)} className="min-h-11 max-w-full [overflow-wrap:anywhere] text-left text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{new Date(entry.created_at).toLocaleString(locale === "en" ? "en-US" : "uk-UA")} · {isEvidenceReport(entry) ? entry.version_title : t("Архівний прогрес (не доказ знань)", "Archived progress (not evidence)")}</button>
          </li>)}</ul>
        </section>}
      </>}
    </section>
  );
}
