"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { api } from "@/lib/api";

type Result = Awaited<ReturnType<typeof api.roadmapNextStep>>;

export function AdaptiveNextStep() {
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [revision, setRevision] = React.useState(0);

  React.useEffect(() => {
    let current = true;
    api.roadmapNextStep().then((data) => {
      if (current) setResult(data);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [revision]);

  const step = result?.status === "recommended" ? result.next_step : null;

  // A missing or disabled model must never make up a weak skill or mastery.
  if (failed || !result) {
    return (
      <section aria-live="polite" className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
        {failed ? (
          <>
            Рекомендація тимчасово недоступна. Навчання можна продовжити нижче.
            <button type="button" className="ml-2 font-semibold text-indigo-700 underline" onClick={() => {
              setFailed(false);
              setRevision((value) => value + 1);
            }}>Спробувати знову</button>
          </>
        ) : "Шукаємо наступний крок за перевіреними відповідями…"}
      </section>
    );
  }

  if (result.status === "retention_disabled") return null;

  if (!step) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold text-stone-900">Яку навичку перевірити наступною?</h2>
        <p className="mt-1 text-sm text-stone-600">
          {result.status === "no_observed_gap"
            ? "У доступних самостійних спробах немає помічених помилок. Це ще не доказ повного засвоєння."
            : "Поки недостатньо доступних перевірених відповідей для персональної рекомендації."}
          {" "}Збери нові докази в повторенні.
        </p>
        <Link href="/reviews" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700">
          Перейти до повторення <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
        <Target className="h-4 w-4" aria-hidden="true" /> Наступна перевірка знань
      </div>
      <h2 className="mt-2 text-xl font-bold text-stone-900">{step.skill}</h2>
      <div className="mt-3 flex flex-wrap items-baseline gap-3">
        <span className="text-3xl font-extrabold tabular-nums text-indigo-800">
          {Math.round(step.independent_accuracy * 100)}%
        </span>
        <span className="max-w-xs text-sm text-stone-600">
          правильних із {step.independent_attempts} самостійних перевірених спроб; не оцінка повного засвоєння
        </span>
      </div>
      <p className="mt-3 text-sm text-stone-700">{step.prompt}</p>
      <Link className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800"
        href={`/lessons/${encodeURIComponent(step.lesson_id)}`}>
        Перевірити себе в уроці <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}
