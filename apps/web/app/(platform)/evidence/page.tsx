"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";

type Skill = Awaited<ReturnType<typeof api.getLearnerEvidence>>[number];
type Metrics = Awaited<ReturnType<typeof api.retentionMetrics>>;

export default function EvidencePage() {
  const [skills, setSkills] = React.useState<Skill[] | null>(null);
  const [metrics, setMetrics] = React.useState<Metrics | null>(null);
  const [skillsFailed, setSkillsFailed] = React.useState(false);
  const [metricsFailed, setMetricsFailed] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState("accuracy");
  const [revision, setRevision] = React.useState(0);

  React.useEffect(() => {
    let current = true;
    api.getLearnerEvidence().then(data => { if (current) setSkills(data); })
      .catch(() => { if (current) setSkillsFailed(true); });
    api.retentionMetrics().then(data => { if (current) setMetrics(data); })
      .catch(() => { if (current) setMetricsFailed(true); });
    return () => { current = false; };
  }, [revision]);

  const filtered = (skills ?? []).filter(skill => skill.objective_id.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === "attempts" ? b.attempts - a.attempts : a.accuracy - b.accuracy)
      || a.objective_id.localeCompare(b.objective_id));

  const retry = () => {
    setSkillsFailed(false); setMetricsFailed(false); setRevision(value => value + 1);
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Навчальні докази</p>
        <h1 className="mt-1 text-3xl font-bold text-stone-900">Що я можу перевірити самостійно?</h1>
        <p className="mt-2 text-sm text-stone-600">
          Перед тим як прийняти код від AI, потрібно вміти перевірити його поведінку.
          Тут лише спостережувані відповіді, без балів за відкриті уроки або самооцінки.
        </p>
        <Link href="/reviews" className="mt-4 inline-flex rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white">
          Зібрати нові докази в повторенні →
        </Link>
      </header>

      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-bold text-stone-900">Загальний контекст навчання</h2>
        <p className="mt-1 text-sm text-stone-600">
          Ці показники охоплюють всі ваші навички, а не окрему навичку з таблиці. Категорії можуть перетинатися.
        </p>
        {metricsFailed ? (
          <p role="status" className="mt-3 text-sm">Загальні показники недоступні. <button type="button" onClick={retry}
            className="font-semibold text-indigo-700 underline">Повторити</button></p>
        ) : !metrics ? (
          <p role="status" className="mt-3 text-sm text-stone-600">Завантажуємо спостереження…</p>
        ) : metrics.sample_count === 0 ? (
          <p className="mt-3 text-sm text-stone-600">Ще немає відповідей у повторенні або практиці.</p>
        ) : (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Самостійно правильно", metrics.verified_independent],
              ["З допомогою або частково", metrics.assisted_or_partial],
              ["Перенос на новий варіант", metrics.transfer_on_new_variant],
              ["Відтворено через ≥24 год", metrics.delayed_verified],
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
        <h2 className="text-lg font-bold text-stone-900">Окремі цілі навчання</h2>
        <p className="mt-1 text-sm text-stone-600">
          Цілі позначено кодами курсу. Точність нижче — частка правильних відповідей
          у перевіреній незалежній вибірці, не оцінка засвоєння. Час — середній час відповіді, не оцінка здібностей.
        </p>
        {skillsFailed ? (
          <p role="status" className="mt-3 text-sm">Не вдалося отримати докази. <button type="button" onClick={retry}
            className="font-semibold text-indigo-700 underline">Повторити</button></p>
        ) : !skills ? (
          <p role="status" className="mt-3 text-sm text-stone-600">Завантажуємо цілі…</p>
        ) : skills.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">Немає перевірених незалежних спроб. Це не означає, що ви не знаєте матеріал.</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700">
                Пошук коду цілі
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="pc-1…"
                  className="rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-stone-700">
                Сортувати
                <select value={sort} onChange={e => setSort(e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal">
                  <option value="accuracy">Нижча спостережувана точність</option>
                  <option value="attempts">Більше перевірених спроб</option>
                </select>
              </label>
            </div>
            {filtered.length === 0 ? <p className="mt-4 text-sm text-stone-600">Немає збігів.</p> : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="border-b border-stone-200 text-xs text-stone-600">
                    <tr><th scope="col" className="p-2">Ціль</th><th scope="col" className="p-2">Правильні</th>
                      <th scope="col" className="p-2">Спроби</th><th scope="col" className="p-2">Середній час</th></tr>
                  </thead>
                  <tbody>
                    {filtered.map(skill => (
                      <tr key={skill.objective_id} className="border-b border-stone-100">
                        <th scope="row" className="p-2 font-mono font-medium text-stone-900">{skill.objective_id}</th>
                        <td className="p-2 tabular-nums font-semibold">{Math.round(skill.accuracy * 100)}%</td>
                        <td className="p-2 tabular-nums">{skill.attempts}</td>
                        <td className="p-2 tabular-nums">{skill.average_seconds} с</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
