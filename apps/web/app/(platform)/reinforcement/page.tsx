"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isReinforcementOffline, useReinforcementOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

export default function ReinforcementPage() {
  const { locale } = useTranslation();
  const offline = useReinforcementOffline();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [coverage, setCoverage] = React.useState<string | null>(null);
  const [codeAvailable, setCodeAvailable] = React.useState<boolean | null>(null);
  const [availability, setAvailability] = React.useState<"ready" | "disabled" | null>(null);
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
        if (typeof home.code_available !== "boolean" || typeof home.coverage_limitations !== "string") throw new Error("Availability not confirmed");
        setCoverage(home.coverage_limitations);
        setCodeAvailable(home.code_available);
        setAvailability("ready");
        setNeedsRefresh(isReinforcementOffline());
      }
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof ApiError && failure.code === "retention_not_enabled") {
        setAvailability("disabled");
        setCoverage(null);
        setCodeAvailable(null);
        setNeedsRefresh(isReinforcementOffline());
      } else {
        setError(true);
        setNeedsRefresh(true);
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const stale = offline || needsRefresh || error || loading;
  const canStart = availability === "ready" && !stale;
  const refresh = () => { if (!isReinforcementOffline() && !loading) setRetry(n => n + 1); };

  return <section aria-labelledby="reinforcement-page-title" className="mx-auto max-w-4xl space-y-6 pb-12">
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-9">
      <p className="text-sm font-semibold text-indigo-700">{tr("Закріплення", "Transfer practice")}</p>
      <h1 id="reinforcement-page-title" className="mt-2 text-3xl font-bold text-stone-900">{tr("Застосуйте вивчене на іншому прикладі", "Apply what you learned to a different example")}</h1>
      <p className="mt-4 text-stone-600">{tr("Практика використовує лише опубліковані завдання з пройдених уроків.", "Practice uses published tasks from completed lessons only.")} {codeAvailable === true
        ? stale ? tr("Попередня перевірка показувала доступність кодових завдань.", "The previous check showed code tasks available.") : tr("Код можна спочатку запустити, а потім окремо надіслати на перевірку.", "You can run code first, then submit it separately for verification.")
        : codeAvailable === false ? stale ? tr("Попередня перевірка не підтвердила доступність кодових завдань.", "The previous check did not confirm code-task availability.") : tr("Кодові завдання з’являться після запуску середовища перевірки.", "Code tasks will become available when the verification runner is enabled.") : null}</p>
      <p className="mt-3 text-sm text-stone-500">{tr("Добровільна практика не переносить термін наступного повторення й не нараховує XP.", "Optional practice does not move the next scheduled review or award XP.")}</p>
      {offline && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{tr("Браузер повідомляє про відсутність з’єднання. Раніше завантажені відомості залишаються тут; запуск практики потребує актуальної перевірки.", "Your browser reports no connection. Previously loaded details remain here; starting practice requires a fresh availability check.")}</p>}
      {stale && availability && <p role="status" className="mt-3 text-sm text-amber-900">{tr("Попередній підтверджений стан:", "Previously confirmed availability:")} {availability === "ready" ? tr("доступна", "available") : tr("вимкнена", "disabled")}. {tr("Актуальність не підтверджено.", "Freshness is not confirmed.")}</p>}
      {coverage && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{coverage}</p>}
      {loading && <p role="status" className="mt-4 text-sm text-stone-600">{tr("Перевіряємо доступність практики…", "Checking practice availability…")}</p>}
      {availability === "disabled" && !stale && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{tr("Цей режим практики ще не ввімкнено. Доступні звичайні картки повторення.", "This practice mode is not enabled yet. Standard review flashcards are available.")}</p>}
      {!offline && (error || needsRefresh) && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{tr("Не підтверджено актуальну доступність практики. Повторіть перевірку вручну.", "Current practice availability is unconfirmed. Check again manually.")}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {canStart && <Link onClick={event => { if (isReinforcementOffline()) event.preventDefault(); }} href="/reviews?practice=1" className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">{tr("Почати практику", "Start practice")}</Link>}
        <button type="button" disabled={offline || loading} onClick={refresh} className="rounded-xl border border-indigo-300 px-5 py-3 font-semibold text-indigo-700 disabled:opacity-50">{tr("Перевірити доступність", "Check availability")}</button>
        <Link href="/reviews" className="rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800">{tr("До щоденного повторення", "Go to daily review")}</Link>
      </div>
    </section>
  </section>;
}
