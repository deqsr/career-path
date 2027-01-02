export const resultInterpretations = ["missing", "contradiction", "example-only"] as const;
export type ResultInterpretation = (typeof resultInterpretations)[number];

export type Challenge = {
  id: string;
  title: string;
  goal: string;
  observation: string;
  choices: [string, string, string];
  answer: number;
  explanation: string;
  followUp: { result: string; reference: ResultInterpretation; explanation: string; nextAction: string };
};

export const challenges: Record<"en" | "uk", Challenge[]> = {
  en: [
    { id: "empty", title: "The happy path passed", goal: "The average function must return no value for an empty list.", observation: "AI shows a passing test: average([2, 4]) returns 3.", choices: ["Accept because one test passed.", "Check average([]) and confirm it returns no value.", "Add a second test with [2, 4]."], answer: 1, explanation: "The shown test says nothing about an empty list. Ask for the exact missing case and expected behavior; don't confuse a green test with complete evidence.", followUp: { result: "test_average_empty: PASS. The report contains neither the assertion nor the returned value for average([]).", reference: "missing", explanation: "A passing label does not identify what was asserted or what the empty-list call actually returned.", nextAction: "Inspect the exact empty-list assertion and returned value; confirm they establish absence of a value rather than just a non-crash." } },
    { id: "boundary", title: "The edge is missing", goal: "Delivery is free for orders of 100 or more.", observation: "AI shows passing tests for 99 (paid) and 101 (free).", choices: ["Check 100 and expect free delivery.", "Only test another order above 100.", "Assume the comparison operator is correct."], answer: 0, explanation: "Tests on either side don't show what happens at the threshold. Test 100 explicitly before accepting the change.", followUp: { result: "Provided example: order total = 100; expected delivery = free; observed delivery = free.", reference: "example-only", explanation: "The concrete result matches the threshold requirement for 100. It does not establish every other amount or the readiness of a release.", nextAction: "Keep this example as limited evidence, and inspect the actual change and relevant regression cases before making a decision." } },
    { id: "assertion", title: "A green result can hide a weak assertion", goal: "The result list must contain each input item exactly once.", observation: "Input: [A, B]. Output: [A, A]. The test only checks that the output has length 2.", choices: ["Ship; the length is correct.", "Check that the output is not empty.", "Compare the actual item counts with the input."], answer: 2, explanation: "The length assertion passes even though B is lost and A is duplicated. Verify the contents and multiplicity, not merely the shape.", followUp: { result: "Input counts: A = 1, B = 1. Output counts: A = 2, B = 0.", reference: "contradiction", explanation: "The observed multiplicities contradict the requirement even though output length equals input length.", nextAction: "Request a correction and repeat the count assertion on the corrected candidate before accepting it." } },
  ],
  uk: [
    { id: "empty", title: "Основний сценарій пройшов", goal: "Функція середнього має повертати відсутність значення для порожнього списку.", observation: "AI показує успішний тест: average([2, 4]) повертає 3.", choices: ["Прийняти зміни, бо один тест пройшов.", "Перевірити average([]) та відсутність значення.", "Додати ще один тест з [2, 4]."], answer: 1, explanation: "Наведений тест нічого не каже про порожній список. Попросіть перевірити саме відсутній випадок та очікувану поведінку; зелений тест не є повним доказом.", followUp: { result: "test_average_empty: PASS. У звіті немає ані перевіреної умови, ані поверненого значення average([]).", reference: "missing", explanation: "Позначка про проходження не показує, яку умову перевірили та що саме повернув виклик для порожнього списку.", nextAction: "Переглянь точну умову перевірки й повернене значення для порожнього списку: вони мають підтвердити відсутність значення, а не лише відсутність помилки." } },
    { id: "boundary", title: "Межу пропущено", goal: "Доставка безкоштовна для замовлень на 100 і більше.", observation: "AI показує успішні тести для 99 (платно) та 101 (безкоштовно).", choices: ["Перевірити 100 і очікувати безкоштовну доставку.", "Перевірити лише ще одне замовлення понад 100.", "Припустити, що оператор порівняння правильний."], answer: 0, explanation: "Тести по обидва боки не показують поведінку на самій межі. Перевірте 100 явно перед прийняттям змін.", followUp: { result: "Наданий приклад: сума замовлення = 100; очікувана доставка = безкоштовна; спостережувана доставка = безкоштовна.", reference: "example-only", explanation: "Конкретний результат збігається з вимогою на межі 100. Він не доводить поведінку для всіх інших сум чи готовність релізу.", nextAction: "Збережи цей приклад як обмежений доказ і переглянь фактичні зміни та доречні регресійні випадки перед рішенням." } },
    { id: "assertion", title: "Зелений тест може приховувати слабку перевірку", goal: "Результат має містити кожен вхідний елемент рівно один раз.", observation: "Вхід: [A, B]. Результат: [A, A]. Тест перевіряє лише довжину результату 2.", choices: ["Випустити: довжина правильна.", "Перевірити, що результат не порожній.", "Порівняти фактичну кількість кожного елемента з входом."], answer: 2, explanation: "Перевірка довжини проходить, хоча B втрачено, а A продубльовано. Перевіряйте вміст та кількість кожного елемента, а не лише форму результату.", followUp: { result: "Кількість на вході: A = 1, B = 1. Кількість на виході: A = 2, B = 0.", reference: "contradiction", explanation: "Спостережувана кількість кожного елемента суперечить вимозі, хоча довжина результату збігається з довжиною входу.", nextAction: "Попроси виправлення та повтори перевірку кількості елементів на виправленій версії перед прийняттям." } },
  ],
};

export function choiceFeedback(challenge: Challenge, choice: number | null): "missing" | "review" | "better" {
  if (choice === null || !Number.isInteger(choice) || choice < 0 || choice >= challenge.choices.length) return "missing";
  return choice === challenge.answer ? "better" : "review";
}

/** A reference interpretation of supplied teaching evidence, never an executed test. */
export function resultFeedback(challenge: Challenge, choice: ResultInterpretation | null): "missing" | "review" | "better" {
  if (choice === null || !resultInterpretations.includes(choice)) return "missing";
  return choice === challenge.followUp.reference ? "better" : "review";
}
