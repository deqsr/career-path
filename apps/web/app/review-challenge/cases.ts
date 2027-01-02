export type Challenge = {
  id: string;
  title: string;
  goal: string;
  observation: string;
  choices: [string, string, string];
  answer: number;
  explanation: string;
};

export const challenges: Record<"en" | "uk", Challenge[]> = {
  en: [
    { id: "empty", title: "The happy path passed", goal: "The average function must return no value for an empty list.", observation: "AI shows a passing test: average([2, 4]) returns 3.", choices: ["Accept because one test passed.", "Check average([]) and confirm it returns no value.", "Add a second test with [2, 4]."], answer: 1, explanation: "The shown test says nothing about an empty list. Ask for the exact missing case and expected behavior; don't confuse a green test with complete evidence." },
    { id: "boundary", title: "The edge is missing", goal: "Delivery is free for orders of 100 or more.", observation: "AI shows passing tests for 99 (paid) and 101 (free).", choices: ["Check 100 and expect free delivery.", "Only test another order above 100.", "Assume the comparison operator is correct."], answer: 0, explanation: "Tests on either side don't show what happens at the threshold. Test 100 explicitly before accepting the change." },
    { id: "assertion", title: "A green result can hide a weak assertion", goal: "The result list must contain each input item exactly once.", observation: "Input: [A, B]. Output: [A, A]. The test only checks that the output has length 2.", choices: ["Ship; the length is correct.", "Check that the output is not empty.", "Compare the actual item counts with the input."], answer: 2, explanation: "The length assertion passes even though B is lost and A is duplicated. Verify the contents and multiplicity, not merely the shape." },
  ],
  uk: [
    { id: "empty", title: "Основний сценарій пройшов", goal: "Функція середнього має повертати відсутність значення для порожнього списку.", observation: "AI показує успішний тест: average([2, 4]) повертає 3.", choices: ["Прийняти зміни, бо один тест пройшов.", "Перевірити average([]) та відсутність значення.", "Додати ще один тест з [2, 4]."], answer: 1, explanation: "Наведений тест нічого не каже про порожній список. Попросіть перевірити саме відсутній випадок та очікувану поведінку; зелений тест не є повним доказом." },
    { id: "boundary", title: "Межу пропущено", goal: "Доставка безкоштовна для замовлень на 100 і більше.", observation: "AI показує успішні тести для 99 (платно) та 101 (безкоштовно).", choices: ["Перевірити 100 і очікувати безкоштовну доставку.", "Перевірити лише ще одне замовлення понад 100.", "Припустити, що оператор порівняння правильний."], answer: 0, explanation: "Тести по обидва боки не показують поведінку на самій межі. Перевірте 100 явно перед прийняттям змін." },
    { id: "assertion", title: "Зелений тест може приховувати слабку перевірку", goal: "Результат має містити кожен вхідний елемент рівно один раз.", observation: "Вхід: [A, B]. Результат: [A, A]. Тест перевіряє лише довжину результату 2.", choices: ["Випустити: довжина правильна.", "Перевірити, що результат не порожній.", "Порівняти фактичну кількість кожного елемента з входом."], answer: 2, explanation: "Перевірка довжини проходить, хоча B втрачено, а A продубльовано. Перевіряйте вміст та кількість кожного елемента, а не лише форму результату." },
  ],
};

export function choiceFeedback(challenge: Challenge, choice: number | null): "missing" | "review" | "better" {
  if (choice === null || !Number.isInteger(choice) || choice < 0 || choice >= challenge.choices.length) return "missing";
  return choice === challenge.answer ? "better" : "review";
}
