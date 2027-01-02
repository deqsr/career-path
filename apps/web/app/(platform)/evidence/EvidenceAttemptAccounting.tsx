import type { RetentionMetrics } from "@/lib/types";

type Accounting = Pick<RetentionMetrics, "sample_count" | "accuracy_sample_count" | "verified_independent" |
  "self_checked" | "pending" | "verification_errors">;

function confirmedCount(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Describes returned aggregate counters only: no additional requests or scoring. */
export function EvidenceAttemptAccounting({ metrics, english, freshnessUnconfirmed }: {
  metrics: Accounting;
  english: boolean;
  freshnessUnconfirmed: boolean;
}) {
  const t = (en: string, uk: string) => english ? en : uk;
  const total = confirmedCount(metrics.sample_count);
  const sample = confirmedCount(metrics.accuracy_sample_count);
  const correct = confirmedCount(metrics.verified_independent);
  const selfChecked = confirmedCount(metrics.self_checked);
  const unresolved = confirmedCount(metrics.pending);
  const unavailable = confirmedCount(metrics.verification_errors);
  const show = (value: number | null) => value === null ? t("Unavailable", "Недоступно") : value.toLocaleString(english ? "en" : "uk");
  const rows = [
    {
      title: t("Answer attempts", "Спроби відповіді"),
      value: total,
      description: t("Answers submitted in daily review or practice, not opened lessons.", "Відповіді, надіслані у щоденному повторенні або практиці, а не відкриті уроки."),
    },
    {
      title: t("Eligible independent accuracy sample", "Вибірка для самостійної точності"),
      value: sample,
      description: t("Deterministic, AI-rubric or sandbox evaluations without hints, prior reveal or retry; correct, partial and incorrect results can all enter this sample.", "Детерміновані оцінювання, AI за критеріями або перевірки у пісочниці без підказок, попереднього показу відповіді чи повторної спроби; до вибірки можуть входити правильні, часткові й неправильні результати."),
    },
    {
      title: t("Self-checked answers", "Самоперевірені відповіді"),
      value: selfChecked,
      description: t("Self-check is useful practice, but does not enter independent accuracy.", "Самоперевірка корисна для практики, але не входить до самостійної точності."),
    },
    {
      title: t("Unresolved evaluations", "Непідтверджені оцінювання"),
      value: unresolved,
      description: t("Pending, disputed, missing or unavailable evaluations; not confirmed independent outcomes.", "Очікувані, оскаржені, відсутні або недоступні оцінювання; це не підтверджені самостійні результати."),
    },
    {
      title: t("Verification unavailable", "Перевірка недоступна"),
      value: unavailable,
      description: t("Unavailable evaluations are already included in unresolved evaluations. A verification failure is not evidence that the learner was wrong.", "Недоступні оцінювання вже включено до непідтверджених. Збій перевірки не є доказом неправильної відповіді учня."),
    },
  ];

  return (
    <section aria-labelledby="evidence-attempt-accounting" className="mt-4 space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:p-4">
      <h3 id="evidence-attempt-accounting" className="font-semibold text-stone-900">{t("What counts as independent evidence?", "Що рахується самостійним доказом?")}</h3>
      <p className="text-sm text-stone-600">{t("These are the server's aggregate answer counters. They explain the sample behind the independent-correct count above, not your mastery or a ranking.", "Це загальні лічильники відповідей із сервера. Вони пояснюють вибірку для показника самостійно правильних відповідей вище, а не оцінюють засвоєння чи рейтинг.")}</p>
      {freshnessUnconfirmed && <p role="status" className="text-xs text-amber-900">{t("Previously loaded counters; freshness is unconfirmed.", "Раніше завантажені лічильники; актуальність не підтверджено.")}</p>}
      <div className="rounded-lg border border-indigo-100 bg-white p-3">
        <p className="text-xs font-medium text-stone-600">{t("Independent correct within the eligible sample", "Самостійно правильні у відповідній вибірці")}</p>
        {sample === 0 ? <p className="mt-1 text-sm text-stone-700">{t("No eligible independent sample yet; no accuracy is inferred.", "Ще немає відповідної самостійної вибірки; точність не визначаємо.")}</p>
          : sample !== null && correct !== null && correct <= sample ? <p className="mt-1 font-semibold tabular-nums text-stone-900">{show(correct)} {t("of", "із")} {show(sample)}</p>
            : <p className="mt-1 text-sm text-stone-700">{t("The sample or correct count is unavailable; no accuracy is inferred.", "Вибірка або кількість правильних відповідей недоступна; точність не визначаємо.")}</p>}
      </div>
      <dl className="grid min-w-0 gap-2 sm:grid-cols-2">
        {rows.map(row => (
          <div key={row.title} className="min-w-0 rounded-lg border border-stone-200 bg-white p-3">
            <dt className="text-xs font-semibold text-stone-700">{row.title}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums text-stone-900">{show(row.value)}</dd>
            <dd className="mt-1 text-xs leading-relaxed text-stone-600">{row.description}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs leading-relaxed text-stone-600">{t("Do not add the categories together: they overlap. In particular, partial independent answers may enter the accuracy sample and the assisted-or-partial counter. Wait for confirmed evaluations before drawing conclusions.", "Не підсумовуйте категорії: вони перетинаються. Зокрема, часткові самостійні відповіді можуть входити і до вибірки точності, і до лічильника допомоги або часткових результатів. Дочекайтеся підтвердження оцінювань перед висновками.")}</p>
    </section>
  );
}
