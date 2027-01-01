"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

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

  const retry = () => {
    setSkillsFailed(false); setMetricsFailed(false); setRevision(value => value + 1);
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">{english ? "Learning evidence" : "Навчальні докази"}</p>
        <h1 className="mt-1 text-3xl font-bold text-stone-900">{english ? "What can I verify independently?" : "Що я можу перевірити самостійно?"}</h1>
        <p className="mt-2 text-sm text-stone-600">
          {english ? "Before accepting AI-generated code, you need to verify its behavior. These are observed answers only, not credit for opened lessons or self-ratings." : "Перед тим як прийняти код від AI, потрібно вміти перевірити його поведінку. Тут лише спостережувані відповіді, без балів за відкриті уроки або самооцінки."}
        </p>
        <Link href="/reviews" className="mt-4 inline-flex rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white">
          {english ? "Collect new evidence in review →" : "Зібрати нові докази в повторенні →"}
        </Link>
      </header>

      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-bold text-stone-900">{english ? "Overall learning context" : "Загальний контекст навчання"}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {english ? "These observations span all skills, not an individual objective below. Categories may overlap." : "Ці показники охоплюють всі ваші навички, а не окрему навичку з таблиці. Категорії можуть перетинатися."}
        </p>
        {metricsFailed ? (
          <p role="status" className="mt-3 text-sm">{english ? "Overall metrics are unavailable. " : "Загальні показники недоступні. "}<button type="button" onClick={retry}
            className="font-semibold text-indigo-700 underline">{english ? "Retry" : "Повторити"}</button></p>
        ) : !metrics ? (
          <p role="status" className="mt-3 text-sm text-stone-600">{english ? "Loading observations…" : "Завантажуємо спостереження…"}</p>
        ) : metrics.sample_count === 0 ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "No review or practice answers yet." : "Ще немає відповідей у повторенні або практиці."}</p>
        ) : (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [english ? "Independent correct" : "Самостійно правильно", metrics.verified_independent],
              [english ? "Assisted or partial" : "З допомогою або частково", metrics.assisted_or_partial],
              [english ? "Transfer to a new variant" : "Перенос на новий варіант", metrics.transfer_on_new_variant],
              [english ? "Recall after ≥24h" : "Відтворено через ≥24 год", metrics.delayed_verified],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-stone-50 p-3">
                <dt className="text-xs text-stone-600">{label}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-bold text-stone-900">{english ? "Individual learning objectives" : "Окремі цілі навчання"}</h2>
        {english && <p className="mt-1 text-xs text-stone-500">Authored objective titles appear in the original course language.</p>}
        <p className="mt-1 text-sm text-stone-600">
          {english ? "Historical observations for authored objectives, not mastery of the current revision. Independent and assisted answers are counted separately. Transfer means a correct independent answer on a fresh authored practice variant after a verified success; delayed recall is a correct daily review answer at least 24 hours after a verified success. Response time is not an ability rating." : "Це історичні спостереження за авторськими цілями, а не оцінка засвоєння поточної редакції. Самостійні та підказані відповіді рахуються окремо. Перенос — правильне незалежне виконання нового авторського варіанта після підтвердженого успіху; відкладене відтворення — правильна відповідь у плановому повторенні щонайменше через 24 години після підтвердженого успіху. Час не є оцінкою здібностей."}
        </p>
        {legacy && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{english ? "The detailed API is unavailable; only the older independent observations appear below. Missing labels and counts are not inferred." : "Детальний API ще недоступний: нижче лише старі незалежні спостереження. Назви та інші показники не відновлюються зі здогадів."}</p>}
        {skillsFailed ? (
          <p role="status" className="mt-3 text-sm">{english ? "Could not load evidence. " : "Не вдалося отримати докази. "}<button type="button" onClick={retry}
            className="font-semibold text-indigo-700 underline">{english ? "Retry" : "Повторити"}</button></p>
        ) : !skills ? (
          <p role="status" className="mt-3 text-sm text-stone-600">{english ? "Loading objectives…" : "Завантажуємо цілі…"}</p>
        ) : skills.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">{english ? "No verified observations yet. This does not mean you do not know the material." : "Немає доступних перевірених спостережень. Це не означає, що ви не знаєте матеріал."}</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700">
                {english ? "Search by title or objective code" : "Пошук назви або коду цілі"}
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="pc-1…"
                  className="rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700">
                {english ? "Sort by" : "Сортувати"}
                <select value={sort} onChange={e => setSort(e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal">
                  <option value="accuracy">{english ? "Lower observed accuracy" : "Нижча спостережувана точність"}</option>
                  <option value="attempts">{english ? "More verified attempts" : "Більше перевірених спроб"}</option>
                </select>
              </label>
            </div>
            {filtered.length === 0 ? <p className="mt-4 text-sm text-stone-600">{english ? "No matches." : "Немає збігів."}</p> : (
              <div className="mt-4 space-y-3">
                {filtered.map(skill => {
                  const count = attempts(skill);
                  const rate = accuracy(skill);
                  const title = skill.kind === "detail" ? skill.data.title : skill.data.objective_id;
                  return (
                    <article key={skill.data.objective_id} className="rounded-xl border border-stone-200 p-4">
                      <h3 className="font-semibold text-stone-900">{title}</h3>
                      {skill.kind === "detail" && (
                        <>
                          <p className="mt-1 text-xs text-stone-500">
                            {skill.data.objective_id} · {english ? "current objective revision" : "поточна редакція цілі"} {skill.data.current_content_revision}
                            {" "}· {english ? "historical answers may refer to earlier revisions." : "історичні відповіді можуть стосуватися попередніх редакцій."}
                          </p>
                          {skill.data.lesson_id && <Link href={`/lessons/${encodeURIComponent(skill.data.lesson_id)}`}
                            className="mt-1 inline-block text-sm font-semibold text-indigo-700 underline">{english ? "Open lesson" : "Відкрити урок"}</Link>}
                        </>
                      )}
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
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
