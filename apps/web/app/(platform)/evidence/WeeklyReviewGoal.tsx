"use client";

import { useState } from "react";

export type WeeklyReviewProgress = {
  kind: "weekly_verified_review_observations";
  unit: "attempts";
  timezone: "UTC";
  week_start: string;
  week_end_exclusive: string;
  as_of: string;
  independent_attempts: number;
  independent_correct: number;
  days: Array<{ date: string; independent_attempts: number; independent_correct: number }>;
};
type Props = {
  locale: "en" | "uk";
  status: "idle" | "loading" | "error" | "disabled" | "ready";
  data: WeeklyReviewProgress | null;
};

/** Local planning only. Caller keys this component to the current auth session. */
export default function WeeklyReviewGoal({ locale, status, data }: Props) {
  const [target, setTarget] = useState<number | null>(null);
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const ready = status === "ready" && data !== null;
  return <section aria-label={t("Weekly independent review plan", "План самостійного повторення на тиждень")} className="space-y-3 rounded-xl border border-stone-200 p-4">
    <h2 className="font-semibold">{t("Set a realistic review goal", "Поставте реалістичну ціль повторення")}</h2>
    <p className="text-sm text-stone-600">{t("Choose how many independently checked attempts you want to make this week. Correct and incorrect verified answers both count as practice; the target is a planning aid, not a grade or mastery estimate.", "Оберіть кількість самостійно перевірених спроб на цей тиждень. Правильні й неправильні перевірені відповіді зараховуються як практика; ціль допомагає планувати й не є оцінкою знань.")}</p>
    <label className="flex flex-col gap-1 text-sm font-medium">
      {t("My weekly attempt target (this open page only)", "Моя ціль спроб на тиждень (лише на цій відкритій сторінці)")}
      <select className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 font-normal" value={target ?? ""} onChange={event => setTarget(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{t("No target selected", "Ціль не обрана")}</option>
        {[3, 5, 10, 15, 20, 30].map(value => <option key={value} value={value}>{value} {t("attempts", "спроб")}</option>)}
      </select>
    </label>
    <p className="text-xs text-stone-500">{t("Calendar: Monday–Sunday, UTC. Counts are attempts, not unique items. Only current authored item versions and current verified verdicts qualify; counts can change after content revision or reevaluation.", "Календар: понеділок–неділя, UTC. Рахуються спроби, а не унікальні завдання. Ураховуються лише актуальні версії авторських завдань і чинні перевірені результати; кількість може змінитися після оновлення матеріалу чи повторної оцінки.")}</p>
    {!ready ? <p role="status" className="text-sm text-stone-600">{status === "disabled" ? t("Evidence-based review is disabled.", "Доказове повторення вимкнено.") : status === "loading" ? t("Loading verified observations…", "Завантажуємо перевірені спостереження…") : status === "error" ? t("Weekly observations are unavailable. No progress is inferred.", "Спостереження за тиждень недоступні. Прогрес не припускається.") : t("Load weekly observations to compare with your plan.", "Завантажте спостереження за тиждень, щоб порівняти їх зі своїм планом.")}</p> : <>
      <p className="text-xs text-stone-500">{data.week_start} — {data.week_end_exclusive} {t("(end date excluded, UTC)", "(дата завершення не включена, UTC)")}</p>
      {data.independent_attempts === 0 ? <p role="status" className="text-sm">{t("No eligible verified attempts recorded yet this week.", "Цього тижня ще немає відповідних перевірених спроб.")}</p> : <p role="status" className="text-sm">{t("Verified independent attempts", "Перевірені самостійні спроби")}: <strong>{data.independent_attempts}</strong> · {t("Correct", "Правильно")}: <strong>{data.independent_correct}</strong>/{data.independent_attempts}</p>}
      {target !== null && <div className="space-y-1">
        <p className="text-sm font-medium">{data.independent_attempts} / {target} {t("planned attempts", "запланованих спроб")}</p>
        <progress className="w-full" value={Math.min(data.independent_attempts, target)} max={target} aria-label={t("Progress towards chosen attempt target", "Прогрес до обраної цілі спроб")} />
        <p className="text-xs text-stone-600">{data.independent_attempts >= target ? t("Chosen attempt target reached. This is not a mastery result.", "Обраної цілі спроб досягнуто. Це не оцінка засвоєння.") : t("Attempts remaining to your chosen target", "Залишилося спроб до обраної цілі") + ": " + (target - data.independent_attempts)}</p>
      </div>}
      <ul className="grid gap-2 sm:grid-cols-2" aria-label={t("Daily observations, UTC", "Щоденні спостереження, UTC")}>{data.days.map(day => <li key={day.date} className="rounded-lg bg-stone-50 p-2 text-sm">
        <span className="font-medium">{day.date}</span>{" "}{day.date > data.as_of.slice(0, 10) ? t("Not elapsed yet", "Ще не настав") : <span>{day.independent_attempts} {t("attempts", "спроб")} · {day.independent_correct} {t("correct", "правильно")}</span>}
      </li>)}</ul>
    </>}
  </section>;
}
