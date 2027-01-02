export type EvidenceClassification = "example-only" | "missing" | "contradiction";
export type EvidenceClaimId = "undated" | "empty" | "filter";
export type EvidenceClaim = {
  id: EvidenceClaimId;
  claim: string;
  fixture: string;
  criterion: string;
  reference: EvidenceClassification;
  explanation: string;
  nextCheck: string;
};

type EvidenceScenario = {
  requirement: string;
  reportedClaim: string;
  claims: readonly EvidenceClaim[];
  followup: string;
};

export const evidenceTriage: Record<"en" | "uk", EvidenceScenario> = {
  en: {
    requirement: "Sort visible tasks by due date, oldest first; undated tasks go last. An empty list stays empty, and the existing Active-only filter must still exclude completed tasks.",
    reportedClaim: "Fictional AI handoff: “Sorting is ready, all tests pass, no regressions.”",
    claims: [
      {
        id: "undated",
        claim: "Undated tasks always appear last.",
        fixture: "test_sort_dated_rows: PASS. Input: A due Jan 2, B due Jan 3. Observed order: A, B. No undated task was included.",
        criterion: "An undated task must come after all dated tasks.",
        reference: "missing",
        explanation: "The passing fixture tests ordering of dated tasks, not the claimed treatment of missing dates.",
        nextCheck: "Use A due Jan 2, B without a date, C due Jan 3. Expected order: A, C, B.",
      },
      {
        id: "empty",
        claim: "An empty list remains empty.",
        fixture: "test_empty_list: PASS. Input: []. Observed output: [].",
        criterion: "Input [] should produce [].",
        reference: "example-only",
        explanation: "The described observation matches this precise fixture. It does not establish correctness of any other behavior or prove the real patch was tested.",
        nextCheck: "Keep the empty-input check and confirm the actual test result at the proposed patch version.",
      },
      {
        id: "filter",
        claim: "The existing Active-only filter still excludes completed tasks.",
        fixture: "Provided example: A is active; B is completed. With Active only selected, observed output: [A, B].",
        criterion: "Only [A] should appear.",
        reference: "contradiction",
        explanation: "The observed list includes a completed task and differs from the stated expectation. The green tests mentioned elsewhere do not resolve this regression.",
        nextCheck: "Reproduce with one active and one completed task, verify [A] is returned, and check the filter and sort together after any fix.",
      },
    ],
    followup: "Do not treat the fictional green report as an acceptance decision. Request the missing undated-task fixture and investigate the contradictory filter result; then review actual evidence for the specific patch.",
  },
  uk: {
    requirement: "Сортувати видимі завдання за терміном від найранішого; без терміну — наприкінці. Порожній список залишається порожнім, а чинний фільтр «Лише активні» виключає завершені завдання.",
    reportedClaim: "Вигаданий звіт AI: «Сортування готове, усі тести пройшли, регресій немає».",
    claims: [
      {
        id: "undated",
        claim: "Завдання без терміну завжди наприкінці.",
        fixture: "test_sort_dated_rows: PASS. Вхід: A до 2 січня, B до 3 січня. Спостережуваний порядок: A, B. Завдань без терміну у прикладі немає.",
        criterion: "Завдання без терміну має йти після всіх завдань із терміном.",
        reference: "missing",
        explanation: "Пройдений приклад перевіряє порядок завдань із терміном, а не заявлену поведінку для відсутньої дати.",
        nextCheck: "Візьми A до 2 січня, B без дати, C до 3 січня. Очікуваний порядок: A, C, B.",
      },
      {
        id: "empty",
        claim: "Порожній список залишається порожнім.",
        fixture: "test_empty_list: PASS. Вхід: []. Спостережуваний результат: [].",
        criterion: "Вхід [] має давати [].",
        reference: "example-only",
        explanation: "Описане спостереження збігається з цим конкретним прикладом. Воно не підтверджує іншу поведінку й не доводить, що реальний патч протестовано.",
        nextCheck: "Збережи перевірку порожнього вводу й підтвердь фактичний результат тесту на версії запропонованого патча.",
      },
      {
        id: "filter",
        claim: "Чинний фільтр «Лише активні» досі виключає завершені завдання.",
        fixture: "Наданий приклад: A — активне, B — завершене. З вибраним «Лише активні» спостережуваний результат: [A, B].",
        criterion: "Має відображатися лише [A].",
        reference: "contradiction",
        explanation: "Спостережуваний список містить завершене завдання й відрізняється від очікування. Згадані зелені тести не усувають цієї регресії.",
        nextCheck: "Відтвори приклад з одним активним і одним завершеним завданням, перевір результат [A] та спільну роботу фільтра й сортування після виправлення.",
      },
    ],
    followup: "Не сприймай вигаданий зелений звіт як рішення про прийняття. Запитай відсутній приклад без терміну й розбери суперечливий результат фільтра; потім перевір фактичні докази для конкретного патча.",
  },
};

export const evidenceClassifications = ["example-only", "missing", "contradiction"] as const;
