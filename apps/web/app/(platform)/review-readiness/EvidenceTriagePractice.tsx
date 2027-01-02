"use client";

import { useState } from "react";
import { evidenceClassifications, evidenceTriage, type EvidenceClaimId, type EvidenceClassification } from "./evidenceTriage";

export function EvidenceTriagePractice({ locale }: { locale: "en" | "uk" }) {
  const english = locale === "en";
  const t = (en: string, uk: string) => english ? en : uk;
  const scenario = evidenceTriage[locale];
  const [choices, setChoices] = useState<Partial<Record<EvidenceClaimId, EvidenceClassification>>>({});
  const [reviewed, setReviewed] = useState(false);
  const labels: Record<EvidenceClassification, string> = {
    "example-only": t("Supports the shown example only", "Підтримує лише наданий приклад"),
    missing: t("Missing necessary evidence", "Бракує необхідного доказу"),
    contradiction: t("Contradicts the expected result", "Суперечить очікуваному результату"),
  };
  const allChosen = scenario.claims.every(claim => Boolean(choices[claim.id]));

  return (
    <details className="min-w-0 rounded-2xl border border-indigo-200 bg-white p-4 sm:p-5">
      <summary className="min-h-11 cursor-pointer font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
        {t("Practice: evaluate incomplete test claims (no model needed)", "Практика: оцінювання неповних тверджень про тести (без моделі)")}
      </summary>
      <section aria-label={t("Synthetic claim evidence exercise", "Навчальна вправа з доказами тверджень")} className="min-w-0 space-y-4">
        <p className="text-sm text-stone-600">
          {t("Read one fictional change report, compare each claim with the exact example provided, and identify the next verification action. All examples below are authored, not executed. Nothing here populates your real review board or changes mastery.", "Прочитай один вигаданий звіт про зміну, зістав кожне твердження з наданим конкретним прикладом і визнач наступну перевірку. Усі приклади закладені авторами, не виконані. Ця вправа не заповнює твою реальну дошку огляду й не змінює майстерність.")}
        </p>
        <div className="min-w-0 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-800">
          <p><strong>{t("Requirement:", "Вимога:")}</strong> {scenario.requirement}</p>
          <p>{scenario.reportedClaim}</p>
        </div>
        <div className="grid min-w-0 gap-3 lg:grid-cols-3">
          {scenario.claims.map((claim, index) => (
            <div key={claim.id} className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-white p-3 text-sm [overflow-wrap:anywhere]">
              <h3 className="font-semibold text-stone-900">{index + 1}. {claim.claim}</h3>
              <p><strong>{t("Provided example:", "Наданий приклад:")}</strong> {claim.fixture}</p>
              <p><strong>{t("Acceptance criterion:", "Критерій приймання:")}</strong> {claim.criterion}</p>
              <label className="block font-medium text-stone-800">
                {t("Evidence classification", "Класифікація доказу")} {index + 1}
                <select
                  value={choices[claim.id] ?? ""}
                  onChange={event => {
                    const next = evidenceClassifications.find(value => value === event.target.value);
                    setChoices(previous => ({ ...previous, [claim.id]: next }));
                    setReviewed(false);
                  }}
                  className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-stone-300 bg-white p-2 text-sm"
                >
                  <option value="">{t("Choose…", "Обери…")}</option>
                  {evidenceClassifications.map(value => <option key={value} value={value}>{labels[value]}</option>)}
                </select>
              </label>
              {reviewed && <div className="space-y-2 rounded-lg bg-indigo-50 p-2 text-sm text-stone-800">
                <p className="font-semibold">{choices[claim.id] === claim.reference
                  ? t("Matches the authored interpretation.", "Збігається з авторським трактуванням.")
                  : t("Reconsider this claim.", "Переглянь це твердження.")}</p>
                <p><strong>{t("Reference:", "Еталон:")}</strong> {labels[claim.reference]}</p>
                <p>{claim.explanation}</p>
                <p><strong>{t("Next check:", "Наступна перевірка:")}</strong> {claim.nextCheck}</p>
              </div>}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!allChosen} onClick={() => setReviewed(true)} className="min-h-11 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {t("Review my classifications", "Перевірити мою класифікацію")}
          </button>
          <button type="button" onClick={() => { setChoices({}); setReviewed(false); }} className="min-h-11 px-3 py-2 text-sm font-semibold text-indigo-700 underline">
            {t("Reset practice choices", "Скинути вибір у вправі")}
          </button>
        </div>
        {reviewed && <div role="status" className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-800">
          <p className="font-semibold">{t("Suggested follow-up (authored)", "Пропонована наступна дія (авторська)")}</p>
          <p className="mt-1">{scenario.followup}</p>
          <p className="mt-1 text-xs text-stone-600">{t("This is practice feedback, not an executed test, AI judgment or verified mastery.", "Це навчальне пояснення, не виконаний тест, оцінка AI чи підтверджена майстерність.")}</p>
        </div>}
      </section>
    </details>
  );
}
