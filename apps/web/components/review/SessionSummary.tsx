"use client";

import { useTranslation } from "@/lib/i18n";

import Link from "next/link";
import { Award, RotateCw, ArrowRight } from "lucide-react";
import type { RetentionSummary } from "@/lib/types";

interface SessionSummaryProps {
  cardsReviewed?: number;
  xpEarned?: number;
  accuracyPercent?: number;
  retention?: RetentionSummary;
  onRestartSession?: () => void;
}

export function SessionSummary({
  cardsReviewed,
  xpEarned,
  accuracyPercent,
  retention,
  onRestartSession,
}: SessionSummaryProps) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  if (retention) {
    const followUps = (retention.follow_up_objectives ?? []).filter(item =>
      (item.observed_status === "partial" || item.observed_status === "incorrect") && item.lesson_id && item.title).slice(0, 3);
    return (
      <section className="mx-auto w-full min-w-0 max-w-2xl space-y-5 rounded-3xl border border-stone-200 bg-white p-3 sm:p-8">
        <h2 id="review-summary-heading" tabIndex={-1} className="text-2xl font-bold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Сесію завершено", "Session complete")}</h2>
        <p className="text-stone-600">
          {retention.finalized} {t("із", "of")} {retention.unique_total} {t("різних завдань опрацьовано.", "distinct tasks processed.")}
          {retention.retry_count > 0 && ` ${t("Додаткових спроб:", "Additional attempts:")} ${retention.retry_count}.`}
        </p>
        <dl className="grid min-w-0 grid-cols-1 min-[380px]:grid-cols-2 gap-3 sm:grid-cols-3">
          {([
            [t("Самостійно перевірено", "Independently verified"), retention.independent],
            [t("Із допомогою або частково", "Assisted or partial"), retention.assisted],
            [t("Самоперевірка", "Self-check"), retention.self_checked],
            [t("Поки не згадав", "Not recalled"), retention.failed],
            [t("Очікують перевірки", "Awaiting verification"), retention.pending],
            [t("Відкладено", "Deferred"), retention.deferred],
          ] as const).map(([label, value]) => (
            <div key={label} className="min-w-0 [overflow-wrap:anywhere] rounded-xl bg-stone-50 p-3">
              <dt className="text-xs text-stone-600">{label}</dt><dd className="text-2xl font-bold text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-950">
          {t("Нараховано за цю сесію:", "Awarded this session:")} +{retention.xp_awarded} XP
        </p>
        {retention.scheduled.length > 0 && <div className="space-y-3">
          <h3 className="text-sm font-bold text-stone-900">{t("Наступні повторення", "Next reviews")}</h3>
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
            {retention.scheduled.map((item, index) => <li key={`${item.title}-${index}`}
              className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className="min-w-0 [overflow-wrap:anywhere] font-medium text-stone-800">{item.title}</span>
              <time dateTime={item.due_at} className="text-stone-600 sm:shrink-0">
                {new Date(item.due_at).toLocaleString("uk-UA", { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </li>)}
          </ul>
        </div>}
        {followUps.length > 0 && <div className="space-y-3">
          <h3 className="text-sm font-bold text-stone-900">{t("Що переглянути після цієї практики", "What to revisit after this practice")}</h3>
          <p className="text-sm text-stone-600">{t("Це конкретні часткові або неправильні самостійні перевірені відповіді з цієї сесії, а не оцінка засвоєння. Перегляньте урок і перевірте припущення на новому прикладі.", "These are actual partial or incorrect independent verified answers from this session, not a mastery estimate. Revisit the lesson and check an assumption on a new example.")}</p>
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-3">
            {followUps.map(item => <li key={item.objective_id} className="space-y-1 py-3 text-sm">
              <p className="break-words font-medium text-stone-800">{item.title}</p>
              <p className="text-xs text-stone-600">{item.observed_status === "partial" ? t("Спостереження: часткова відповідь", "Observed: partial answer") : t("Спостереження: неправильна відповідь", "Observed: incorrect answer")}</p>
              <Link href={`/lessons/${encodeURIComponent(item.lesson_id)}`} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Переглянути урок", "Revisit lesson")}</Link>
            </li>)}
          </ul>
        </div>}
        <p className="text-sm text-stone-600">{t("Недоступна перевірка й самоперевірка не зараховані як самостійно підтверджена відповідь.", "Unavailable checks and self-checks are not counted as independently verified answers.")}</p>
        <Link href="/current" className="inline-flex min-h-11 max-w-full items-center focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white">{t("До навчання", "Back to learning")}</Link>
      </section>
    );
  }
  return (
    <div className="bg-white border border-stone-200/90 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs space-y-8 animate-in zoom-in-95 duration-200">
      {/* Trophy / Success Icon */}
      <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shadow-xs">
        <Award className="w-10 h-10" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          {t("Сесію повторення завершено!", "Review session complete!")}
        </h2>
        <p className="text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
          {t("Практика пригадування показує, що ви пам’ятаєте. Це не доказ тривалого засвоєння.", "Recall practice helps expose what you remember; this is not proof of lasting mastery.")}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
        <div className="space-y-1">
          <div className="text-2xl font-black text-stone-900">{cardsReviewed ?? 0}</div>
          <div className="text-xs text-stone-500 font-medium">{t("Опрацьовано", "Processed")}</div>
        </div>
        <div className="space-y-1 border-x border-stone-200">
          <div className="text-2xl font-black text-emerald-600">{accuracyPercent ?? 0}%</div>
          <div className="text-xs text-stone-500 font-medium">{t("Самооцінка пригадування", "Self-rated recall")}</div>
        </div>
        <div className="space-y-1">
          <div className="text-2xl font-black text-amber-600">+{xpEarned ?? 0}</div>
          <div className="text-xs text-stone-500 font-medium">{t("Балів XP", "XP")}</div>
        </div>
      </div>

      {/* CTA Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href="/current"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-xs transition-all"
        >
          <span>{t("До вивчення курсу", "Back to course")}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>

        {onRestartSession && (
          <button
            type="button"
            onClick={onRestartSession}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>{t("Переглянути ще раз", "Review again")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
