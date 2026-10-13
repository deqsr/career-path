"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function ReinforcementPage() {
  const [coverage, setCoverage] = React.useState<string | null>(null);
  const [codeAvailable, setCodeAvailable] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    api.retentionHome().then((home) => { if (active) { setCoverage(home.coverage_limitations); setCodeAvailable(home.code_available); } })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : "Не вдалося завантажити практику."); });
    return () => { active = false; };
  }, []);

  return <main className="mx-auto max-w-4xl space-y-6 pb-12">
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-9">
      <p className="text-sm font-semibold text-indigo-700">Закріплення</p>
      <h1 className="mt-2 text-3xl font-bold text-stone-900">Застосуйте вивчене на іншому прикладі</h1>
      <p className="mt-4 text-stone-600">Практика використовує лише опубліковані завдання з пройдених уроків. {codeAvailable
        ? "Код можна спочатку запустити, а потім окремо надіслати на перевірку."
        : "Кодові завдання з’являться після запуску середовища перевірки."}</p>
      <p className="mt-3 text-sm text-stone-500">Добровільна практика не переносить термін наступного повторення й не нараховує XP.</p>
      {coverage && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{coverage}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/reviews?practice=1" className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">Почати практику</Link>
        <Link href="/reviews" className="rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800">До щоденного повторення</Link>
      </div>
    </section>
  </main>;
}
