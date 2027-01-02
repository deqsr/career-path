export type TaskKind = "feature" | "bug" | "refactor";

export type Brief = {
  kind: TaskKind;
  goal: string;
  context: string;
  boundaries: string;
  acceptance: string;
};

/** A changed brief must not silently discard prior manual review work. */
export function reviewDiscardDecision(current: Brief, next: Brief, checks: readonly string[], evidence: string, candidateLabel = ""): "unchanged" | "confirm" | "replace" {
  if (current.kind === next.kind && current.goal === next.goal && current.context === next.context &&
      current.boundaries === next.boundaries && current.acceptance === next.acceptance) return "unchanged";
  return checks.length > 0 || Boolean(evidence.trim()) || Boolean(candidateLabel.trim()) ? "confirm" : "replace";
}

/** A new candidate needs its own observations, even when the task is unchanged. */
export function candidateReviewDiscardDecision(current: string, next: string, checks: readonly string[], evidence: string): "unchanged" | "confirm" | "replace" {
  if (current === next) return "unchanged";
  return checks.length > 0 || Boolean(evidence.trim()) ? "confirm" : "replace";
}

export const examples: Record<TaskKind, Omit<Brief, "kind">> = {
  feature: {
    goal: "Додати фільтр завершених завдань у список.",
    context: "Компонент списку вже отримує статус кожного завдання.",
    boundaries: "Не змінювати API, базу даних або поведінку інших фільтрів.",
    acceptance: "Вибір фільтра показує лише завершені завдання; без фільтра видно всі.",
  },
  bug: {
    goal: "Виправити дублювання нотатки після повторного натискання «Зберегти».",
    context: "Під час повільного запиту кнопку можна натиснути двічі.",
    boundaries: "Зберегти існуючий формат нотаток. Не видаляти дані.",
    acceptance: "Два швидкі натискання створюють одну нотатку; після помилки можна повторити.",
  },
  refactor: {
    goal: "Винести дубльоване форматування дати в спільну функцію.",
    context: "Однакові перетворення є в двох компонентах.",
    boundaries: "Не змінювати результат форматування або публічні інтерфейси.",
    acceptance: "Обидва екрани зберігають попереднє відображення, включно з порожньою датою.",
  },
};

export const checklist = [
  ["scope", "Зміни відповідають меті; сторонніх правок немає."],
  ["understand", "Я можу пояснити потік даних і ключові рішення."],
  ["evidence", "Я перевірив заявлені критерії на конкретних прикладах."],
  ["edge", "Я перевірив порожній стан, помилку та повторну дію, де доречно."],
  ["rollback", "Я знаю, як безпечно повернути зміни."],
] as const;

export const examplesEn: typeof examples = {
  feature: {
    goal: "Add a filter for completed tasks to the task list.",
    context: "The list component already receives each task's status.",
    boundaries: "Do not change the API, database, or behavior of other filters.",
    acceptance: "Selecting the filter shows only completed tasks; turning it off shows all tasks.",
  },
  bug: {
    goal: "Fix a duplicate note created by pressing Save twice.",
    context: "A slow request allows the button to be pressed again.",
    boundaries: "Preserve the existing note format. Do not delete data.",
    acceptance: "Two quick presses create one note; after an error, retry is possible.",
  },
  refactor: {
    goal: "Extract duplicated date formatting into a shared function.",
    context: "Two components perform the same conversion.",
    boundaries: "Do not change formatting results or public interfaces.",
    acceptance: "Both screens display the same output as before, including an empty date.",
  },
};

export const checklistEn: readonly (readonly [(typeof checklist)[number][0], string])[] = [
  ["scope", "Changes match the goal and contain no unrelated edits."],
  ["understand", "I can explain the data flow and important decisions."],
  ["evidence", "I checked the stated acceptance criteria on concrete examples."],
  ["edge", "I checked empty, error, and repeated-action cases where relevant."],
  ["rollback", "I know how to safely revert the changes."],
];

export function makePrompts(brief: Brief, locale: "uk" | "en" = "uk") {
  const { goal, context, boundaries, acceptance } = brief;
  if (![goal, context, boundaries, acceptance].every((field) => field.trim())) return null;

  if (locale === "en") {
    const task = [
      "Goal: " + goal.trim(),
      "Context: " + context.trim(),
      "Constraints: " + boundaries.trim(),
      "Acceptance criteria: " + acceptance.trim(),
    ].join("\n");
    const focus = {
      feature: "Check existing contracts and a minimal end-to-end scenario.",
      bug: "Reproduce the problem first. Explain its cause and add a regression check.",
      refactor: "Capture current behavior. Do not change the external contract.",
    }[brief.kind];
    return [
      { title: "1. Plan", text: "Help break the task into small steps. Do not write code yet.\n" + task + "\n" + focus +
        "\nState assumptions, files, and questions. Explain how I can verify the result myself." },
      { title: "2. Implement", text: "Propose the smallest sufficient patch after agreeing on the plan.\n" + task + "\n" + focus +
        "\nDo not invent files, APIs, or completed checks. Explain each important change. Do not publish, delete data, or alter the environment without separate permission." },
      { title: "3. Review", text: "Independently review the actual diff against the task below.\n" + task +
        "\nList concrete defects and risks, minimal reproduction steps, expected results, edge-case checks and a rollback plan. Separate facts from assumptions. Never claim tests passed unless they were run." },
    ];
  }

  const task = [
    "Мета: " + goal.trim(),
    "Контекст: " + context.trim(),
    "Обмеження: " + boundaries.trim(),
    "Критерії приймання: " + acceptance.trim(),
  ].join("\n");

  const focus = {
    feature: "Перевір наявні контракти та мінімальний наскрізний сценарій.",
    bug: "Спочатку відтвори проблему. Поясни причину й додай перевірку регресії.",
    refactor: "Зафіксуй поточну поведінку. Не змінюй зовнішній контракт.",
  }[brief.kind];

  return [
    {
      title: "1. Спланувати",
      text: "Допоможи розбити задачу на невеликі кроки. Не пиши код одразу.\n" +
        task + "\n" + focus +
        "\nНазви припущення, файли та що потрібно уточнити. Поясни, як я сам перевірю результат.",
    },
    {
      title: "2. Реалізувати",
      text: "Запропонуй найменший достатній патч після узгодження плану.\n" +
        task + "\n" + focus +
        "\nНе вигадуй файли, API або виконані перевірки. Поясни кожну важливу зміну. " +
        "Не публікуй, не видаляй дані та не змінюй середовище без окремого дозволу.",
    },
    {
      title: "3. Перевірити",
      text: "Проведи незалежний огляд фактичного diff щодо задачі нижче.\n" +
        task + "\nПереліч конкретні помилки та ризики, мінімальні кроки відтворення, " +
        "очікувані результати, перевірки крайніх станів і спосіб повернення змін. " +
        "Відокрем факти від припущень. Не стверджуй, що тести пройшли, якщо їх не запускали.",
    },
  ];
}
