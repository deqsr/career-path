type Window = { min_gap_days: number; max_gap_days_exclusive: number | null; pair_count: number; baseline_correct: number; revisit_correct: number; improved: number; declined: number; unchanged: number };
export type RevisitComparison = {
  kind: "paired_authored_item_revisits";
  status: "observed" | "insufficient_comparable_revisits";
  objectives: Array<{ objective_id: string; title: string; windows: Window[] }>;
};

/** Presentation only. The caller owns authenticated loading, error and session states. */
export default function RevisitComparisonPanel({ data, locale }: { data: RevisitComparison; locale: "en" | "uk" }) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const rows = data.objectives.filter(o => o.windows.some(w => w.pair_count > 0));
  return <section aria-label={t("Repeat attempts", "Повторні спроби")} className="space-y-3 rounded-xl border border-stone-200 p-4">
    <h2 className="font-semibold">{t("How did the second attempt compare?", "Як змінився результат другої спроби?")}</h2>
    <p className="text-sm text-stone-600">{t("Compares independent answers to the same version of a question in separate sessions. Familiarity may affect the result; this does not measure mastery or prove learning gains.", "Порівняння самостійних відповідей на ту саму версію питання в різних сесіях. Знайомство з питанням може впливати на результат. Це не оцінка володіння навичкою й не доказ ефекту навчання.")}</p>
    {rows.length === 0 ? <p>{t("No comparable pairs yet. A daily revisit at least seven days later is needed.", "Поки немає порівнюваних пар. Потрібне щоденне повторення щонайменше через сім днів.")}</p> :
      rows.map(o => <article key={o.objective_id} className="space-y-2"><h3 className="font-medium">{o.title}</h3>
        <ul className="space-y-2">{o.windows.map(w => <li key={w.min_gap_days} className="rounded-lg bg-stone-50 p-3 text-sm">
          <strong>{w.max_gap_days_exclusive === null ? w.min_gap_days + "+" : w.min_gap_days + "–" + (w.max_gap_days_exclusive - 1)} {t("days", "днів")}</strong>
          {w.pair_count ? <><p>{t("Comparable pairs", "Порівнювані пари")}: {w.pair_count}. {t("Correct: first → repeat", "Правильні: спочатку → повторно")}: {w.baseline_correct}/{w.pair_count} → {w.revisit_correct}/{w.pair_count}.</p>
          <p>{t("Improved", "Кращий результат")}: {w.improved} · {t("Unchanged", "Без змін")}: {w.unchanged} · {t("Declined", "Гірший результат")}: {w.declined}</p></> :
          <p>{t("No comparable pairs in this interval.", "У цьому інтервалі немає порівнюваних пар.")}</p>}
        </li>)}</ul></article>)}
  </section>;
}
