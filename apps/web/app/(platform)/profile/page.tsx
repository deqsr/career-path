"use client";

import { isProfileOffline, useProfileOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";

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
      <header className="min-w-0 space-y-3">
        <p className="text-[13px] font-medium text-primary-ink">{t("Профіль · навчальні докази", "Profile · learning evidence")}</p>
        <h1 id="profile-page-title" className="text-[1.8rem] font-semibold leading-tight tracking-[-0.025em] sm:text-[2.25rem]">
          {t("Мій навчальний профіль", "My learning profile")}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">{t("Перевіряйте, що ви можете зробити самостійно, та обирайте наступну навчальну дію.", "See what you can verify independently and choose your next learning action.")}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 pt-1">
          <Link href="/reviews" className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary-focus">{t("До повторення", "Start review")} <ArrowRight size={16} className="shrink-0" aria-hidden="true" /></Link>
          {profile && <Link href="/evidence" className="inline-flex min-h-11 max-w-full items-center gap-2 px-3 py-2 text-sm font-medium text-primary-ink underline decoration-primary-border underline-offset-4 hover:decoration-primary focus-visible:ring-2 focus-visible:ring-primary-focus">{t("Переглянути докази за цілями", "View evidence by objective")} <ArrowRight size={16} className="shrink-0" aria-hidden="true" /></Link>}
        </div>
      </header>
      {error && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{locale === "en" ? localError[error] ?? error : error} {<button type="button" disabled={offline || busy} onClick={refresh} className="ml-2 min-h-11 underline focus-visible:ring-2 focus-visible:ring-rose-700 disabled:opacity-50">{profile ? t("Оновити історію", "Refresh history") : t("Повторити", "Retry")}</button>}</div>}
      <section aria-labelledby="latest-evidence-title" className="min-w-0 space-y-3 border-y border-border py-5">
        <h2 id="latest-evidence-title" className="text-xl font-semibold tracking-tight">{t("Останній доказовий зріз", "Latest evidence snapshot")}</h2>
        {latestSnapshot ? <>
          <p className="text-[13px] text-text-secondary">
            {new Date(latestSnapshot.created_at).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA")} · {latestSnapshot.evaluator_type === "hybrid" ? t("Докази + AI-підказка", "Evidence + AI coaching") : t("За перевіреними даними", "From verified observations")}
          </p>
          <p className="max-w-3xl [overflow-wrap:anywhere] text-base leading-relaxed text-text-primary">{latestSnapshot.summary}</p>
          <p className="text-sm leading-relaxed text-text-secondary">{t("Це збережений звіт, не оцінка в реальному часі.", "This is a saved report, not a live assessment.")}{locale === "en" && " Report content is shown in its source language."}</p>
          {nextStep && <div className="mt-4 space-y-2 rounded-md border-l-2 border-primary bg-primary-soft px-4 py-3">
            <h3 className="text-sm font-semibold text-primary-ink">{latestSnapshot.evaluator_type === "hybrid" ? t("Наступна дія · AI-підказка", "Next suggestion · AI coaching") : t("Наступна дія · за правилами", "Next suggestion · rule-based")}</h3>
            <p className="max-w-3xl [overflow-wrap:anywhere] text-[15px] leading-relaxed text-text-primary">{nextStep}</p>
            <p className="text-[13px] leading-relaxed text-text-secondary">{t("Це пропозиція майбутньої дії, а не перевірений доказ знань.", "This is a suggested future action, not verified evidence of knowledge.")}</p>
          </div>}
        </> : !profile ? (
          <p role="status" className="text-sm text-text-secondary">{busy ? t("Завантажуємо профіль…", "Loading profile…") : t("Звіт ще не завантажено. Повторіть запит, коли є з’єднання.", "The report has not loaded. Retry when connected.")}</p>
        ) : latestReport ? (
          <p className="text-sm leading-relaxed text-text-secondary">{t("Останній збережений звіт передує доказовим оцінкам. Архівний прогрес не є доказом знань. Створіть новий зріз нижче.", "The latest saved report predates evidence-based reporting. Archived progress is not evidence of knowledge. Generate a new snapshot below.")}</p>
        ) : (
          <p className="text-sm leading-relaxed text-text-secondary">{t("Доказовий зріз ще не збережено. Почніть з однієї самостійної відповіді, а потім сформуйте звіт нижче.", "No evidence snapshot has been saved yet. Start with one independent answer, then generate a report below.")}</p>
        )}
      </section>
      {profile && <>
        <section aria-labelledby="learning-activity-title" className="min-w-0 space-y-3">
          <h2 id="learning-activity-title" className="text-base font-semibold">{t("Навчальна активність", "Learning activity")}</h2>
          <p className="text-sm text-text-secondary">{t("Це лічильники активності, а не оцінка знань чи готовності.", "Activity counts, not a knowledge or readiness rating.")}</p>
          <dl className="grid min-w-0 grid-cols-1 gap-3 min-[380px]:grid-cols-3">
            <div className="min-w-0 border-l border-border-strong pl-3">
              <dt className="text-[13px] text-text-secondary">{t("Уроків завершено", "Lessons completed")}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{profile.stats.completed_lessons_count}</dd>
            </div>
            <div className="min-w-0 border-l border-border-strong pl-3">
              <dt className="text-[13px] text-text-secondary">{t("Задач виконано", "Tasks completed")}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{profile.stats.completed_tasks_count}</dd>
            </div>
            <div className="min-w-0 border-l border-border-strong pl-3">
              <dt className="text-[13px] text-text-secondary">{t("Рівень · XP", "Level · XP")}</dt>
              <dd className="mt-1 [overflow-wrap:anywhere] text-xl font-semibold tabular-nums">{profile.level} · {profile.xp}</dd>
            </div>
          </dl>
        </section>
        <DelayedRecallCard />
        <Card withShadow={false} className="min-w-0 space-y-4 p-4 sm:p-5">
          <h2 className="text-xl font-semibold">{t("Зробити зріз", "Generate snapshot")}</h2>
          <p className="text-sm text-stone-600">{t("До 12 останніх перевірених відповідей на завдання курсу. Підказки, повторні спроби та відкриті уроки не зараховуються.", "Up to 12 recent verified course answers. Hints, retries and opened lessons do not count.")}</p>
          <label className="block text-sm">{t("Мій коментар (необов’язково)", "My comment (optional)")}
            <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-2 block min-h-11 w-full min-w-0 max-w-full resize-y rounded-md border border-control-border bg-surface-raised p-3 text-base focus-visible:ring-2 focus-visible:ring-primary-focus" />
          </label>
          {configured && <div className="space-y-3 rounded-md border border-border p-3">
            <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm leading-relaxed">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={withAI} disabled={busy} onChange={(e) => setWithAI(e.target.checked)} />
              <span>{t("Додати навчальну підказку від мого AI. Лише після натискання «Сформувати звіт» провайдер може отримати тему, вердикт і критерії однієї спроби без ідентифікаторів учня, відповіді, коду чи коментаря.", "Add coaching from my AI. Only after clicking Generate report may the provider receive one attempt’s topic, verdict and criteria, not learner identifiers, answers, code or comments.")}</span>
            </label>
            {withAI && <ProfileCoachingPreviewCard offline={offline} disabled={busy} />}
            {withAI && <label className="block text-sm font-medium">{t("Формат навчальної підказки", "Coaching format")}
              <select disabled={busy} value={aiMode} onChange={event => setAiMode(event.target.value === "action_narrative" ? "action_narrative" : "question")}
                className="mt-2 block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised p-2.5 text-base focus-visible:ring-2 focus-visible:ring-primary-focus">
                <option value="question">{t("Одне запитання для самоперевірки", "One self-check question")}</option>
                <option value="action_narrative">{t("Два кроки: прогноз → перевірка", "Two steps: predict → verify")}</option>
              </select>
              <span className="mt-1 block text-xs text-stone-500">{t("Обидва формати використовують ті самі анонімізовані дані. AI може запропонувати лише майбутні дії, не оцінки чи докази знань.", "Both formats use the same anonymized metadata. AI can suggest future actions, not grades or evidence of your knowledge.")}</span>
            </label>}
          </div>}
          <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={busy || offline} onClick={generate}><RefreshCw size={16} className="shrink-0 mr-2" aria-hidden="true" /> {busy ? t("Зачекайте…", "Please wait…") : t("Сформувати звіт", "Generate report")}</Button>
        </Card>
        <p role="status" aria-atomic="true" className="text-sm text-stone-600">{busy ? t("Завантажуємо звіт…", "Loading report…") : reportStatus === "generated" ? t("Звіт сформовано.", "Report generated.") : reportStatus === "opened" ? t("Звіт відкрито.", "Report opened.") : ""}</p>
        {report && <Card withShadow={false} className="min-w-0 space-y-3 [overflow-wrap:anywhere] p-4 sm:p-5">
          {viewingEarlierReport && <p className="text-sm font-medium text-stone-600">{t("Переглядається попередній звіт. Він не замінює останній доказовий зріз вище.", "Viewing an earlier report. It does not replace the latest evidence snapshot above.")}</p>}
          {isCurrentFormat && <p className="text-xs text-stone-500">{t("Звіт показано мовою оригіналу.", "Generated reports and authored topic names are shown in their source language.")}</p>}
          <div className="text-sm text-stone-500">{new Date(report.created_at).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA")} · {isCurrentFormat ? report.evaluator_name : t("Архівний прогрес", "Archived progress")}</div>
          <h2 ref={reportHeading} tabIndex={-1} className="text-xl font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{isCurrentFormat ? report.version_title : t("Архівний звіт про прогрес", "Archived progress report")}</h2>
          <p>{isCurrentFormat ? report.summary : t("Цей звіт збережено в історії, але створено до доказових оцінок. Старі бали й висновки не є перевіреними доказами знань.", "This report remains in history but predates evidence-based reporting. Old scores and conclusions are not verified evidence of knowledge.")}</p>
          {isCurrentFormat && report.action_plan.length > 0 && <section className="space-y-2 border-l-2 border-primary bg-primary-soft p-3">
            <h3 className="font-semibold">{report.evaluator_type === "hybrid" ? t("AI-підказка для наступної перевірки", "AI coaching for the next check") : t("Наступна перевірка за правилами", "Rule-based next check")}</h3>
            <p className="text-xs text-stone-600">{t("Це пропозиція майбутніх дій. Вона не змінює факти перевірених спроб чи показники нижче.", "These are prospective actions; they do not change the verified attempts or metrics below.")}</p>
            {requestedPlanReportId === report.id && (report.evaluator_type !== "hybrid" || report.action_plan.length !== 2) &&
              <p className="text-xs text-amber-900" role="status">{t("Двоетапний AI-план не повернувся. Показано фактично отриману підказку.", "The two-step AI plan was not returned. Showing the actual guidance received.")}</p>}
            <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-800">
              {report.action_plan.map((step, index) => <li key={index}>{step.desc}</li>)}
            </ol>
          </section>}
          {isCurrentFormat && report.overall_score != null && <p className="text-sm">{report.current_level_label}: {report.overall_score}/10</p>}
          {isCurrentFormat && <details><summary className="min-h-11 cursor-pointer py-3 font-semibold text-primary-ink focus-visible:ring-2 focus-visible:ring-primary-focus">{t("Підстави та повний звіт", "Evidence and full report")}</summary><div className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{report.full_report_markdown}</div></details>}
        </Card>}
        {report && isCurrentFormat && <PortfolioEvidenceExport key={report.id} report={report}
          draftState={portfolioDrafts[report.id] ?? { includeRefs: false, editedDraft: null }}
          onDraftStateChange={draftState => setPortfolioDrafts(previous => ({ ...previous, [report.id]: draftState }))} />}
        {(profile.evaluations_history.length > 1 || (!profile.latest_evaluation && profile.evaluations_history.length > 0)) && <section>
          <h2 className="mb-2 text-lg font-semibold">{t("Попередні звіти", "Previous reports")}</h2>
          <ul className="divide-y divide-border border-y border-border">{profile.evaluations_history.map((entry) => <li key={entry.id}>
            <button type="button" disabled={busy || offline} onClick={() => openReport(entry.id)} className="min-h-11 max-w-full py-2 [overflow-wrap:anywhere] text-left text-sm text-primary-ink underline decoration-primary-border underline-offset-4 focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">{new Date(entry.created_at).toLocaleString(locale === "en" ? "en-US" : "uk-UA")} · {isEvidenceReport(entry) ? entry.version_title : t("Архівний прогрес (не доказ знань)", "Archived progress (not evidence)")}</button>
          </li>)}</ul>
        </section>}
      </>}
    </section>
  );
}
