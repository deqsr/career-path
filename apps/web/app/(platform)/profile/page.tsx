"use client";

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
  const isCurrentFormat = report?.version_title === "Звіт за перевіреними спробами";
  const nextStep = isCurrentFormat ? report?.action_plan[0]?.desc : null;
  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-12">
      <section className="rounded-3xl bg-indigo-950 p-6 text-white sm:p-9">
        <div className="flex items-center gap-2 text-sm text-indigo-200"><ClipboardCheck size={20} /> Мій профіль · перевірка знань</div>
        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          {busy && !profile ? "Завантажуємо профіль…" : nextStep || "Що я можу перевірити без підказки?"}
        </h1>
        <p className="mt-3 text-indigo-100">{report?.summary || "Почніть з однієї самостійної відповіді. Звіт покаже, що вдалося і який приклад перевірити далі."}</p>
        <Link href="/reviews" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-2 font-semibold text-indigo-950">До повторення <ArrowRight size={16} /></Link>
      </section>
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-900">{error} {!profile && <button onClick={refresh} className="underline">Повторити</button>}</div>}
      {profile && <>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-600">
          <span>{profile.stats.completed_lessons_count} уроків завершено</span>
          <span>{profile.stats.completed_tasks_count} задач виконано</span>
          <span>Рівень {profile.level} · {profile.xp} XP</span>
        </div>
        <DelayedRecallCard />
        <Link href="/evidence" className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-semibold text-indigo-800">Переглянути докази за цілями <ArrowRight size={16} /></Link>
        <Card className="space-y-4 p-5">
          <h2 className="text-xl font-semibold">Зробити зріз</h2>
          <p className="text-sm text-stone-600">До 12 останніх перевірених відповідей на завдання курсу. Підказки, повторні спроби та відкриті уроки не зараховуються.</p>
          <label className="block text-sm">Мій коментар (необов’язково)
            <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 block w-full rounded-xl border p-3" />
          </label>
          {configured && <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={withAI} onChange={(e) => setWithAI(e.target.checked)} />
            <span>Додати запитання від мого AI. Обраному провайдеру буде надіслано тему, результат та критерії однієї спроби, але не вашу відповідь чи коментар.</span>
          </label>}
          <Button disabled={busy} onClick={generate}><RefreshCw size={16} /> {busy ? "Зачекайте…" : "Сформувати звіт"}</Button>
        </Card>
        {report && <Card className="space-y-3 p-5" aria-live="polite">
          <div className="text-sm text-stone-500">{new Date(report.created_at).toLocaleDateString("uk-UA")} · {report.evaluator_name}</div>
          <h2 className="text-xl font-semibold">{report.version_title}</h2>
          <p>{report.summary}</p>
          {report.overall_score != null && <p className="text-sm">{report.current_level_label}: {report.overall_score}/10</p>}
          <details><summary className="cursor-pointer font-semibold">Підстави та повний звіт</summary><div className="mt-3 whitespace-pre-wrap break-words">{report.full_report_markdown}</div></details>
        </Card>}
        {report && isCurrentFormat && <PortfolioEvidenceExport key={report.id} report={report} />}
        {profile.evaluations_history.length > 1 && <section>
          <h2 className="mb-2 text-lg font-semibold">Попередні звіти</h2>
          <ul className="space-y-2">{profile.evaluations_history.map((entry) => <li key={entry.id}>
            <button disabled={busy} onClick={() => openReport(entry.id)} className="text-left text-indigo-700 underline">{new Date(entry.created_at).toLocaleString("uk-UA")} · {entry.version_title}</button>
          </li>)}</ul>
        </section>}
      </>}
    </main>
  );
}
