"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import RevisitObservations from "./RevisitObservations";
import WeeklyReviewObservations from "./WeeklyReviewObservations";
import ObjectiveCoverageObservations from "./ObjectiveCoverageObservations";
import { EvidenceSummaryExport, type EvidenceSummaryPreview } from "./EvidenceSummaryExport";
import { EvidenceAttemptAccounting } from "./EvidenceAttemptAccounting";

type Detail = Awaited<ReturnType<typeof api.getDetailedLearnerEvidence>>[number];
type Legacy = Awaited<ReturnType<typeof api.getLearnerEvidence>>[number];
type Skill = { kind: "detail"; data: Detail } | { kind: "legacy"; data: Legacy };

const attempts = (skill: Skill) => skill.kind === "detail" ? skill.data.independent_attempts : skill.data.attempts;
const accuracy = (skill: Skill) => skill.kind === "detail" ? skill.data.independent_accuracy : skill.data.accuracy;
type Metrics = Awaited<ReturnType<typeof api.retentionMetrics>>;

export default function EvidencePage() {
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const { locale } = useTranslation();
  const english = locale === "en";
  const [skills, setSkills] = React.useState<Skill[] | null>(null);
  const [metrics, setMetrics] = React.useState<Metrics | null>(null);
  const [skillsFailed, setSkillsFailed] = React.useState(false);
  const [metricsFailed, setMetricsFailed] = React.useState(false);
  const [legacy, setLegacy] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState("accuracy");
  // Keep local edits with this page/account, not with the filtered cards.
  // The platform layout remounts this workspace on session generation changes.
  const [previews, setPreviews] = React.useState<Map<string, EvidenceSummaryPreview>>(() => new Map());
  function updatePreview(objectiveId: string, preview: EvidenceSummaryPreview | null) {
    if (!isCurrentAuthSession(sessionEpoch)) return;
    setPreviews(previous => {
      const next = new Map(previous);
      if (preview === null) next.delete(objectiveId);
      else next.set(objectiveId, preview);
      return next;
    });
  }
  const [revision, setRevision] = React.useState(0);
  const [offline, setOffline] = React.useState(false);
  const [skillsPending, setSkillsPending] = React.useState(true);
  const [metricsPending, setMetricsPending] = React.useState(true);
  const requestEpoch = React.useRef(0);
  const hadDetail = React.useRef(false);

  React.useEffect(() => {
    const onOffline = () => {
      requestEpoch.current += 1; // Ignore any responses from the interrupted load.
      setOffline(true);
      setSkillsFailed(true); setMetricsFailed(true);
      setSkillsPending(false); setMetricsPending(false);
    };
    const onOnline = () => setOffline(false); // No automatic request.
    if (navigator.onLine === false) onOffline();
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  React.useEffect(() => {
    if (!isCurrentAuthSession(sessionEpoch) || navigator.onLine === false) {
      setSkillsFailed(true); setMetricsFailed(true);
      setSkillsPending(false); setMetricsPending(false);
      return;
    }
    let current = true;
    const epoch = ++requestEpoch.current;
    const valid = () => current && requestEpoch.current === epoch && isCurrentAuthSession(sessionEpoch);
    setSkillsPending(true); setMetricsPending(true);
    api.getDetailedLearnerEvidence().then(data => {
      if (valid()) {
        hadDetail.current = true;
        setSkills(data.map(item => ({ kind: "detail", data: item })));
        setLegacy(false); setSkillsFailed(false);
      }
    }).catch(async (failure: unknown) => {
      if (!valid()) return;
      // Once detailed observations exist, do not erase them and their local edits
      // by replacing them with an older/incomplete endpoint on a failed refresh.
      if (hadDetail.current || !(failure instanceof ApiError && failure.status === 404)) {
        setSkillsFailed(true);
        return;
      }
      try {
        const data = await api.getLearnerEvidence();
        if (valid()) { setSkills(data.map(item => ({ kind: "legacy", data: item }))); setLegacy(true); setSkillsFailed(false); }
      } catch {
        if (valid()) setSkillsFailed(true);
      }
    }).finally(() => { if (valid()) setSkillsPending(false); });
    api.retentionMetrics().then(data => {
      if (valid()) { setMetrics(data); setMetricsFailed(false); }
    }).catch(() => { if (valid()) setMetricsFailed(true); })
      .finally(() => { if (valid()) setMetricsPending(false); });
    return () => { current = false; };
  }, [revision, sessionEpoch]);

  const filtered = (skills ?? []).filter(skill =>
    (skill.data.objective_id + (skill.kind === "detail" ? " " + skill.data.title : "")).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === "attempts" ? attempts(b) - attempts(a) : (accuracy(a) ?? 2) - (accuracy(b) ?? 2))
      || a.data.objective_id.localeCompare(b.data.objective_id));
  const visibleIds = new Set(filtered.map(skill => skill.data.objective_id));
  const hiddenPreviews = (skills ?? []).filter(skill => skill.kind === "detail" &&
    previews.has(skill.data.objective_id) && !visibleIds.has(skill.data.objective_id)).length;

  const retry = (section: "overall" | "objectives") => {
    document.getElementById(`evidence-${section}`)?.focus();
    if (!isCurrentAuthSession(sessionEpoch) || offline || navigator.onLine === false || skillsPending || metricsPending) return;
    setSkillsPending(true); setMetricsPending(true); setRevision(value => value + 1);
  };

  return (
    <section aria-labelledby="evidence-page-title" className="mx-auto w-full min-w-0 max-w-4xl space-y-6 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">{english ? "Learning evidence" : "Навчальні докази"}</p>
        <h1 id="evidence-page-title" className="mt-1 break-words text-2xl sm:text-3xl font-bold text-stone-900">{english ? "What can I verify independently?" : "Що я можу перевірити самостійно?"}</h1>
        <p className="mt-2 text-sm text-stone-600">
          {english ? "Before accepting AI-generated code, you need to verify its behavior. These are observed answers only, not credit for opened lessons or self-ratings." : "Перед тим як прийняти код від AI, потрібно вміти перевірити його поведінку. Тут лише спостережувані відповіді, без балів за відкриті уроки або самооцінки."}
        </p>
        <Link href="/reviews" className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
          {english ? "Collect new evidence in review →" : "Зібрати нові докази в повторенні →"}
        </Link>
      </header>

      {(offline || skillsFailed || metricsFailed || skillsPending || metricsPending) && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        {offline ? (english ? "Offline. Previously loaded observations and edited summaries stay in this open page. Reconnect and retry manually; do not reload." : "Немає з’єднання. Раніше завантажені спостереження та редаговані підсумки залишаються на цій відкритій сторінці. Після відновлення зв’язку повторіть вручну; не оновлюйте сторінку.") : (skillsPending || metricsPending) ? (english ? "Checking for updated observations. Existing figures are not yet confirmed fresh." : "Перевіряємо оновлені спостереження. Актуальність наявних показників ще не підтверджено.") : (english ? "Some data could not refresh. Existing figures remain visible but their freshness is unconfirmed." : "Деякі дані не вдалося оновити. Наявні показники залишаються видимими, але їх актуальність не підтверджено.")}
        <button type="button" disabled={offline || skillsPending || metricsPending} onClick={() => retry("overall")} className="ml-2 min-h-11 font-semibold underline disabled:opacity-50">{english ? "Retry loading" : "Повторити завантаження"}</button>
      </div>}
      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 sm:p-5">
        <h2 id="evidence-overall" tabIndex={-1} className="text-lg font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Overall learning context" : "Загальний контекст навчання"}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {english ? "These observations span all skills, not an individual objective below. Categories may overlap." : "Ці показники охоплюють всі ваші навички, а не окрему навичку з таблиці. Категорії можуть перетинатися."}
        </p>
        <p className="sr-only" role="status" aria-atomic="true">{metrics && (offline || metricsFailed || metricsPending) ? (english ? "Previous overall data, freshness unconfirmed." : "Попередні загальні дані, актуальність не підтверджено.") : metricsFailed ? (english ? "Overall metrics are unavailable." : "Загальні показники недоступні.") : !metrics ? (english ? "Loading observations…" : "Завантажуємо спостереження…") : metrics.sample_count === 0 ? (english ? "No review or practice answers yet." : "Ще немає відповідей у повторенні або практиці.") : (english ? "Overall observations available." : "Загальні спостереження доступні.")}</p>
        {metrics && (offline || metricsFailed || metricsPending) && <p className="mt-2 text-xs text-amber-800">{english ? "Previously loaded overall snapshot; freshness unconfirmed." : "Раніше завантажений загальний знімок; актуальність не підтверджено."}</p>}
        {metricsFailed && !metrics ? (
          <p className="mt-3 text-sm">{english ? "Overall metrics are unavailable. " : "Загальні показники недоступні. "}<button type="button" onClick={() => retry("overall")}
            disabled={offline || skillsPending || metricsPending} className="min-h-11 font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">{english ? "Retry" : "Повторити"}</button></p>
        ) : !metrics ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "Loading observations…" : "Завантажуємо спостереження…"}</p>
        ) : metrics.sample_count === 0 ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "No review or practice answers yet." : "Ще немає відповідей у повторенні або практиці."}</p>
        ) : (
          <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-4">
            {[
              [english ? "Independent correct" : "Самостійно правильно", metrics.verified_independent],
              [english ? "Assisted or partial" : "З допомогою або частково", metrics.assisted_or_partial],
              [english ? "Transfer to a new variant" : "Перенос на новий варіант", metrics.transfer_on_new_variant],
              [english ? "Recall after ≥24h" : "Відтворено через ≥24 год", metrics.delayed_verified],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 break-words rounded-xl bg-stone-50 p-3">
                <dt className="text-xs text-stone-600">{label}</dt>
                <dd className="mt-1 break-words text-xl sm:text-2xl font-bold tabular-nums text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {metrics && <EvidenceAttemptAccounting metrics={metrics} english={english}
          freshnessUnconfirmed={offline || metricsFailed || metricsPending} />}
      </section>

      <ObjectiveCoverageObservations key={`coverage-${sessionEpoch}`} sessionEpoch={sessionEpoch} locale={english ? "en" : "uk"} offline={offline} />
      <WeeklyReviewObservations key={`weekly-${sessionEpoch}`} sessionEpoch={sessionEpoch} locale={english ? "en" : "uk"} offline={offline} />
      <RevisitObservations key={`revisit-${sessionEpoch}`} sessionEpoch={sessionEpoch} locale={english ? "en" : "uk"} offline={offline} />
      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 sm:p-5">
        <h2 id="evidence-objectives" tabIndex={-1} className="text-lg font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Individual learning objectives" : "Окремі цілі навчання"}</h2>
        {english && <p className="mt-1 [overflow-wrap:anywhere] text-xs text-stone-500">Authored objective titles appear in the original course language.</p>}
        <p className="mt-1 text-sm text-stone-600">
          {english ? "Historical observations for authored objectives, not mastery of the current revision. Independent and assisted answers are counted separately. Transfer means a correct independent answer on a fresh authored practice variant after a verified success; delayed recall is a correct daily review answer at least 24 hours after a verified success. Response time is not an ability rating." : "Це історичні спостереження за авторськими цілями, а не оцінка засвоєння поточної редакції. Самостійні та підказані відповіді рахуються окремо. Перенос — правильне незалежне виконання нового авторського варіанта після підтвердженого успіху; відкладене відтворення — правильна відповідь у плановому повторенні щонайменше через 24 години після підтвердженого успіху. Час не є оцінкою здібностей."}
        </p>
        {legacy && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{english ? "The detailed API is unavailable; only the older independent observations appear below. Missing labels and counts are not inferred; editable exports require the detailed API." : "Детальний API ще недоступний: нижче лише старі незалежні спостереження. Назви та інші показники не відновлюються зі здогадів; редагований експорт потребує детального API."}</p>}
        <p className="sr-only" role="status" aria-atomic="true">{skills && (offline || skillsFailed || skillsPending) ? (english ? "Previous objectives, freshness unconfirmed." : "Попередні цілі, актуальність не підтверджено.") : skillsFailed ? (english ? "Could not load evidence." : "Не вдалося отримати докази.") : !skills ? (english ? "Loading objectives…" : "Завантажуємо цілі…") : skills.length === 0 ? (english ? "No verified observations yet." : "Немає доступних перевірених спостережень.") : (english ? "Objectives available." : "Цілі доступні.")}</p>
        {skills && (offline || skillsFailed || skillsPending) && <p className="mt-2 text-xs text-amber-800">{english ? "Previously loaded objectives; freshness unconfirmed." : "Раніше завантажені цілі; актуальність не підтверджено."}</p>}
        {skillsFailed && !skills ? (
          <p className="mt-3 text-sm">{english ? "Could not load evidence. " : "Не вдалося отримати докази. "}<button type="button" onClick={() => retry("objectives")}
            disabled={offline || skillsPending || metricsPending} className="min-h-11 font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">{english ? "Retry" : "Повторити"}</button></p>
        ) : !skills ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "Loading objectives…" : "Завантажуємо цілі…"}</p>
        ) : skills.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "No verified observations yet. This does not mean you do not know the material." : "Немає доступних перевірених спостережень. Це не означає, що ви не знаєте матеріал."}</p>
        ) : (
          <>
            <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-stone-700">
                {english ? "Search by title or objective code" : "Пошук назви або коду цілі"}
                <input id="evidence-objective-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="pc-1…"
                  className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-indigo-500" />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-stone-700">
                {english ? "Sort by" : "Сортувати"}
                <select value={sort} onChange={e => setSort(e.target.value)}
                  className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-indigo-500">
                  <option value="accuracy">{english ? "Lower observed accuracy" : "Нижча спостережувана точність"}</option>
                  <option value="attempts">{english ? "More verified attempts" : "Більше перевірених спроб"}</option>
                </select>
              </label>
            </div>
            <p role="status" aria-atomic="true" className="mt-4 text-sm text-stone-600">{filtered.length === 0 ? (english ? "No matches." : "Немає збігів.") : english ? `${filtered.length} of ${skills.length} objectives shown` : `Показано ${filtered.length} із ${skills.length} цілей`}</p>
            {hiddenPreviews > 0 && <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
              <p role="status">{english ? "Some of your open previews are hidden by the search. Your edits remain on this page." : "Деякі відкриті перегляди приховано пошуком. Ваші зміни залишаються на цій сторінці."}</p>
              <button type="button" className="min-h-11 font-semibold underline focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => {
                setQuery("");
                document.getElementById("evidence-objective-search")?.focus();
              }}>{english ? `Show hidden previews (${hiddenPreviews})` : `Показати приховані перегляди (${hiddenPreviews})`}</button>
            </div>}
            {filtered.length > 0 && (
              <div className="mt-3 min-w-0 space-y-3">
                {filtered.map(skill => {
                  const count = attempts(skill);
                  const rate = accuracy(skill);
                  const title = skill.kind === "detail" ? skill.data.title : skill.data.objective_id;
                  return (
                    <article key={skill.data.objective_id} className="min-w-0 rounded-xl border border-stone-200 p-3 sm:p-4">
                      <h3 className="[overflow-wrap:anywhere] font-semibold text-stone-900">{title}</h3>
                      {skill.kind === "detail" && (
                        <>
                          <p className="mt-1 text-xs text-stone-500">
                            {skill.data.objective_id} · {english ? "current objective revision" : "поточна редакція цілі"} {skill.data.current_content_revision}
                            {" "}· {english ? "historical answers may refer to earlier revisions." : "історичні відповіді можуть стосуватися попередніх редакцій."}
                          </p>
                          {skill.data.lesson_id && <Link href={`/lessons/${encodeURIComponent(skill.data.lesson_id)}`}
                            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Open lesson" : "Відкрити урок"}</Link>}
                        </>
                      )}
                      <dl className="mt-3 grid min-w-0 grid-cols-1 gap-3 text-sm min-[380px]:grid-cols-2 sm:grid-cols-4 [&>div]:min-w-0 [&>div]:break-words">
                        <div><dt className="text-xs text-stone-600">{english ? "Independent" : "Самостійно"}</dt>
                          <dd className="font-semibold tabular-nums">{rate === null ? (english ? "No sample" : "Немає вибірки") : `${Math.round(rate * 100)}%`}</dd>
                          <dd className="text-xs text-stone-500">{skill.kind === "detail" ? (english ? `${skill.data.independent_correct} correct of ${count}` : `${skill.data.independent_correct} правильних із ${count}`) : (english ? `${count} attempts` : `${count} спроб`)}</dd>
                        </div>
                        {skill.kind === "detail" && <>
                          <div><dt className="text-xs text-stone-600">{english ? "Assisted" : "З допомогою"}</dt><dd className="font-semibold tabular-nums">{skill.data.assisted_correct} {english ? "of" : "із"} {skill.data.assisted_attempts}</dd></div>
                          <div><dt className="text-xs text-stone-600">{english ? "Transfer" : "Перенос"}</dt><dd className="font-semibold tabular-nums">{skill.data.transfer_correct} {english ? "successes" : "успіхів"}</dd></div>
                          <div><dt className="text-xs text-stone-600">{english ? "Delayed recall" : "Відкладено"}</dt><dd className="font-semibold tabular-nums">{skill.data.delayed_correct} {english ? "successes" : "успіхів"}</dd></div>
                        </>}
                      </dl>
                      <p className="mt-2 text-xs text-stone-500">{english ? "Average independent response time:" : "Середній час самостійної відповіді:"} {skill.data.average_seconds === null ? (english ? "no sample" : "немає вибірки") : `${skill.data.average_seconds} ${english ? "s" : "с"}`}</p>
                      {skill.kind === "detail" && <EvidenceSummaryExport evidence={skill.data} english={english} freshnessUnconfirmed={offline || skillsFailed || skillsPending}
                        preview={previews.get(skill.data.objective_id) ?? null} onPreviewChange={preview => updatePreview(skill.data.objective_id, preview)} />}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </section>
  );
}
