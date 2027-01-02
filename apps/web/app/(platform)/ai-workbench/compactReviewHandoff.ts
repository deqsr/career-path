import { checklist, checklistEn } from "./workflow";

// Deliberately accept only manual checklist IDs, not the Brief, generated
// prompts, learner observations, model output, credentials or code.
export function makeCompactReviewHandoff(checked: readonly string[], locale: "uk" | "en"): string {
  const english = locale === "en";
  const items = english ? checklistEn : checklist;
  const next = items.find(([id]) => !checked.includes(id))?.[0];
  const nextSteps = {
    scope: english ? "Compare the changed behavior with the goal and identify unrelated edits." : "Зістав змінену поведінку з метою й знайди сторонні правки.",
    understand: english ? "Trace the data flow and explain one key decision in your own words." : "Простеж потік даних і поясни одне ключове рішення власними словами.",
    evidence: english ? "Check one acceptance criterion on a concrete example and record expected versus observed behavior." : "Перевір один критерій приймання на конкретному прикладі й запиши очікувану та спостережувану поведінку.",
    edge: english ? "Try one relevant empty, error, or repeated-action case." : "Перевір доречний випадок порожнього стану, помилки або повторної дії.",
    rollback: english ? "Explain how you could safely revert the change before accepting it." : "Поясни, як безпечно повернути зміни перед їх прийняттям.",
  };
  const lines = items.map(([id, label]) => `- [${checked.includes(id) ? "x" : " "}] ${label}`);
  const marked = items.filter(([id]) => checked.includes(id)).length;
  return [
    english ? "# Manual review checklist" : "# Ручний список перевірки",
    english
      ? `Marked by the learner: ${marked} of ${items.length}. Self-reported; not app-verified evidence or release approval.`
      : `Позначено учнем: ${marked} із ${items.length}. Самооцінка, а не підтверджений застосунком доказ чи дозвіл на реліз.`,
    lines.join("\n"),
    (english ? "Suggested next action: " : "Пропонована наступна дія: ") + (next ? nextSteps[next] : english
      ? "Review the actual observations and decide whether the evidence supports accepting the changes. Checked boxes alone do not prove readiness."
      : "Переглянь фактичні спостереження й виріши, чи достатньо доказів для прийняття змін. Самі позначки не доводять готовність."),
    english ? "Task details, code, and private observations are not included." : "Деталі задачі, код і приватні спостереження не включено.",
  ].join("\n\n");
}
