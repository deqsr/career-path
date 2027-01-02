"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isReinforcementOffline, useReinforcementOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

function isSessionId(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.trim().length > 0);
}

export default function ReinforcementPage() {
  const { locale } = useTranslation();
  const offline = useReinforcementOffline();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [coverage, setCoverage] = React.useState<string | null>(null);
  const [codeAvailable, setCodeAvailable] = React.useState<boolean | null>(null);
  const [availability, setAvailability] = React.useState<"ready" | "disabled" | null>(null);
  const [sessions, setSessions] = React.useState<{ practiceOpen: boolean; dailyOpen: boolean } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [needsRefresh, setNeedsRefresh] = React.useState(false);
  React.useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);
  const [retry, setRetry] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    if (isReinforcementOffline()) { setNeedsRefresh(true); setError(true); setLoading(false); return; }
    setLoading(true);
    setError(false);
    api.retentionHome().then((home) => {
      if (active) {
        if (typeof home.code_available !== "boolean" || typeof home.coverage_limitations !== "string" ||
            !isSessionId(home.active_practice_session_id) || !isSessionId(home.active_session_id)) {
          throw new Error("Availability not confirmed");
        }
        setCoverage(home.coverage_limitations);
        setCodeAvailable(home.code_available);
        // IDs are not needed for navigation; Reviews will load its own
        // authoritative session and let the learner explicitly resume.
        setSessions({ practiceOpen: home.active_practice_session_id !== null, dailyOpen: home.active_session_id !== null });
        setAvailability("ready");
        setNeedsRefresh(isReinforcementOffline());
      }
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof ApiError && failure.code === "retention_not_enabled") {
        setAvailability("disabled");
        setCoverage(null);
        setCodeAvailable(null);
        setSessions(null);
        setNeedsRefresh(isReinforcementOffline());
      } else {
        setError(true);
        setNeedsRefresh(true);
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const stale = offline || needsRefresh || error || loading;
  const canChoose = availability === "ready" && sessions !== null && !stale;
  const refresh = () => { if (!isReinforcementOffline() && !loading) setRetry(n => n + 1); };

  return <section aria-labelledby="reinforcement-page-title" className="mx-auto max-w-4xl space-y-6 pb-12">
    <section className="min-w-0 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-9">
      <p className="text-sm font-semibold text-indigo-700">{tr("Закріплення", "Transfer practice")}</p>
      <h1 id="reinforcement-page-title" className="mt-2 text-3xl font-bold text-stone-900">{tr("Застосуйте вивчене на іншому прикладі", "Apply what you learned to a different example")}</h1>
      <p className="mt-4 text-stone-600">{tr("Практика використовує лише опубліковані завдання з пройдених уроків.", "Practice uses published tasks from completed lessons only.")} {codeAvailable === true
        ? stale ? tr("Раніше конфігурація повідомляла, що перевірку коду ввімкнено.", "The previous configuration reported code checking enabled.") : tr("Перевірку коду ввімкнено в конфігурації; це не підтверджує доступність конкретної вправи чи запуск перевірки.", "Code checking is enabled in the configuration; this does not confirm a specific exercise or runner execution.")
        : codeAvailable === false ? stale ? tr("Раніше конфігурація повідомляла, що перевірку коду вимкнено.", "The previous configuration reported code checking disabled.") : tr("Перевірку коду вимкнено в отриманій конфігурації.", "Code checking is disabled in the returned configuration.") : null}</p>
      <p className="mt-3 text-sm text-stone-500">{tr("Добровільна практика не переносить термін наступного повторення й не нараховує XP.", "Optional practice does not move the next scheduled review or award XP.")}</p>
      {offline && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{tr("Браузер повідомляє про відсутність з’єднання. Раніше завантажені відомості залишаються тут; запуск практики потребує актуальної перевірки.", "Your browser reports no connection. Previously loaded details remain here; starting practice requires a fresh availability check.")}</p>}
      {stale && availability && <p role="status" className="mt-3 text-sm text-amber-900">{tr("Попередній підтверджений стан:", "Previously confirmed availability:")} {availability === "ready" ? tr("режим увімкнено", "mode enabled") : tr("режим вимкнено", "mode disabled")}. {tr("Актуальність не підтверджено.", "Freshness is not confirmed.")}</p>}
      {coverage && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{coverage}</p>}
      {loading && <p role="status" className="mt-4 text-sm text-stone-600">{tr("Перевіряємо доступність практики…", "Checking practice availability…")}</p>}
      {availability === "disabled" && !stale && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{tr("Цей режим практики ще не ввімкнено. Доступні звичайні картки повторення.", "This practice mode is not enabled yet. Standard review flashcards are available.")}</p>}
      {!offline && (error || needsRefresh) && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{tr("Не підтверджено актуальну доступність практики. Повторіть перевірку вручну.", "Current practice availability is unconfirmed. Check again manually.")}</p>}
      {canChoose && sessions && (
        <section aria-label={tr("Наступна дія", "Next action")} className="mt-5 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-sm text-stone-800">
          {sessions.practiceOpen ? <>
            <p className="font-semibold">{tr("У вас є незавершена практика.", "You have unfinished transfer practice.")}</p>
            <p>{tr("Відкрийте повторення й оберіть «Продовжити практику», щоб повернутися до наявної сесії. Ця сторінка не запускає нову сесію.",
              "Open Reviews and choose Resume practice to return to the existing session. This page will not start another session.")}</p>
          </> : <>
            <p className="font-semibold">{tr("Активну практику не знайдено.", "No active transfer practice was reported.")}</p>
            <p>{tr("У розділі повторень оберіть вільну практику чи формат вправи. Там перевіряється доступність нових придатних прикладів; ця сторінка не запускає практику автоматично.",
              "Suitable fresh examples are checked in Reviews. Choose free practice or a practice format there; this page does not automatically start a session.")}</p>
          </>}
          {sessions.dailyOpen && <p className="text-xs text-stone-600">{tr("Також є незавершене щоденне повторення. Це окрема сесія, яку можна продовжити в розділі повторень.",
            "An unfinished daily review also exists. It is a separate session you can resume in Reviews.")}</p>}
        </section>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {canChoose && sessions && <Link onClick={event => { if (isReinforcementOffline()) event.preventDefault(); }} href="/reviews"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-center font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500">
          {sessions.practiceOpen ? tr("До повторень: продовжити практику", "Open Reviews to resume practice") : tr("Обрати практику в повтореннях", "Choose practice in Reviews")}
        </Link>}
        <button type="button" disabled={offline || loading} onClick={refresh} className="min-h-11 rounded-xl border border-indigo-300 px-5 py-3 font-semibold text-indigo-700 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{tr("Перевірити доступність", "Check availability")}</button>
        {!canChoose && <Link href="/reviews" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500">{tr("До щоденного повторення", "Go to daily review")}</Link>}
      </div>
    </section>
  </section>;
}
