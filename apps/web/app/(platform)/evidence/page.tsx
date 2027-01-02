"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { EvidenceSummaryExport } from "./EvidenceSummaryExport";

type Detail = Awaited<ReturnType<typeof api.getDetailedLearnerEvidence>>[number];
type Legacy = Awaited<ReturnType<typeof api.getLearnerEvidence>>[number];
type Skill = { kind: "detail"; data: Detail } | { kind: "legacy"; data: Legacy };

const attempts = (skill: Skill) => skill.kind === "detail" ? skill.data.independent_attempts : skill.data.attempts;
const accuracy = (skill: Skill) => skill.kind === "detail" ? skill.data.independent_accuracy : skill.data.accuracy;
type Metrics = Awaited<ReturnType<typeof api.retentionMetrics>>;

export default function EvidencePage() {
  const { locale } = useTranslation();
  const english = locale === "en";
  const [skills, setSkills] = React.useState<Skill[] | null>(null);
  const [metrics, setMetrics] = React.useState<Metrics | null>(null);
  const [skillsFailed, setSkillsFailed] = React.useState(false);
  const [metricsFailed, setMetricsFailed] = React.useState(false);
  const [legacy, setLegacy] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState("accuracy");
  const [revision, setRevision] = React.useState(0);

  React.useEffect(() => {
    let current = true;
    api.getDetailedLearnerEvidence().then(data => {
      if (current) { setSkills(data.map(item => ({ kind: "detail", data: item }))); setLegacy(false); }
    }).catch(async (failure: unknown) => {
      if (!(failure instanceof ApiError && failure.status === 404)) {
        if (current) setSkillsFailed(true);
        return;
      }
      try {
        const data = await api.getLearnerEvidence();
        if (current) { setSkills(data.map(item => ({ kind: "legacy", data: item }))); setLegacy(true); }
      } catch {
        if (current) setSkillsFailed(true);
      }
    });
    api.retentionMetrics().then(data => { if (current) setMetrics(data); })
      .catch(() => { if (current) setMetricsFailed(true); });
    return () => { current = false; };
  }, [revision]);

  const filtered = (skills ?? []).filter(skill =>
    (skill.data.objective_id + (skill.kind === "detail" ? " " + skill.data.title : "")).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === "attempts" ? attempts(b) - attempts(a) : (accuracy(a) ?? 2) - (accuracy(b) ?? 2))
      || a.data.objective_id.localeCompare(b.data.objective_id));

  const retry = (section: "overall" | "objectives") => {
    document.getElementById(`evidence-${section}`)?.focus();
    setSkillsFailed(false); setMetricsFailed(false); setRevision(value => value + 1);
  };

  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl space-y-6 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">{english ? "Learning evidence" : "Навчальні докази"}</p>
        <h1 className="mt-1 break-words text-2xl sm:text-3xl font-bold text-stone-900">{english ? "What can I verify independently?" : "Що я можу перевірити самостійно?"}</h1>
        <p className="mt-2 text-sm text-stone-600">
          {english ? "Before accepting AI-generated code, you need to verify its behavior. These are observed answers only, not credit for opened lessons or self-ratings." : "Перед тим як прийняти код від AI, потрібно вміти перевірити його поведінку. Тут лише спостережувані відповіді, без балів за відкриті уроки або самооцінки."}
        </p>
        <Link href="/reviews" className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
          {english ? "Collect new evidence in review →" : "Зібрати нові докази в повторенні →"}
        </Link>
      </header>

      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 sm:p-5">
        <h2 id="evidence-overall" tabIndex={-1} className="text-lg font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Overall learning context" : "Загальний контекст навчання"}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {english ? "These observations span all skills, not an individual objective below. Categories may overlap." : "Ці показники охоплюють всі ваші навички, а не окрему навичку з таблиці. Категорії можуть перетинатися."}
        </p>
        <p className="sr-only" role="status" aria-atomic="true">{metricsFailed ? (english ? "Overall metrics are unavailable." : "Загальні показники недоступні.") : !metrics ? (english ? "Loading observations…" : "Завантажуємо спостереження…") : metrics.sample_count === 0 ? (english ? "No review or practice answers yet." : "Ще немає відповідей у повторенні або практиці.") : (english ? "Overall observations available." : "Загальні спостереження доступні.")}</p>
        {metricsFailed ? (
          <p className="mt-3 text-sm">{english ? "Overall metrics are unavailable. " : "Загальні показники недоступні. "}<button type="button" onClick={() => retry("overall")}
            className="min-h-11 font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Retry" : "Повторити"}</button></p>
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
      </section>

      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3 sm:p-5">
        <h2 id="evidence-objectives" tabIndex={-1} className="text-lg font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Individual learning objectives" : "Окремі цілі навчання"}</h2>
        {english && <p className="mt-1 [overflow-wrap:anywhere] text-xs text-stone-500">Authored objective titles appear in the original course language.</p>}
        <p className="mt-1 text-sm text-stone-600">
          {english ? "Historical observations for authored objectives, not mastery of the current revision. Independent and assisted answers are counted separately. Transfer means a correct independent answer on a fresh authored practice variant after a verified success; delayed recall is a correct daily review answer at least 24 hours after a verified success. Response time is not an ability rating." : "Це історичні спостереження за авторськими цілями, а не оцінка засвоєння поточної редакції. Самостійні та підказані відповіді рахуються окремо. Перенос — правильне незалежне виконання нового авторського варіанта після підтвердженого успіху; відкладене відтворення — правильна відповідь у плановому повторенні щонайменше через 24 години після підтвердженого успіху. Час не є оцінкою здібностей."}
        </p>
        {legacy && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{english ? "The detailed API is unavailable; only the older independent observations appear below. Missing labels and counts are not inferred; editable exports require the detailed API." : "Детальний API ще недоступний: нижче лише старі незалежні спостереження. Назви та інші показники не відновлюються зі здогадів; редагований експорт потребує детального API."}</p>}
        <p className="sr-only" role="status" aria-atomic="true">{skillsFailed ? (english ? "Could not load evidence." : "Не вдалося отримати докази.") : !skills ? (english ? "Loading objectives…" : "Завантажуємо цілі…") : skills.length === 0 ? (english ? "No verified observations yet." : "Немає доступних перевірених спостережень.") : (english ? "Objectives available." : "Цілі доступні.")}</p>
        {skillsFailed ? (
          <p className="mt-3 text-sm">{english ? "Could not load evidence. " : "Не вдалося отримати докази. "}<button type="button" onClick={() => retry("objectives")}
            className="min-h-11 font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Retry" : "Повторити"}</button></p>
        ) : !skills ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "Loading objectives…" : "Завантажуємо цілі…"}</p>
        ) : skills.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "No verified observations yet. This does not mean you do not know the material." : "Немає доступних перевірених спостережень. Це не означає, що ви не знаєте матеріал."}</p>
        ) : (
          <>
            <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-stone-700">
                {english ? "Search by title or objective code" : "Пошук назви або коду цілі"}
                <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="pc-1…"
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
                      {skill.kind === "detail" && <EvidenceSummaryExport evidence={skill.data} english={english} />}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
