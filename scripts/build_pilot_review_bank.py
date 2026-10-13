"""Materialize the hand-authored first-three-lesson pilot bank as YAML.

Each case below has a distinct operation or input.  This is an editorial source,
not a generator that trims lesson prose into questions.
"""

from pathlib import Path

import yaml
from python_core_9_13 import extend as extend_9_13
from python_core_14_19 import extend as extend_14_19
from python_core_extension import extend

ROOT = Path(__file__).resolve().parents[1]
def LESSON(n: int) -> str:
    return f"lesson-python-core-{n}"


def required_lessons(n: int) -> list[str]:
    advanced = {
        14: [13, 14], 15: [13, 14, 15], 16: [10, 16],
        17: [9, 17], 18: [3, 18], 19: [19],
    }
    return [LESSON(number) for number in advanced.get(n, [n])]

goals = [
    (1, "print", "Керувати роздільником і завершенням print()"),
    (1, "division", "Розрізняти цілочисельне ділення та остачу"),
    (1, "conversion", "Явно перетворювати рядки й числа"),
    (2, "slice", "Читати індекси та зрізи рядків"),
    (2, "length", "Визначати довжину рядка включно з пробілами"),
    (2, "format", "Складати рядок з даних через f-string"),
    (3, "branches", "Визначати першу виконану гілку if/elif/else"),
    (3, "logic", "Обчислювати and, or і not для булевих виразів"),
    (3, "none", "Відрізняти truthiness від перевірки на None"),
]

objectives = [
    {
        "id": f"pc-{n}-{slug}", "lesson_id": LESSON(n), "title": title,
        "priority": 1, "prerequisite_lesson_ids": required_lessons(n),
    }
    for n, slug, title in goals
]


def item(n, goal, variant, kind, prompt, reference, *, expected=None, options=None,
         correct=None, misconceptions=None, rubric=None, explanation=None,
         tests=None, starter=None, seconds=75, function_name="format_line", practice_only=False):
    result = {
        "item_id": f"pc-{n}-{goal}-{variant}", "version": 1,
        "objective_id": f"pc-{n}-{goal}", "kind": kind,
        "variant_family_id": f"pc-{n}-{goal}", "prompt_markdown": prompt,
        "reference_answer": reference,
        "explanation": explanation or reference,
        "rubric": rubric or [{"criterion_id": "result", "description": "Точний результат для наведеного прикладу"}],
        "required_lesson_ids": required_lessons(n), "estimated_seconds": seconds,
        "publication_status": "published", "source_type": "lesson", "source_id": LESSON(n),
    }
    if practice_only:
        result["practice_only"] = True
    if kind == "predict_output":
        result["expected_stdout"] = expected
    if kind == "choice":
        if not misconceptions or len(misconceptions) != len(options):
            raise ValueError(f"Every choice needs an authored misconception: {result['item_id']}")
        result["options"] = [
            {"option_id": f"{result['item_id']}-{index}", "text": text,
             "misconception": misconceptions[index] if index != correct else None}
            for index, text in enumerate(options)
        ]
        result["correct_option_id"] = f"{result['item_id']}-{correct}"
    if kind == "code":
        result["runtime_version"] = "3.12"
        result["function_name"] = function_name
        result["private_tests"] = tests
        result["starter_code"] = starter
    return result


items = [
    item(1, "print", "a", "predict_output",
         "Який точний вивід (без додаткового переносу)?\n```python\nprint('A', 'B', sep=':', end='!')\n```",
         "A:B!", expected="A:B!", explanation="sep=':' стоїть між аргументами, end='!' замінює перенос."),
    item(1, "print", "b", "predict_output",
         "Який точний вивід?\n```python\nprint('API', 'ready', sep=' -> ', end='.')\n```",
         "API -> ready.", expected="API -> ready.", explanation="print вставляє заданий sep і завершує крапкою."),
    item(1, "division", "a", "predict_output",
         "Що надрукує код?\n```python\nprint(7 // 2, 7 % 2, sep=',')\n```",
         "3,1", expected="3,1\n", explanation="7 = 2×3 + 1, тому частка 3, остача 1."),
    item(1, "division", "b", "predict_output",
         "Що надрукує код?\n```python\nprint(10 // 4, 10 % 4, sep=':')\n```",
         "2:2", expected="2:2\n", explanation="10 = 4×2 + 2; звичайний print додає перенос."),
    item(1, "conversion", "a", "choice",
         "Що буде результатом `int('8') + 2`?", "10",
         options=["'82'", "10", "TypeError"], correct=1,
         misconceptions=["Ви з'єднали рядки, але int('8') уже повернув число 8.", None,
                         "TypeError був би при додаванні рядка '8' до числа 2 без int()."],
         explanation="int('8') спочатку дає число 8, потім додається 2."),
    item(1, "conversion", "b", "choice",
         "Який результат `str(8) + '2'`?", "'82'",
         options=["10", "'82'", "TypeError"], correct=1,
         misconceptions=["Ви додали числа, але str(8) повертає рядок '8'.", None,
                         "Обидва операнди тут рядки, тому + виконує конкатенацію."],
         explanation="str(8) дає рядок, тому + з'єднує два рядки."),
    item(2, "slice", "a", "predict_output",
         "Що надрукує код?\n```python\nprint('python'[1:4])\n```",
         "yth", expected="yth\n", explanation="Зріз включає індекс 1 та не включає 4."),
    item(2, "slice", "b", "predict_output",
         "Що надрукує код?\n```python\nword = 'backend'\nprint(word[0], word[-1], sep=':')\n```",
         "b:d", expected="b:d\n", explanation="Індекс 0 — перший символ; -1 — останній."),
    item(2, "length", "a", "choice",
         "Скільки поверне `len('a b')`?", "3",
         options=["2", "3", "4"], correct=1,
         misconceptions=["Ви не врахували пробіл між літерами.", None,
                         "У рядку лише три символи: a, пробіл і b."],
         explanation="Пробіл між a і b теж є символом."),
    item(2, "length", "b", "choice",
         "Скільки поверне `len('')`?", "0",
         options=["0", "1", "Помилка"], correct=0,
         misconceptions=[None, "Порожній рядок не містить навіть одного символу.",
                         "len() приймає порожній рядок і повертає 0."],
         explanation="Порожній рядок не містить символів."),
    item(2, "format", "a", "predict_output",
         "Що надрукує код?\n```python\nname = 'Ada'\nprint(f'Hi, {name}!')\n```",
         "Hi, Ada!", expected="Hi, Ada!\n", explanation="Вираз у фігурних дужках замінюється значенням name."),
    item(2, "format", "b", "code",
         "Напишіть `format_line(name, port)`. Вхід: `name` — непорожній рядок, `port` — ціле число від 0 до 65535. Поверніть рядок `name:port` через f-string; нічого не друкуйте. Приклад: `format_line('API', 8000)` → `'API:8000'`.",
         "def format_line(name, port):\n    return f'{name}:{port}'", seconds=150,
         starter="def format_line(name, port):\n    pass",
         tests=[{"label": "api", "args": ["API", 8000], "expected": "API:8000"},
                {"label": "db", "args": ["db", 5432], "expected": "db:5432"},
                {"label": "zero", "args": ["local", 0], "expected": "local:0"}],
         explanation="Функція повертає, а не друкує рядок; f-string підставляє обидва значення."),
    item(3, "branches", "a", "predict_output",
         "Що надрукує код?\n```python\nx = 7\nif x > 10:\n    print('high')\nelif x > 5:\n    print('middle')\nelse:\n    print('low')\n```",
         "middle", expected="middle\n", explanation="Перша умова хибна, друга істинна."),
    item(3, "branches", "b", "predict_output",
         "Що надрукує код?\n```python\nx = 12\nif x > 10:\n    print('high')\nelif x > 5:\n    print('middle')\n```",
         "high", expected="high\n", explanation="Після першої істинної гілки elif не виконується."),
    item(3, "logic", "a", "choice",
         "Чому дорівнює `not (True and False)`?", "True",
         options=["True", "False", "None"], correct=0,
         misconceptions=[None, "Ви зупинилися на результаті True and False і не застосували not.",
                         "Булеві оператори тут повертають True або False, не None."],
         explanation="True and False дає False, not змінює його на True."),
    item(3, "logic", "b", "choice",
         "Чому дорівнює `False or (True and True)`?", "True",
         options=["False", "True", "None"], correct=1,
         misconceptions=["Друга частина після or дорівнює True, тому весь вираз True.", None,
                         "Усі операнди булеві, результат не може бути None."],
         explanation="Дужки дають True, а False or True — True."),
    item(3, "none", "a", "short_answer",
         "Чим відрізняється `if value:` від `if value is None:` для `value = 0`?",
         "Для 0 умова `if value:` хибна, а `value is None` також хибна; перша перевіряє truthiness, друга — саме об'єкт None.",
         rubric=[{"criterion_id": "truthiness", "description": "Вказано, що 0 є falsy і if value не спрацює"},
                 {"criterion_id": "identity", "description": "Вказано, що 0 не є None і if value is None не спрацює"}],
         explanation="Нуль є falsy, але не є None."),
    item(3, "none", "b", "short_answer",
         "Для `value = ''` чи спрацює `if value is None:`? Поясніть одним реченням.",
         "Ні; порожній рядок є falsy, але це рядок, а не об'єкт None.",
         rubric=[{"criterion_id": "result", "description": "Вказано, що if value is None не спрацює"},
                 {"criterion_id": "reason", "description": "Пояснено, що порожній рядок falsy, але не None"}],
         explanation="Перевірка `is None` не тотожна перевірці truthiness."),
]

extension_goals, extension_items = extend(item)
later_goals, later_items = extend_9_13(item)
advanced_goals, advanced_items = extend_14_19(item)
extension_goals.extend(later_goals)
extension_items.extend(later_items)
extension_goals.extend(advanced_goals)
extension_items.extend(advanced_items)
for extension_item in extension_items:
    lesson_number = int(extension_item["source_id"].rsplit("-", 1)[-1])
    extension_item["publication_status"] = "published" if lesson_number <= 9 else "validated"
goals.extend(extension_goals)
objectives.extend({
    "id": f"pc-{n}-{slug}", "lesson_id": LESSON(n), "title": title,
    "priority": 1, "prerequisite_lesson_ids": required_lessons(n),
} for n, slug, title in extension_goals)
items.extend(extension_items)


def main() -> None:
    bank = {"module_id": "python-core", "catalog_revision": 1,
            "objectives": objectives, "items": items}
    output = ROOT / "apps/api/app/content/review/python-core.yaml"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(yaml.safe_dump(bank, allow_unicode=True, sort_keys=False, width=100), encoding="utf-8")
    print(f"Wrote {len(objectives)} objectives and {len(items)} authored items to {output}")


if __name__ == "__main__":
    main()
