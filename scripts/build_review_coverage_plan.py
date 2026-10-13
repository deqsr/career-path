"""Inventory unreviewed lesson sources for the next editorial bank phases.

This script reads curriculum YAML and writes a plan. It never creates or
publishes review items from lesson prose.
"""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / "apps/api/app/content/modules"
OUTPUT = ROOT / "docs/retention-coverage-plan.md"


def main() -> None:
    modules = [yaml.safe_load(file.read_text(encoding="utf-8")) for file in MODULES.glob("*.yaml")]
    modules.sort(key=lambda module: module["sequence"])
    lines = [
        "# План покриття банку повторення після пілота",
        "",
        "Це інвентар джерел для авторської роботи, а не опубліковані питання. Уроки не змінюються.",
        "Для кожної теми редактор створює 3–5 перевірюваних цілей і мінімум два різні приклади на ціль,",
        "перевіряє точну відповідь, передумови та хибні варіанти. До цього `publication_status=published` не ставиться.",
        "",
        "| Модуль / урок | Джерело | Кандидати на навчальні цілі з кроків уроку | Передумова | Формати для опрацювання | Стан |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    count = 0
    for module in modules:
        module_id = module["id"]
        for lesson in module.get("lessons", []):
            lesson_id = lesson["id"]
            count += 1
            steps = [str(step.get("title", "")).replace("|", "\\|") for step in lesson.get("steps", [])]
            candidates = "; ".join(steps[:5]) or "Потрібен редакторський розбір уроку"
            formats = ("прогноз виводу, вибір, коротка відповідь; код за потреби"
                       if module_id == "python-core" else
                       "коротка відповідь, вибір, приклад застосування")
            state = "пілотний банк: 3 цілі / 6 items" if module_id == "python-core" and lesson_id in {
                "lesson-python-core-1", "lesson-python-core-2", "lesson-python-core-3"
            } else ("написано 3 цілі / 6 items; чекає редакторської перевірки"
                    if module_id == "python-core" and lesson_id in {
                        f"lesson-python-core-{number}" for number in range(4, 20)
                    } else "не написано / не опубліковано")
            title = lesson["title"].replace("|", "\\|")
            lines.append(f"| {module_id} / {title} | `{lesson_id}` | "
                         f"{candidates} | `{lesson_id}` та спеціальні вимоги item | {formats} | {state} |")
    lines.extend(["", f"Всього: {count} уроків. Пілот: 3; на редактурі: 16; очікують авторського банку: {count - 19}.", ""])
    OUTPUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {count} lesson rows to {OUTPUT}")


if __name__ == "__main__":
    main()
