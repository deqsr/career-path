export type Option = { id: string; label: string; explanation: string };
export type Experiment = { id: string; label: string; observation: string; explanation: string };
export type Case = {
  id: string; title: string; symptom: string; expected: string; setup: string;
  code: string; log: string; causes: Option[]; experiments: Experiment[];
  correctCause: string; correctExperiment: string; fix: string; regression: string;
};

export const cases: Case[] = [
  {
    id: "await", title: "Async: збереження не відбулося",
    symptom: "Ендпоінт повертає успіх, але запис відсутній.",
    expected: "Після успішної відповіді сховище містить запис.",
    setup: "У навчальній копії викликати save_note('A') з порожнім сховищем.",
    code: "async def save_note(text):\n    # storage.save — async функція\n    storage.save(text)\n    return {'status': 'saved'}",
    log: "POST /notes → 200 {'status': 'saved'}\nRuntimeWarning: coroutine 'save' was never awaited\nstorage.count() → 0",
    causes: [
      { id: "db", label: "База даних недоступна", explanation: "Немає повідомлення про помилку з'єднання; цей лог не підтверджує гіпотезу." },
      { id: "await", label: "Корутина save не запускається без await", explanation: "Попередження вказує на створену, але не очікувану корутину; це узгоджується з порожнім сховищем." },
      { id: "json", label: "Неправильний JSON відповіді", explanation: "Формат відповіді сам по собі не пояснює відсутній запис." },
    ],
    experiments: [
      { id: "status", label: "Перевірити тільки HTTP 200", observation: "Симульовано: 200, storage.count() = 0.", explanation: "Статус відповіді не підтверджує побічну дію." },
      { id: "compare", label: "У тестовій копії порівняти виклики з await та без нього", observation: "Симульовано: без await — 0 записів і попередження; з await — 1 запис, попередження немає.", explanation: "Змінюємо лише одну умову та перевіряємо реальний наслідок." },
      { id: "sleep", label: "Почекати 5 секунд після відповіді", observation: "Симульовано: 0 записів, те саме попередження.", explanation: "Затримка не запускає неочікувану корутину." },
    ],
    correctCause: "await", correctExperiment: "compare",
    fix: "Очікувати storage.save(text) через await; повертати успіх тільки після завершення збереження.",
    regression: "Перевірити успішний запис та помилку збереження: помилка не повинна повертати saved.",
  },
  {
    id: "config", title: "Конфігурація: вимкнена функція активна",
    symptom: "Опція REPORTS_ENABLED=false не вимикає звіти.",
    expected: "Рядок false з конфігурації вимикає функцію, true — вмикає.",
    setup: "У навчальній копії передати значення 'false', 'true' та порожній рядок.",
    code: "def reports_enabled(raw):\n    return bool(raw)",
    log: "raw='false' → True\nraw='true' → True\nraw='' → False",
    causes: [
      { id: "cache", label: "Застарілий кеш", explanation: "Результати змінюються залежно від вхідного рядка; доказу кешування немає." },
      { id: "truthy", label: "У Python непорожній рядок є істинним", explanation: "Це пояснює і 'false', і 'true', і порожній рядок." },
      { id: "space", label: "Зайві пробіли в значенні", explanation: "Лог показує точні рядки без пробілів." },
    ],
    experiments: [
      { id: "restart", label: "Перезапустити навчальний приклад з тим самим значенням", observation: "Симульовано: 'false' → True після перезапуску.", explanation: "Це не перевіряє правило перетворення." },
      { id: "matrix", label: "Порівняти bool для 'false', '0', '', 'true'", observation: "Симульовано: True, True, False, True.", explanation: "Матриця показує, що важлива порожнеча, а не зміст рядка." },
      { id: "onlytrue", label: "Перевірити тільки 'true'", observation: "Симульовано: True.", explanation: "Цей один результат сумісний з обома реалізаціями." },
    ],
    correctCause: "truthy", correctExperiment: "matrix",
    fix: "Явно розібрати документовані значення true/false після нормалізації; невідомий рядок відхилити.",
    regression: "Перевірити true, false, пробіли, регістр, порожнє та невідоме значення за обраним контрактом.",
  },
  {
    id: "paging", title: "Список: остання сторінка втрачає запис",
    symptom: "Видача з 5 записів при розмірі сторінки 2 показує тільки 4.",
    expected: "Сторінки містять 2, 2, 1 запис; п'ятий запис доступний.",
    setup: "Навчальний список ['A', 'B', 'C', 'D', 'E'], size=2.",
    code: "def page_count(items, size):\n    return len(items) // size",
    log: "len=5 size=2 pages=2\npage 1: A, B\npage 2: C, D\nrecord E never requested",
    causes: [
      { id: "order", label: "Некоректне сортування", explanation: "Послідовність A–D правильна; проблема виникає у кількості сторінок." },
      { id: "floor", label: "Цілочисельне ділення відкидає залишок", explanation: "5 // 2 дорівнює 2, хоча часткова третя сторінка потрібна." },
      { id: "filter", label: "Прихований фільтр записів", explanation: "П'ятий запис входить до довжини списку. Фільтр не показано." },
    ],
    experiments: [
      { id: "even", label: "Перевірити лише 4 записи", observation: "Симульовано: 2 сторінки по 2 записи.", explanation: "Точна кратність приховує дефект." },
      { id: "sizes", label: "Перевірити 0, 1, 4, 5 записів при size=2", observation: "Симульовано: фактично 0, 0, 2, 2; очікувано 0, 1, 2, 3.", explanation: "Мінімальні граничні приклади викривають втрату неповної сторінки." },
      { id: "sort", label: "Пересортувати список", observation: "Симульовано: все ще 2 сторінки; тепер втрачено інший елемент.", explanation: "Сортування змінює жертву, не виправляє число сторінок." },
    ],
    correctCause: "floor", correctExperiment: "sizes",
    fix: "Для додатного size обчислити округлення вгору: (len(items) + size - 1) // size.",
    regression: "Перевірити порожній список, один елемент, повну й неповну останню сторінку; size <= 0 відхилити.",
  },
];

export function makeHandoff(scenario: Case, causeId: string, experimentId: string) {
  const cause = scenario.causes.find((item) => item.id === causeId);
  const experiment = scenario.experiments.find((item) => item.id === experimentId);
  if (!cause || !experiment) return null;
  return [
    "Розбери цей навчальний випадок. Не запускай і не змінюй реальні системи.",
    "Симптом: " + scenario.symptom,
    "Очікування: " + scenario.expected,
    "Вхід: " + scenario.setup,
    "Код прикладу:\n" + scenario.code,
    "Наданий навчальний лог:\n" + scenario.log,
    "Моя початкова гіпотеза: " + cause.label,
    "Обраний експеримент: " + experiment.label,
    "Наданий симульований результат: " + experiment.observation,
    "Поясни, що доводить і чого не доводить цей результат. Запропонуй мінімальне виправлення і регресійні перевірки; не вигадуй запусків.",
  ].join("\n\n");
}
