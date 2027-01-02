"use client";

import { useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import type { EvaluationDetail, ProfileResponse } from "@/lib/types";
import { PortfolioEvidenceExport } from "./PortfolioEvidenceExport";
import { DelayedRecallCard } from "./DelayedRecallCard";

export default function ProfilePage() {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [report, setReport] = useState<EvaluationDetail | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [withAI, setWithAI] = useState(false);
  const mentor = useMentorStore();
  const configured = Boolean(mentor.apiKey.trim() && mentor.apiBaseUrl.trim() && mentor.model.trim());

  const refresh = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const current = await api.getProfile();
      setProfile(current);
      setReport(current.latest_evaluation);
    } catch {
      setError("Не вдалося завантажити профіль.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await api.generateEvaluation({
        focus_notes: notes.trim() || undefined,
        ai_connection: withAI && configured ? {
          api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
          fallback_models: mentor.fallbacks.split(",").map((it) => it.trim()).filter(Boolean).slice(0, 1),
        } : undefined,
      });
      setReport(next);
      setProfile((previous) => previous && ({
        ...previous, latest_evaluation: next, evaluations_history: [next, ...previous.evaluations_history],
      }));
      setNotes("");
    } catch {
      setError("Не вдалося сформувати звіт. Спробуйте ще раз.");
    } finally {
      setBusy(false);
    }
  };

  const openReport = async (id: string) => {
    setBusy(true);
    setError("");
    try { setReport(await api.getEvaluation(id)); }
    catch { setError("Цей звіт не вдалося відкрити."); }
    finally { setBusy(false); }
  };
  const localError: Record<string, string> = { "Не вдалося завантажити профіль.": "Could not load the profile.", "Не вдалося сформувати звіт. Спробуйте ще раз.": "Could not generate the report. Try again.", "Цей звіт не вдалося відкрити.": "Could not open this report." };
  const isCurrentFormat = report?.version_title === "Звіт за перевіреними спробами";
  const nextStep = isCurrentFormat ? report?.action_plan[0]?.desc : null;
  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-12">
      <section className="rounded-3xl bg-indigo-950 p-6 text-white sm:p-9">
        <div className="flex items-center gap-2 text-sm text-indigo-200"><ClipboardCheck size={20} /> {t("Мій профіль · перевірка знань", "My profile · evidence of knowledge")}</div>
        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          {busy && !profile ? t("Завантажуємо профіль…", "Loading profile…") : nextStep || t("Що я можу перевірити без підказки?", "What can I verify without hints?")}
        </h1>
        <p className="mt-3 text-indigo-100">{report?.summary || t("Почніть з однієї самостійної відповіді. Звіт покаже, що вдалося і який приклад перевірити далі.", "Start with one independent answer. The report shows what worked and a next example to verify.")}</p>
        <Link href="/reviews" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-2 font-semibold text-indigo-950">{t("До повторення", "Start review")} <ArrowRight size={16} /></Link>
      </section>
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-900">{locale === "en" ? localError[error] ?? error : error} {!profile && <button onClick={refresh} className="underline">{t("Повторити", "Retry")}</button>}</div>}
      {profile && <>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-600">
          <span>{profile.stats.completed_lessons_count} {t("уроків завершено", "lessons completed")}</span>
          <span>{profile.stats.completed_tasks_count} {t("задач виконано", "tasks completed")}</span>
          <span>{t("Рівень", "Level")} {profile.level} · {profile.xp} XP</span>
        </div>
        <DelayedRecallCard />
        <Link href="/evidence" className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-800">{t("Переглянути докази за цілями", "View evidence by objective")} <ArrowRight size={16} /></Link>
        <Card className="space-y-4 p-5">
          <h2 className="text-xl font-semibold">{t("Зробити зріз", "Generate snapshot")}</h2>
          <p className="text-sm text-stone-600">{t("До 12 останніх перевірених відповідей на завдання курсу. Підказки, повторні спроби та відкриті уроки не зараховуються.", "Up to 12 recent verified course answers. Hints, retries and opened lessons do not count.")}</p>
          <label className="block text-sm">{t("Мій коментар (необов’язково)", "My comment (optional)")}
            <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 block w-full rounded-xl border p-3" />
          </label>
          {configured && <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={withAI} onChange={(e) => setWithAI(e.target.checked)} />
            <span>{t("Додати запитання від мого AI. Обраному провайдеру буде надіслано тему, результат та критерії однієї спроби, але не вашу відповідь чи коментар.", "Add a question from my AI. The chosen provider receives one attempt’s topic, result and criteria, not your answer or comment.")}</span>
          </label>}
          <Button disabled={busy} onClick={generate}><RefreshCw size={16} /> {busy ? t("Зачекайте…", "Please wait…") : t("Сформувати звіт", "Generate report")}</Button>
        </Card>
        {report && <Card className="space-y-3 p-5" aria-live="polite">
          <p className="text-xs text-stone-500">{t("Звіт показано мовою оригіналу.", "Generated reports and authored topic names are shown in their source language.")}</p>
          <div className="text-sm text-stone-500">{new Date(report.created_at).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA")} · {report.evaluator_name}</div>
          <h2 className="text-xl font-semibold">{report.version_title}</h2>
          <p>{report.summary}</p>
          {report.overall_score != null && <p className="text-sm">{report.current_level_label}: {report.overall_score}/10</p>}
          <details><summary className="cursor-pointer font-semibold">{t("Підстави та повний звіт", "Evidence and full report")}</summary><div className="mt-3 whitespace-pre-wrap break-words">{report.full_report_markdown}</div></details>
        </Card>}
        {report && isCurrentFormat && <PortfolioEvidenceExport key={report.id} report={report} />}
        {profile.evaluations_history.length > 1 && <section>
          <h2 className="mb-2 text-lg font-semibold">{t("Попередні звіти", "Previous reports")}</h2>
          <ul className="space-y-2">{profile.evaluations_history.map((entry) => <li key={entry.id}>
            <button disabled={busy} onClick={() => openReport(entry.id)} className="text-left text-indigo-700 underline">{new Date(entry.created_at).toLocaleString(locale === "en" ? "en-US" : "uk-UA")} · {entry.version_title}</button>
          </li>)}</ul>
        </section>}
      </>}
    </main>
  );
}
