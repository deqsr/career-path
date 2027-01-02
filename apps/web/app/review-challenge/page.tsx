"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { PublicLanguageChoice } from "../PublicLanguageChoice";
import { challenges, choiceFeedback, resultFeedback, resultInterpretations, type Challenge, type ResultInterpretation } from "./cases";

function InterpretResult({ challenge, english }: { challenge: Challenge; english: boolean }) {
  const t = (en: string, uk: string) => english ? en : uk;
  const [choice, setChoice] = useState<ResultInterpretation | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const labels: Record<ResultInterpretation, string> = {
    "example-only": t("Supports this example only", "Підтримує лише цей приклад"),
    missing: t("Necessary evidence is still missing", "Необхідного доказу досі бракує"),
    contradiction: t("Contradicts the requirement", "Суперечить вимозі"),
  };
  const feedback = resultFeedback(challenge, choice);
  return <details className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 sm:p-4">
    <summary className="min-h-11 cursor-pointer font-semibold text-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">{t("Next step: inspect an example result", "Наступний крок: переглянути приклад результату")}</summary>
    <p className="text-xs text-stone-600">{t("This follow-up is a fixed authored result, not a test run. Compare it with the original requirement.", "Це фіксований навчальний результат, а не запуск тесту. Зістав його з початковою вимогою.")}</p>
    <p className="rounded-lg border border-stone-200 bg-white p-3 text-sm text-stone-800 [overflow-wrap:anywhere]"><strong>{t("Provided result:", "Наданий результат:")}</strong> {challenge.followUp.result}</p>
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold text-sm">{t("What does this result support?", "Що підтверджує цей результат?")}</legend>
      {resultInterpretations.map(value => <label key={value} className="flex min-h-12 min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-stone-300 bg-white p-3 text-sm has-[:checked]:border-indigo-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-600">
        <input type="radio" name={`result-${challenge.id}`} checked={choice === value} onChange={() => { setChoice(value); setReviewed(false); }} className="mt-0.5 size-5 shrink-0 accent-indigo-700" />
        <span className="min-w-0 break-words">{labels[value]}</span>
      </label>)}
    </fieldset>
    <button type="button" disabled={feedback === "missing"} onClick={() => setReviewed(true)} className="min-h-11 rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{t("Check my interpretation", "Перевірити моє трактування")}</button>
    {reviewed && <div role="status" aria-atomic="true" className="space-y-2 rounded-lg border border-stone-200 bg-white p-3 text-sm text-stone-800">
      <p className="font-semibold">{feedback === "better" ? t("Fits the authored interpretation.", "Збігається з авторським трактуванням.") : t("Reconsider the provided result.", "Переглянь наданий результат.")}</p>
      <p><strong>{t("Reference:", "Еталон:")}</strong> {labels[challenge.followUp.reference]}</p>
      <p>{challenge.followUp.explanation}</p>
      <p><strong>{t("Next action:", "Наступна дія:")}</strong> {challenge.followUp.nextAction}</p>
      <p className="text-xs text-stone-600">{t("No test was executed, no score is assigned, and this does not approve a release.", "Тест не виконувався, бали не нараховано, і це не дозвіл на реліз.")}</p>
    </div>}
  </details>;
}

export default function ReviewChallengePage() {
  const { locale } = useTranslation();
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const [choices, setChoices] = useState<Record<string, number>>({});
  return <main className="min-h-screen bg-stone-50 p-4 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-2xl border border-indigo-200 bg-white p-5">
        <div className="flex flex-wrap justify-between items-center gap-2"><Link href="/" className="text-sm text-indigo-700 underline inline-flex min-h-11 items-center">{t("Back to Career Path", "До Career Path")}</Link><PublicLanguageChoice /></div>
        <h1 className="text-3xl font-bold text-stone-900">{t("AI says the tests passed. What would you check?", "AI каже, що тести пройшли. Що перевіриш?")}</h1>
        <p className="mt-3 text-stone-700">{t("Try three short examples of missing evidence. Choose a check, then optionally interpret its authored example result before deciding what remains to verify.", "Спробуй три короткі приклади браку доказів. Обери перевірку, а потім за бажанням розтлумач її навчальний результат, перш ніж визначати, що ще слід перевірити.")}</p>
        <p className="mt-2 text-sm text-stone-500">{t("Synthetic teaching examples only. No code execution, AI requests, score or knowledge assessment.", "Лише навчальні приклади. Без запуску коду, запитів до AI, балів чи оцінки знань.")}</p>
      </header>
      {challenges[locale].map((c, index) => {
        const choice = choices[c.id] ?? null;
        const feedback = choiceFeedback(c, choice);
        return <section key={c.id} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <h2 className="text-xl font-bold">{index + 1}. {c.title}</h2>
          <p className="text-sm text-stone-700"><strong>{t("Requirement:", "Вимога:")}</strong> {c.goal}</p>
          <p className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-800">{c.observation}</p>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold">{t("Which check addresses the evidence gap?", "Яка перевірка допоможе усунути прогалину в доказах?")}</legend>
            {c.choices.map((label, i) => <label key={i} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-stone-300 p-3 text-sm has-[:checked]:border-indigo-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-600">
              <input type="radio" name={c.id} checked={choice === i} onChange={() => setChoices(previous => ({ ...previous, [c.id]: i }))} className="size-5 shrink-0 accent-indigo-700" />
              <span>{label}</span>
            </label>)}
          </fieldset>
          <div role="status" aria-atomic="true" className="text-sm">
            {feedback !== "missing" && <div className={feedback === "better" ? "rounded-lg bg-emerald-50 p-3 text-emerald-900" : "rounded-lg bg-amber-50 p-3 text-amber-900"}>
              <strong>{feedback === "better" ? t("Relevant proposed check. It has not been executed.", "Доречна запропонована перевірка. Її не виконано.") : t("That leaves the key gap open.", "Ключова прогалина залишається.")}</strong> {c.explanation}
            </div>}
          </div>
          {feedback === "better" && <InterpretResult challenge={c} english={locale === "en"} />}
        </section>;
      })}
      <section className="rounded-2xl bg-indigo-50 p-5 space-y-3">
        <p className="text-stone-800">{t("A relevant proposed check is not evidence until you inspect its actual result. Even a matching example does not prove release readiness. Learn to write requirements, read AI changes and document your own verification.", "Доречна запропонована перевірка не є доказом, доки не переглянеш її фактичний результат. Навіть збіг в одному прикладі не доводить готовність релізу. Навчися формулювати вимоги, читати зміни AI та фіксувати власні перевірки.")}</p>
        <Link href="/register" className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-4 text-white font-semibold">{t("Start learning", "Почати навчання")}</Link>
        <button type="button" onClick={() => setChoices({})} className="ml-3 min-h-11 text-indigo-700 underline">{t("Reset choices", "Скинути відповіді")}</button>
      </section>
    </div>
  </main>;
}
