"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

type Single = Awaited<ReturnType<typeof api.roadmapNextStep>>;
type Step = NonNullable<Single["next_step"]>;
type Result = { status: Single["status"]; steps: Step[]; fallback: boolean };

export function AdaptiveNextStep({ offline }: { offline: boolean }) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const t = (en: string, uk: string) => english ? en : uk;
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [revision, setRevision] = React.useState(0);
  const [pending, setPending] = React.useState(true);
  const epoch = React.useRef(0);
  React.useEffect(() => {
    const onOffline = () => { epoch.current += 1; setFailed(true); setPending(false); };
    if (navigator.onLine === false) onOffline();
    window.addEventListener("offline", onOffline);
    return () => window.removeEventListener("offline", onOffline);
  }, []);

  React.useEffect(() => {
    if (navigator.onLine === false) { setFailed(true); setPending(false); return; }
    let current = true;
    const requestEpoch = ++epoch.current;
    const valid = () => current && requestEpoch === epoch.current;
    setPending(true);
    async function load() {
      try {
        const sequence = await api.roadmapRevisionSequence();
        if (valid()) { setResult({ status: sequence.status, steps: sequence.steps.slice(0, 3), fallback: false }); setFailed(false); }
      } catch (failure) {
        // Only fall back if the new endpoint is absent/not implemented, never
        // substitute a single recommendation for real no-data or access errors.
        if (!valid()) return;
        if (!(failure instanceof ApiError) || ![404, 501].includes(failure.status)) {
          setFailed(true); return;
        }
        try {
          const single = await api.roadmapNextStep();
          if (valid()) { setResult({ status: single.status, steps: single.next_step ? [single.next_step] : [], fallback: true }); setFailed(false); }
        } catch {
          if (valid()) setFailed(true);
        }
      }
    }
    void load().finally(() => { if (valid()) setPending(false); });
    return () => { current = false; };
  }, [revision]);

  // A missing or disabled model must never make up a weak skill or mastery.
  const retry = () => {
    if (offline || navigator.onLine === false || pending) return;
    setPending(true); setRevision(value => value + 1);
  };
  const freshness = result && (offline || failed || pending) && <p role="status" className="mt-2 text-xs text-amber-800">
    {t("Previously loaded priorities; freshness unconfirmed.", "Раніше завантажені пріоритети; актуальність не підтверджено.")}{" "}
    <button type="button" onClick={retry} disabled={offline || pending} className="inline-flex min-h-11 items-center font-semibold underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Retry", "Повторити")}</button>
  </p>;
  if (!result) {
    return (
      <section aria-live="polite" className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
        {failed ? (
          <>
            {t("Recommendation temporarily unavailable. You can continue learning below.", "Рекомендація тимчасово недоступна. Навчання можна продовжити нижче.")}
            <button type="button" disabled={offline || pending} className="ml-2 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={retry}>{t("Try again", "Спробувати знову")}</button>
          </>
        ) : t("Finding revision priorities from verified answers…", "Шукаємо пріоритети повторення за перевіреними відповідями…")}
      </section>
    );
  }

  if (result.status === "retention_disabled") return freshness ? <section className="rounded-xl border border-stone-200 p-3">{freshness}</section> : null;
  const steps = result.status === "recommended" ? result.steps : [];
  const fallbackNote = result.fallback && <p className="mt-2 text-xs text-stone-600">
    {t("The revision-sequence endpoint is unavailable; showing the older single-step recommendation only.", "Послідовність повторення недоступна; показано лише попередню рекомендацію одного кроку.")}
  </p>;

  if (!steps.length) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold text-stone-900">{t("Which skill should I verify next?", "Яку навичку перевірити наступною?")}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {result.status === "no_observed_gap"
            ? t("No errors were observed in the available independent attempts. This does not prove mastery.", "У доступних самостійних спробах немає помічених помилок. Це ще не доказ повного засвоєння.")
            : t("There are not enough eligible verified answers for a recommendation yet.", "Поки недостатньо доступних перевірених відповідей для персональної рекомендації.")}
          {" "}{t("Collect new evidence in review.", "Збери нові докази в повторенні.")}
        </p>
        {fallbackNote}
        {freshness}
        <Link href="/reviews" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {t("Go to review", "Перейти до повторення")} <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    );
  }

  const percent = (rate: number) => new Intl.NumberFormat(english ? "en" : "uk", {
    style: "percent", maximumFractionDigits: 1,
  }).format(rate);
  const prompt = (step: Step) => english && step.prompt === "Візьми приклад з уроку. Передбач результат, зміни одну умову і перевір, чи пояснення все ще правильне."
    ? "Take an example from the lesson. Predict the result, change one condition, and check whether the explanation still holds." : step.prompt;

  return (
    <section className="min-w-0 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
        <Target className="h-4 w-4 shrink-0" aria-hidden="true" /> {t("Next knowledge checks", "Наступні перевірки знань")}
      </div>
      <h2 className="mt-2 text-xl font-bold text-stone-900">{result.fallback ? t("Your next check", "Наступна перевірка") : t("Your suggested revision sequence", "Рекомендована послідовність повторення")}</h2>
      <p className="mt-2 text-sm text-stone-600">{t("Revisit these eligible topics to verify assumptions before accepting AI-generated code. Priority reflects observed errors and independent sample size, not calibrated difficulty or current mastery. Historical answers may concern older revisions. Course order and unlocks stay unchanged.", "Повернись до цих доступних тем, щоб перевірити припущення перед прийняттям коду від AI. Пріоритет враховує спостережувані помилки та розмір самостійної вибірки, а не складність чи поточне засвоєння. Історичні відповіді можуть стосуватися старих редакцій. Порядок і доступ до курсу не змінюються.")}</p>
      {fallbackNote}
      {freshness}
      <ol className="mt-4 space-y-3">
        {steps.map((step, index) => (
          <li key={step.objective_id} className={`min-w-0 rounded-xl border bg-white p-4 ${index === 0 ? "border-indigo-300" : "border-indigo-100"}`}>
            <p className="text-xs font-semibold text-indigo-800">{index + 1} · {index === 0 ? t("Verify first", "Перевір спочатку") : t("Suggested follow-up", "Рекомендовано далі")}</p>
            <h3 className="mt-1 break-words text-lg font-bold text-stone-900 [overflow-wrap:anywhere]">{step.skill}</h3>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-extrabold tabular-nums text-indigo-800">{percent(step.independent_accuracy)}</span>
              <span className="text-sm text-stone-600">{t(`correct across ${step.independent_attempts} verified independent attempts`, `правильних із ${step.independent_attempts} самостійних перевірених спроб`)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm text-stone-700">{prompt(step)}</p>
            <Link className={`mt-3 inline-flex min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${index === 0 ? "bg-indigo-700 text-white hover:bg-indigo-800" : "border border-indigo-300 text-indigo-800"}`}
              href={`/lessons/${encodeURIComponent(step.lesson_id)}`}>
              {t("Verify with this lesson", "Перевірити себе в уроці")} <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-stone-600">{t("This is optional; lesson titles and authored content remain in the course language. No score or session is changed by this list.", "Це необов’язковий маршрут; назви та авторський матеріал залишаються мовою курсу. Список не змінює оцінки чи сесію.")}</p>
    </section>
  );
}
