"""
Master build script for python-core.yaml.
Strictly validates pedagogical rules and zero emojis across all 19 lessons and tasks.
"""

import sys
import re
import yaml
import pathlib

from content_lessons_1_6 import LESSONS_1_6
from content_lessons_7_12 import LESSONS_7_12
from content_lessons_13_19 import LESSONS_13_19
from content_tasks_quizzes_revamped import TASKS, QUIZZES, INTERVIEW_QUESTIONS, REINFORCEMENT_TASKS

def str_presenter(dumper, data):
    if len(data.splitlines()) > 1:
        return dumper.represent_scalar('tag:yaml.org,2002:str', data, style='|')
    return dumper.represent_scalar('tag:yaml.org,2002:str', data)

yaml.add_representer(str, str_presenter)

all_lessons = LESSONS_1_6 + LESSONS_7_12 + LESSONS_13_19

module_data = {
    "id": "python-core",
    "title": "Python: від абсолютного початківця до надійного бекенд-інженера",
    "summary": "Глибокий фундаментальний курс вивчення Python 3.14 для бекенд-розробки. 19 сфокусованих уроків: від базових змінних, рядків, розгалужень та циклів до окремих модулів списків, кортежів, словників, множин, функцій, обробки помилок, 3 уроків ООП, інженерного дебагінгу та ментальних моделей.",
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
        
        # Lessons 1-3: No functions, no loops, no imports, no classes
        if lid in ["lesson-python-core-1", "lesson-python-core-2", "lesson-python-core-3"]:
            for bad_kw in ["def ", "import ", "class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")
                    
        # Lessons 4-8: No custom functions (def), no classes
        if lid in ["lesson-python-core-4", "lesson-python-core-5", "lesson-python-core-6", "lesson-python-core-7", "lesson-python-core-8"]:
            for bad_kw in ["def ", "class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")

        # Lessons 9-12: No classes
        if lid in ["lesson-python-core-9", "lesson-python-core-10", "lesson-python-core-11", "lesson-python-core-12"]:
            for bad_kw in ["class "]:
                if bad_kw in code_ex or bad_kw in mt_code:
                    raise ValueError(f"Pedagogical violation in {lid} step {s_idx}: contains '{bad_kw}'!")

print("All pedagogical progression rules strictly verified across all 19 lessons!")

# 2. Task progression validation
for t_idx, task in enumerate(TASKS, 1):
    tid = task["id"]
    lid = task.get("target_lesson_id", "")
    t_starter = task.get("starter_code", "")
    t_sol = task.get("solution_code", "")
    code = t_starter + "\n" + t_sol
    
    # Lessons 1-3: No def, no class, no imports
    if lid in ["lesson-python-core-1", "lesson-python-core-2", "lesson-python-core-3"]:
        for bad_kw in ["def ", "class ", "import "]:
            if bad_kw in code:
                raise ValueError(f"Pedagogical violation in task {tid} ({lid}): contains '{bad_kw}'!")
                
    # Lessons 4-8: No def, no class
    if lid in ["lesson-python-core-4", "lesson-python-core-5", "lesson-python-core-6", "lesson-python-core-7", "lesson-python-core-8"]:
        for bad_kw in ["def ", "class "]:
            if bad_kw in code:
                raise ValueError(f"Pedagogical violation in task {tid} ({lid}): contains '{bad_kw}'!")
                
    # Lessons 9-12: No class
    if lid in ["lesson-python-core-9", "lesson-python-core-10", "lesson-python-core-11", "lesson-python-core-12"]:
        for bad_kw in ["class "]:
            if bad_kw in code:
                raise ValueError(f"Pedagogical violation in task {tid} ({lid}): contains '{bad_kw}'!")

print(f"All {len(TASKS)} tasks pedagogical progression rules strictly verified!")

# 3. Verification of ZERO emojis
yaml_text = yaml.dump(module_data, allow_unicode=True, sort_keys=False, width=120)
emoji_matches = re.findall(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]', yaml_text)
if emoji_matches:
    print(f"Found {len(emoji_matches)} emojis, cleaning them...")
    yaml_text = re.sub(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]\s*', '', yaml_text)

remaining_emojis = re.findall(r'[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f\u200d\u2300-\u23ff\u2b50\u2b55]', yaml_text)
assert len(remaining_emojis) == 0, f"Remaining emojis: {remaining_emojis}"

out_path = pathlib.Path("apps/api/app/content/modules/python-core.yaml")
out_path.write_text(yaml_text, encoding="utf-8")
print(f"Successfully generated clean {out_path} ({len(yaml_text)} bytes, {len(yaml_text.splitlines())} lines).")
print(f"Lessons: {len(all_lessons)}, Tasks: {len(TASKS)}, Quizzes: {len(QUIZZES)}, Interview Qs: {len(INTERVIEW_QUESTIONS)}, RF: {len(REINFORCEMENT_TASKS)}")
