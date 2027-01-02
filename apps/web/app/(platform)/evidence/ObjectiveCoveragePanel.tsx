import Link from "next/link";

export type ObjectiveCoverage = {
  kind: "current_authored_objective_coverage";
  eligible_objectives: number;
  with_independent_observation: number;
  without_independent_observation: number;
  without_observation_with_fresh_variant: number;
  preview_limit: number;
  suggestions: Array<{ objective_id: string; title: string; lesson_id: string; estimated_seconds: number; kind: string }>;
  scope: "enrolled_eligible_current_authored_objectives";
  status: "available" | "no_eligible_objectives";
};

type Props = {
  locale: "en" | "uk";
  status: "idle" | "loading" | "error" | "disabled" | "ready";
  data: ObjectiveCoverage | null;
};

/** Descriptive planning only; caller owns authenticated loading and session state. */
export default function ObjectiveCoveragePanel({ locale, status, data }: Props) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  return <section className="space-y-3 rounded-xl border border-stone-200 p-4" aria-label={t("Current review coverage", "Поточне охоплення повторення")}>
    <h2 className="font-semibold">{t("What has not been independently checked yet?", "Що ще не перевірено самостійно?")}</h2>
    <p className="text-sm text-stone-600">{t("Coverage counts eligible, enrolled authored objectives, not all curriculum topics. A verified independent answer counts as an observation even if it was incorrect. No observation does not mean failure or lack of knowledge; coverage does not measure mastery.", "Охоплення рахує доступні авторські цілі, додані до повторення, а не всі теми курсу. Самостійна перевірена відповідь є спостереженням, навіть якщо вона неправильна. Відсутність спостереження не означає невдачу чи брак знань; охоплення не вимірює засвоєння.")}</p>
    {status !== "ready" || data === null ? <p role="status" className="text-sm text-stone-600">{status === "disabled" ? t("Evidence-based review is disabled.", "Доказове повторення вимкнено.") : status === "loading" ? t("Loading current coverage…", "Завантажуємо поточне охоплення…") : status === "error" ? t("Coverage unavailable. No missing objectives are inferred.", "Охоплення недоступне. Не робимо висновків про неперевірені цілі.") : t("Load observations to see eligible objectives.", "Завантажте спостереження, щоб побачити доступні цілі.")}</p> : data.status === "no_eligible_objectives" ? <p role="status" className="text-sm">{t("No eligible enrolled authored objectives are available yet. This is not an assessment of your knowledge.", "Поки немає доступних авторських цілей, доданих до повторення. Це не оцінка ваших знань.")}</p> : <>
      <dl className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg bg-stone-50 p-3"><dt className="text-xs">{t("Eligible objectives", "Доступні цілі")}</dt><dd className="text-xl font-bold tabular-nums">{data.eligible_objectives}</dd></div>
        <div className="rounded-lg bg-stone-50 p-3"><dt className="text-xs">{t("With an independent observation", "Із самостійним спостереженням")}</dt><dd className="text-xl font-bold tabular-nums">{data.with_independent_observation}</dd></div>
        <div className="rounded-lg bg-stone-50 p-3"><dt className="text-xs">{t("Without an independent observation", "Без самостійного спостереження")}</dt><dd className="text-xl font-bold tabular-nums">{data.without_independent_observation}</dd></div>
      </dl>
      <p className="text-xs text-stone-500">{t("Counts use current authored item versions and verified latest outcomes. They may change after content revisions or reevaluation.", "Підрахунок використовує актуальні версії авторських завдань і останні перевірені результати. Числа можуть змінитися після оновлення матеріалу чи повторної оцінки.")}</p>
      {data.without_independent_observation === 0 ? <p role="status" className="text-sm">{t("Every eligible objective has at least one independent observation. This does not prove mastery.", "Кожна доступна ціль має принаймні одне самостійне спостереження. Це не доказ засвоєння.")}</p> : data.suggestions.length === 0 ? <p role="status" className="text-sm">{t("There are objectives without an observation, but no fresh eligible variant was found for this preview.", "Є цілі без спостережень, але для цього перегляду не знайдено свіжого доступного варіанта.")}</p> : <>
        <h3 className="text-sm font-semibold">{t("Possible next checks", "Можливі наступні перевірки")}</h3>
        <p className="text-sm text-stone-600">{t("Showing", "Показано")} {data.suggestions.length} / {data.without_observation_with_fresh_variant} {t("unobserved objectives with a currently eligible variant not attempted in the last seven days. Preview only; review eligibility is checked again when starting.", "цілей без спостережень із доступним варіантом, який не виконували протягом останніх семи днів. Це лише перегляд; доступність перевіряється знову під час початку повторення.")}</p>
        <ul className="space-y-2">{data.suggestions.map(item => <li key={item.objective_id} className="rounded-lg bg-stone-50 p-3 text-sm">
          <p className="font-medium break-words">{item.title}</p>
          <p className="text-xs text-stone-600">{t("Estimated variant time", "Орієнтовний час варіанта")}: {item.estimated_seconds} {t("s", "с")}</p>
          <Link href={`/reviews?objective=${encodeURIComponent(item.objective_id)}`} className="mr-3 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Check this objective in practice", "Перевірити цю ціль у практиці")}</Link>
          <Link href={`/lessons/${encodeURIComponent(item.lesson_id)}`} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Revisit lesson", "Переглянути урок")}</Link>
        </li>)}</ul>
        <Link href="/reviews" className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Open review to plan practice", "Відкрити повторення для планування практики")}</Link>
      </>}
    </>}
  </section>;
}
