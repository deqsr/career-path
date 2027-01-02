import type { Case } from "./cases";

export type DebuggingTrial = {
  caseId: string;
  causeId: string;
  experimentId: string;
};

function resolveTrial(scenario: Case, trial: DebuggingTrial) {
  if (trial.caseId !== scenario.id) return null;
  const cause = scenario.causes.find(item => item.id === trial.causeId);
  const experiment = scenario.experiments.find(item => item.id === trial.experimentId);
  return cause && experiment ? { cause, experiment } : null;
}

export function DebuggingAttemptComparison({ scenario, previous, current, english }: {
  scenario: Case;
  previous: DebuggingTrial;
  current: DebuggingTrial;
  english: boolean;
}) {
  const t = (en: string, uk: string) => english ? en : uk;
  const earlier = resolveTrial(scenario, previous);
  const latest = resolveTrial(scenario, current);
  if (!earlier || !latest) return null;

  const changedCause = previous.causeId !== current.causeId;
  const changedExperiment = previous.experimentId !== current.experimentId;
  const changeNote = changedCause && changedExperiment
    ? t("Both choices changed. Separate what the experiment actually distinguishes from the explanation of the hypothesis.", "Обидва вибори змінилися. Відокрем те, що насправді розрізняє експеримент, від пояснення гіпотези.")
    : changedCause
      ? t("Only the hypothesis changed. The same authored experiment gives the same observation; a new hypothesis alone is not new evidence.", "Змінилася лише гіпотеза. Той самий навчальний експеримент дає те саме спостереження; нова гіпотеза сама по собі не є новим доказом.")
      : changedExperiment
        ? t("The hypothesis stayed the same. Compare what the two experiments distinguish.", "Гіпотеза не змінилася. Порівняй, що розрізняють два експерименти.")
        : t("Both selections are unchanged. Repeating the same fixed outcome is not independent evidence.", "Обидва вибори не змінилися. Повторення того самого фіксованого результату не є незалежним доказом.");

  const strongest = scenario.experiments.find(item => item.id === scenario.correctExperiment);
  return (
    <section aria-labelledby="debug-compare-title" className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 sm:p-4">
      <h3 id="debug-compare-title" className="font-semibold text-stone-900">
        {t("Compare the two simulated attempts", "Порівняй дві симульовані спроби")}
      </h3>
      <p className="text-xs text-stone-600">
        {t("These are your selections and the case's authored outcomes. No code ran; this is not verified mastery or proof of a working fix.", "Це твої вибори та закладені результати випадку. Код не виконувався; це не підтвердження майстерності чи доказ роботи виправлення.")}
      </p>
      <p className="text-sm text-stone-700"><strong>{t("Expected behavior:", "Очікувана поведінка:")}</strong> {scenario.expected}</p>
      <div className="grid min-w-0 gap-3 md:grid-cols-2">
        {([{ title: t("Earlier attempt", "Попередня спроба"), trial: earlier }, { title: t("Current attempt", "Поточна спроба"), trial: latest }]).map(({ title, trial }) => (
          <article key={title} className="min-w-0 space-y-2 rounded-lg border border-stone-200 bg-white p-3 text-sm [overflow-wrap:anywhere]">
            <h4 className="font-semibold text-stone-900">{title}</h4>
            <p><strong>{t("Your hypothesis:", "Твоя гіпотеза:")}</strong> {trial.cause.label}</p>
            <p className="text-xs text-stone-600">{trial.cause.explanation}</p>
            <p><strong>{t("Chosen experiment:", "Обраний експеримент:")}</strong> {trial.experiment.label}</p>
            <p className="rounded bg-stone-100 p-2 font-medium text-stone-800">{trial.experiment.observation}</p>
            <p className="text-xs text-stone-600">{trial.experiment.explanation}</p>
          </article>
        ))}
      </div>
      <p className="rounded-lg bg-white p-3 text-sm text-stone-800">{changeNote}</p>
      {strongest && previous.experimentId !== strongest.id && current.experimentId !== strongest.id && (
        <div className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
          <p className="font-semibold">{t("Authored reference experiment (not your selected test)", "Навчальний еталонний експеримент (не твій вибір)")}</p>
          <p className="mt-1">{strongest.label}: {strongest.observation}</p>
          <p className="mt-1 text-stone-600">{strongest.explanation}</p>
        </div>
      )}
      <p className="text-sm text-stone-700"><strong>{t("Still to verify in a real implementation:", "Ще слід перевірити в реальній реалізації:")}</strong> {scenario.regression}</p>
      <p className="text-xs text-stone-500">{t("This comparison stays in this page; the existing learning prompt contains only the current attempt.", "Це порівняння залишається на сторінці; наявний навчальний запит містить лише поточну спробу.")}</p>
    </section>
  );
}
