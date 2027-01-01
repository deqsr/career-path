"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import type { RoadmapNode } from "@/lib/types";

type Single = Awaited<ReturnType<typeof api.roadmapNextStep>>;
type Step = NonNullable<Single["next_step"]>;
type Sequence = Awaited<ReturnType<typeof api.roadmapRevisionSequence>>;
type Result = { status: Sequence["status"]; steps: Step[]; fallback: boolean; focus: string };

export function AdaptiveNextStep({ offline, modules, modulesFresh }: { offline: boolean; modules: RoadmapNode[]; modulesFresh: boolean }) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const t = (en: string, uk: string) => english ? en : uk;
  const [loadedResult, setResult] = React.useState<Result | null>(null);
  const [focus, setFocus] = React.useState("");
  const selectedModule = modules.find(node => node.id === focus);
  const focusUnavailable = Boolean(focus && modulesFresh && !selectedModule);
  const result = loadedResult?.focus === focus && !focusUnavailable ? loadedResult : null;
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
        const sequence = await api.roadmapRevisionSequence(focus || undefined);
        if (!valid()) return;
        // An older server may silently ignore the new query. Never display an
        // unscoped answer as if focused; the API must acknowledge this module.
        if (focus && sequence.focus_module_id !== focus) { setFailed(true); return; }
        setResult({ status: sequence.status, steps: sequence.steps.slice(0, 3), fallback: false, focus });
        setFailed(false);
      } catch (failure) {
        // Only fall back if the new endpoint is absent/not implemented, never
        // substitute a single recommendation for real no-data or access errors.
        if (!valid()) return;
        if (focus || !(failure instanceof ApiError) || ![404, 501].includes(failure.status)) {
          setFailed(true); return;
        }
        try {
          const single = await api.roadmapNextStep();
          if (valid()) { setResult({ status: single.status, steps: single.next_step ? [single.next_step] : [], fallback: true, focus }); setFailed(false); }
        } catch {
          if (valid()) setFailed(true);
        }
      }
    }
    void load().finally(() => { if (valid()) setPending(false); });
    return () => { current = false; };
  }, [revision, focus]);

  // A missing or disabled model must never make up a weak skill or mastery.
  const retry = () => {
    if (offline || navigator.onLine === false || pending || focusUnavailable || (focus && !modulesFresh)) return;
    setPending(true); setRevision(value => value + 1);
  };
  const freshness = result && (offline || failed || pending || (focus && !modulesFresh)) && <p role="status" className="mt-2 text-xs text-amber-800">
    {t("Previously loaded priorities; freshness unconfirmed.", "Раніше завантажені пріоритети; актуальність не підтверджено.")}{" "}
    <button type="button" onClick={retry} disabled={offline || pending || Boolean(focus && !modulesFresh)} className="inline-flex min-h-11 items-center font-semibold underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Retry", "Повторити")}</button>
  </p>;
  const selector = <div className="mb-3 min-w-0 rounded-lg border border-stone-200 bg-white p-3">
    <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold text-stone-800">
      {t("Revision focus (optional)", "Фокус повторення (необов’язково)")}
      <select value={focus} disabled={offline || pending || !modulesFresh} onChange={event => {
        if (offline || pending || !modulesFresh || navigator.onLine === false) return;
        const next = event.target.value;
        if (next && !modules.some(node => node.id === next)) return;
        epoch.current += 1;
        setFailed(false); setPending(true); setFocus(next); setResult(null);
      }} className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        <option value="">{t("All eligible modules", "Усі доступні модулі")}</option>
        {focus && !selectedModule && <option value={focus} disabled>{t("Previously selected module is unavailable", "Попередньо обраний модуль недоступний")}</option>}
        {modules.map(node => <option key={node.id} value={node.id}>{node.title}</option>)}
      </select>
    </label>
    <p className="mt-1 text-xs text-stone-600">{t("Only unlocked modules from the loaded roadmap are listed. A selected module never falls back to advice from another module.", "У списку лише відкриті модулі із завантаженої карти. Вибір модуля ніколи не підміняється порадою з іншого модуля.")}</p>
    {!modulesFresh && <p className="mt-1 text-xs text-amber-800">{t("Refresh curriculum before changing focus.", "Оновіть курс перед зміною фокуса.")}</p>}
  </div>;
  if (focusUnavailable) return <section className="rounded-xl border border-stone-200 p-4">{selector}<p role="status">{t("Selected module is no longer available. Pick another module or all eligible modules yourself.", "Обраний модуль більше недоступний. Самостійно оберіть інший модуль або всі доступні модулі.")}</p></section>;
  if (!result) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
        {selector}
        <div role="status">{failed ? (
          <>
            {focus ? t("Focused recommendation unavailable. No advice outside this selection is shown; retry or explicitly choose all modules.", "Рекомендація для обраного модуля недоступна. Поради з інших модулів не показано; повторіть або самостійно оберіть усі модулі.") : t("Recommendation temporarily unavailable. You can continue learning below.", "Рекомендація тимчасово недоступна. Навчання можна продовжити нижче.")}
            <button type="button" disabled={offline || pending} className="ml-2 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={retry}>{t("Try again", "Спробувати знову")}</button>
          </>
        ) : t("Finding revision priorities from verified answers…", "Шукаємо пріоритети повторення за перевіреними відповідями…")}</div>
      </section>
    );
  }

  if (result.status === "retention_disabled") return focus || freshness ? <section className="rounded-xl border border-stone-200 p-3">{selector}{freshness}<p>{t("Revision recommendations are disabled.", "Рекомендації повторення вимкнено.")}</p></section> : null;
  const steps = result.status === "recommended" ? result.steps : [];
  const fallbackNote = result.fallback && <p className="mt-2 text-xs text-stone-600">
    {t("The revision-sequence endpoint is unavailable; showing the older single-step recommendation only.", "Послідовність повторення недоступна; показано лише попередню рекомендацію одного кроку.")}
  </p>;

  if (!steps.length) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        {selector}
        <h2 className="font-semibold text-stone-900">{t("Which skill should I verify next?", "Яку навичку перевірити наступною?")}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {result.status === "no_evidence_in_focus" ? t("No verified independent evidence in the selected module yet. No recommendations outside this selection.", "В обраному модулі поки немає перевірених самостійних доказів. Поради з інших модулів не показано.")
            : result.status === "focus_unavailable" ? t("Selected module is unavailable. Choose another module or all eligible modules.", "Обраний модуль недоступний. Оберіть інший модуль або всі доступні модулі.")
            : result.status === "no_observed_gap"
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
      {selector}
      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
        <Target className="h-4 w-4 shrink-0" aria-hidden="true" /> {t("Next knowledge checks", "Наступні перевірки знань")}
      </div>
      <h2 className="mt-2 text-xl font-bold text-stone-900">{result.fallback ? t("Your next check", "Наступна перевірка") : t("Your suggested revision sequence", "Рекомендована послідовність повторення")}</h2>
      <p className="mt-2 text-sm text-stone-600">{t("Revisit these eligible topics to verify assumptions before accepting AI-generated code. Priority reflects observed errors and independent sample size, not calibrated difficulty or current mastery. Historical answers may concern older revisions. Course order and unlocks stay unchanged.", "Повернись до цих доступних тем, щоб перевірити припущення перед прийняттям коду від AI. Пріоритет враховує спостережувані помилки та розмір самостійної вибірки, а не складність чи поточне засвоєння. Історичні відповіді можуть стосуватися старих редакцій. Порядок і доступ до курсу не змінюються.")}</p>
      {focus && <p className="mt-2 text-sm font-semibold text-stone-700">{t("Focused module: ", "Обраний модуль: ")}{selectedModule?.title}</p>}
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
