"""Materialize hand-authored engineering habits review items; never publishes."""

from pathlib import Path

import yaml
from engineering_habits_1_3 import extend as extend_1_3
from engineering_habits_4_6 import extend as extend_4_6
from engineering_habits_7_9 import extend as extend_7_9

ROOT = Path(__file__).resolve().parents[1]


def case(number, slug, title, question, options, correct, misconceptions,
         scenario, reference, criteria, *, prerequisites=None):
    lesson_id = f"lesson-habits-{number}"
    required = prerequisites or [lesson_id]
    objective_id = f"habits-{number}-{slug}"
    choice_id = f"{objective_id}-a"
    recall_id = f"{objective_id}-b"
    objective = {
        "id": objective_id, "lesson_id": lesson_id, "title": title,
        "priority": 1, "prerequisite_lesson_ids": required,
    }
    choice = {
        "item_id": choice_id, "version": 1, "objective_id": objective_id,
        "kind": "choice", "variant_family_id": objective_id,
        "prompt_markdown": question, "reference_answer": options[correct],
        "explanation": reference, "rubric": [{"criterion_id": "choice", "description": "Обрано правильну дію для заданого випадку"}],
        "required_lesson_ids": required, "estimated_seconds": 75,
        "publication_status": "validated", "source_type": "lesson", "source_id": lesson_id,
        "options": [{"option_id": f"{choice_id}-{index}", "text": option,
                     "misconception": None if index == correct else misconceptions[index]}
                    for index, option in enumerate(options)],
        "correct_option_id": f"{choice_id}-{correct}",
    }
    recall = {
        "item_id": recall_id, "version": 1, "objective_id": objective_id,
        "kind": "short_answer", "variant_family_id": objective_id,
        "prompt_markdown": scenario, "reference_answer": reference,
        "explanation": reference,
        "rubric": [{"criterion_id": criterion_id, "description": description}
                   for criterion_id, description in criteria],
        "required_lesson_ids": required, "estimated_seconds": 90,
        "publication_status": "validated", "source_type": "lesson", "source_id": lesson_id,
    }
    return objective, choice, recall


def main() -> None:
    rows = extend_1_3(case) + extend_4_6(case) + extend_7_9(case)
    bank = {"module_id": "engineering-habits", "catalog_revision": 1,
            "objectives": [row[0] for row in rows],
            "items": [item for row in rows for item in row[1:]]}
    output = ROOT / "apps/api/app/content/review/engineering-habits.yaml"
    output.write_text(yaml.safe_dump(bank, allow_unicode=True, sort_keys=False, width=100), encoding="utf-8")
    print(f"Wrote {len(bank['objectives'])} objectives and {len(bank['items'])} validated items to {output}")


if __name__ == "__main__":
    main()
