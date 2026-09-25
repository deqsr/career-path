"""
Master build script for python-core.yaml.
Validates pedagogical rules and zero emojis before saving.
"""

import sys
import re
import yaml
import pathlib

from content_lessons_1_4 import LESSONS_1_4
from content_lessons_5_8 import LESSONS_5_8
from content_lessons_9_13 import LESSONS_9_13
from content_tasks_quizzes import TASKS, QUIZZES, INTERVIEW_QUESTIONS, REINFORCEMENT_TASKS

def str_presenter(dumper, data):
    if len(data.splitlines()) > 1:
        return dumper.represent_scalar('tag:yaml.org,2002:str', data, style='|')
    return dumper.represent_scalar('tag:yaml.org,2002:str', data)

yaml.add_representer(str, str_presenter)

all_lessons = LESSONS_1_4 + LESSONS_5_8 + LESSONS_9_13

module_data = {
    "id": "python-core",
    "title": "Python: від абсолютного початківця до надійного бекенд-інженера",
    "summary": "Глибокий фундаментальний курс вивчення Python 3.14 для бекенд-розробки. Від базових змінних, колекцій, функцій та ООП до чистих пайплайнів, інженерного дебагінгу, стандарту PEP 8 та ментальних моделей розробника.",
    "sequence": 1,
    "estimated_hours": 75,
    "prerequisites": [],
    "market_relevance": "Бездоганне володіння базовим синтаксисом Python, типами даних, колекціями, функціями, декораторами та ООП — обов'язкова вимога на будь-якому технічному скринінгу. 85% питань на Junior-інтерв'ю перевіряють саме базові конструкції мови та вміння дебажити помилки.",
    "lessons": all_lessons,
    "tasks": TASKS,
    "quizzes": QUIZZES,
    "interview_questions": INTERVIEW_QUESTIONS,
    "reinforcement_tasks": REINFORCEMENT_TASKS
}

# 1. Verification of pedagogical constraints
for lesson in module_data["lessons"]:
    lid = lesson["id"]
    for s_idx, step in enumerate(lesson.get("steps", []), 1):
        code_ex = step.get("code_example", "")
        mt = step.get("micro_task", {})
        mt_code = mt.get("starter_code", "") + "\n" + mt.get("solution_code", "")
        
        # In Lesson 1: No functions, no loops, no imports, no classes
        if lid == "lesson-python-core-1":
            for bad_kw in ["def ", "import ", "for ", "while ", "class ", "try:"]:
                if bad_kw in code_ex:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx} example: contains '{bad_kw}'!")
                if bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx} microtask: contains '{bad_kw}'!")
                    
        # In Lesson 2: No functions, no loops, no imports, no classes
        if lid == "lesson-python-core-2":
            for bad_kw in ["def ", "import ", "for ", "while ", "class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")
                    
        # In Lesson 3: No functions, no loops, no imports, no classes
        if lid == "lesson-python-core-3":
            for bad_kw in ["def ", "import ", "for ", "while ", "class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")
                    
        # In Lesson 4, 5, 6: No custom functions (def), no classes
        if lid in ["lesson-python-core-4", "lesson-python-core-5", "lesson-python-core-6"]:
            for bad_kw in ["def ", "class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")

print("All pedagogical progression rules strictly verified!")

# 2. Verification of ZERO emojis
yaml_text = yaml.dump(module_data, allow_unicode=True, sort_keys=False, width=120)
emoji_matches = re.findall(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]', yaml_text)
if emoji_matches:
    print(f"Found {len(emoji_matches)} emojis, cleaning them...")
    yaml_text = re.sub(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]\s*', '', yaml_text)

# Final check
remaining_emojis = re.findall(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]', yaml_text)
assert len(remaining_emojis) == 0, f"Remaining emojis: {remaining_emojis}"

out_path = pathlib.Path("apps/api/app/content/modules/python-core.yaml")
out_path.write_text(yaml_text, encoding="utf-8")
print(f"Successfully generated clean {out_path} ({len(yaml_text)} bytes, {len(yaml_text.splitlines())} lines).")
print(f"Lessons: {len(all_lessons)}, Tasks: {len(TASKS)}, Quizzes: {len(QUIZZES)}, Interview Qs: {len(INTERVIEW_QUESTIONS)}, RF: {len(REINFORCEMENT_TASKS)}")
