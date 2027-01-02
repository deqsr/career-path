"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export default function ReinforcementPage() {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [coverage, setCoverage] = React.useState<string | null>(null);
  const [codeAvailable, setCodeAvailable] = React.useState<boolean | null>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "disabled" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);
  const [retry, setRetry] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    setStatus("loading");
    setError(null);
    setCoverage(null);
    setCodeAvailable(null);
    api.retentionHome().then((home) => {
      if (active) {
        setCoverage(home.coverage_limitations);
        setCodeAvailable(home.code_available);
        setStatus("ready");
      }
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof ApiError && failure.code === "retention_not_enabled") {
        setStatus("disabled");
      } else {
        setStatus("error");
        setError(failure instanceof Error ? failure.message : null);
      }
    });
    return () => { active = false; };
  }, [retry]);

  return <main className="mx-auto max-w-4xl space-y-6 pb-12">
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-9">
      <p className="text-sm font-semibold text-indigo-700">{tr("Закріплення", "Transfer practice")}</p>
      <h1 className="mt-2 text-3xl font-bold text-stone-900">{tr("Застосуйте вивчене на іншому прикладі", "Apply what you learned to a different example")}</h1>
      <p className="mt-4 text-stone-600">{tr("Практика використовує лише опубліковані завдання з пройдених уроків.", "Practice uses published tasks from completed lessons only.")} {codeAvailable === true
        ? tr("Код можна спочатку запустити, а потім окремо надіслати на перевірку.", "You can run code first, then submit it separately for verification.")
        : codeAvailable === false ? tr("Кодові завдання з’являться після запуску середовища перевірки.", "Code tasks will become available when the verification runner is enabled.") : null}</p>
      <p className="mt-3 text-sm text-stone-500">{tr("Добровільна практика не переносить термін наступного повторення й не нараховує XP.", "Optional practice does not move the next scheduled review or award XP.")}</p>
      {coverage && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{coverage}</p>}
      {status === "loading" && <p role="status" className="mt-4 text-sm text-stone-600">{tr("Перевіряємо доступність практики…", "Checking practice availability…")}</p>}
      {status === "disabled" && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{tr("Цей режим практики ще не ввімкнено. Доступні звичайні картки повторення.", "This practice mode is not enabled yet. Standard review flashcards are available.")}</p>}
      {status === "error" && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{tr("Не вдалося завантажити практику.", "Could not load practice.")} {error}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {status === "ready" && <Link href="/reviews?practice=1" className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">{tr("Почати практику", "Start practice")}</Link>}
        {status === "error" && <button type="button" onClick={() => setRetry(n => n + 1)} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">{tr("Спробувати ще раз", "Try again")}</button>}
        <Link href="/reviews" className="rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800">{tr("До щоденного повторення", "Go to daily review")}</Link>
      </div>
    </section>
  </main>;
}
