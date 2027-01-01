export type ManualReview = { checked: boolean[]; notes: string };

export function comparisonChecklist(english: boolean): readonly string[] {
  return english
    ? ["Checked the stated acceptance criterion against observed evidence", "Checked behavioral claims against a test, source, or trace", "Recorded unverified assumptions or edge cases"]
    : ["Перевірено заданий критерій приймання за спостережуваними доказами", "Твердження про поведінку перевірено тестом, джерелом або трасуванням", "Записано неперевірені припущення чи граничні випадки"];
}

// Export only plain model labels, not connection values or arbitrary URL/token-like IDs.
// A manual preview is still required because a user might type private information.
export function exportModelLabel(model: string | undefined, ruleBased: boolean, english: boolean): string {
  if (ruleBased) return english ? "Rule-based guidance (not AI)" : "Підказка за правилами (не ШІ)";
  if (!model) return english ? "Model not recorded" : "Модель не збережено";
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(model) || /https?:|\/\/|^sk[-_]|^gh[pousr]_|^github_pat_|(?:key|token|secret|password)[=:_-]/i.test(model)) {
    return english ? "Model label omitted; review manually" : "Назву моделі вилучено; перевір вручну";
  }
  return (english ? "Server-reported model (not independently attested): " : "Модель за даними сервера (незалежно не підтверджено): ") + model;
}

type Side = { label: string; review: ManualReview };
type Handoff = { criterion: string; first: Side; second: Side; decision: string; english: boolean };

export function buildComparisonHandoff({ criterion, first, second, decision, english }: Handoff): string {
  const missing = english ? "Not recorded" : "Не записано";
  const checklist = comparisonChecklist(english);
  const side = (letter: string, value: Side) => [
    letter + " · " + value.label,
    ...checklist.map((label, index) => (value.review.checked[index] ? "[x] " : "[ ] ") + label),
    (english ? "My evidence / uncertainty notes: " : "Мої нотатки про докази / невизначеність: ") + (value.review.notes.trim() || missing),
  ].join("\n");
  return [
    english ? "Manual mentor-answer review — not an AI judgment, model ranking, or verified mastery" : "Ручна перевірка відповідей наставника — не оцінка ШІ, рейтинг моделей чи підтвердження майстерності",
    (english ? "Acceptance criterion: " : "Критерій приймання: ") + (criterion.trim() || missing),
    english ? "Checklist marks are my own verification notes, not evidence validated by the app." : "Позначки списку — мої власні нотатки про перевірку, а не докази, підтверджені застосунком.",
    side("A", first),
    side("B", second),
    (english ? "My decision / next verification step: " : "Моє рішення / наступний крок перевірки: ") + (decision.trim() || missing),
  ].join("\n\n");
}
