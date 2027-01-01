from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    InterviewQuestion,
    LearningTask,
    Lesson,
    LessonStep,
    QuizAttempt,
    QuizQuestion,
    ReviewCard,
    UserLessonProgress,
    UserTaskProgress,
)

# Curated cognitive practice challenges: Spot the Bug & Clean Code Refactoring
CURATED_CHALLENGES = [
    {
        "id": "py-bug-mutable-default",
        "node_id": "python-core",
        "card_kind": "micro_task",
        "challenge_type": "bug_hunt",
        "prompt": "Дебагінг / Знайдіть баг: Небезпечний аргумент за замовчуванням (Mutable Default Argument)",
        "code_starter": (
            "def append_log(event: str, logs: list = []) -> list:\n"
            "    logs.append(event)\n"
            "    return logs\n\n"
            "# Виклики:\n"
            "# print(append_log('user_login'))    # ['user_login']\n"
            "# print(append_log('order_created')) # ['user_login', 'order_created'] <- БАГ!"
        ),
        "model_answer": (
            "def append_log(event: str, logs: list | None = None) -> list:\n"
            "    if logs is None:\n"
            "        logs = []\n"
            "    logs.append(event)\n"
            "    return logs"
        ),
        "explanation": (
            "У Python дефолтні аргументи функцій обчислюються ОДИН РАЗ під час завантаження модуля "
            "і створення об'єкта функції в пам'яті. Мутабельні об'єкти (list, dict, set) стають спільними "
            "для всіх наступних викликів функції. Правильний патерн — використовувати None як sentinel "
            "та ініціалізувати новий список всередині тіла функції."
        ),
        "key_points": [
            "Аргументи за замовчуванням обчислюються один раз при def",
            "Ніколи не використовуйте [] або {} як значення за замовчуванням",
            "Використовуйте None як sentinel та ініціалізуйте всередині",
        ],
    },
    {
        "id": "py-refactor-comprehension",
        "node_id": "python-core",
        "card_kind": "micro_task",
        "challenge_type": "refactor",
        "prompt": "Рефакторинг / Clean Code: Замініть неефективний цикл for на Pythonic Dict Comprehension",
        "code_starter": (
            "def get_even_squares(numbers: list[int]) -> dict[int, int]:\n"
            "    result = {}\n"
            "    for n in numbers:\n"
            "        if n % 2 == 0:\n"
            "            result[n] = n * n\n"
            "    return result"
        ),
        "model_answer": (
            "def get_even_squares(numbers: list[int]) -> dict[int, int]:\n"
            "    return {n: n * n for n in numbers if n % 2 == 0}"
        ),
        "explanation": (
            "Dict comprehension є значно більш лаконічним і декларативним. Крім того, на рівні байт-коду "
            "CPython генератори колекцій оптимізовані в C-лупі і виконуються швидше за ручне створення порожнього "
            "словника та багаторазовий метод виклику присвоєння."
        ),
        "key_points": [
            "Декларативний синтаксис {k: v for item in iter if cond}",
            "Оптимізація швидкості в інтерпретаторі CPython",
            "Чистіший код без мутації проміжного словника",
        ],
    },
    {
        "id": "py-bug-shallow-copy",
        "node_id": "python-core",
        "card_kind": "micro_task",
        "challenge_type": "bug_hunt",
        "prompt": "Дебагінг / Знайдіть баг: Мутація вкладеного масиву через множення посилань",
        "code_starter": (
            "# Створення матриці 3х3:\n"
            "matrix = [[0] * 3] * 3\n"
            "matrix[0][0] = 1\n"
            "# Очікується: [[1, 0, 0], [0, 0, 0], [0, 0, 0]]\n"
            "# Фактично:   [[1, 0, 0], [1, 0, 0], [1, 0, 0]]"
        ),
        "model_answer": (
            "# Правильне створення незалежних списків:\n"
            "matrix = [[0 for _ in range(3)] for _ in range(3)]\n"
            "matrix[0][0] = 1\n"
            "# Результат: [[1, 0, 0], [0, 0, 0], [0, 0, 0]]"
        ),
        "explanation": (
            "Конструкція `[ [0]*3 ] * 3` копіює посилання на один і той самий об'єкт рядка тричі! "
            "Зміна елемента в будь-якому рядку відображається у всіх рядках, бо це один об'єкт у пам'яті. "
            "List comprehension щоразу створює новий об'єкт списку в пам'яті."
        ),
        "key_points": [
            "Множення списку зі списків копіює посилання (references)",
            "Для вкладених мутабельних структур завжди використовуйте list comprehension",
            "Для глибокого копіювання довільних об'єктів використовуйте copy.deepcopy()",
        ],
    },
    {
        "id": "py-refactor-context-manager",
        "node_id": "python-core",
        "card_kind": "micro_task",
        "challenge_type": "refactor",
        "prompt": "Рефакторинг / Clean Code: Замініть ручне управління файлом на контекстний менеджер",
        "code_starter": (
            "def read_audit_log(filepath: str) -> str:\n"
            "    f = open(filepath, 'r', encoding='utf-8')\n"
            "    try:\n"
            "        data = f.read()\n"
            "        return data\n"
            "    finally:\n"
            "        f.close()"
        ),
        "model_answer": (
            "def read_audit_log(filepath: str) -> str:\n"
            "    with open(filepath, 'r', encoding='utf-8') as f:\n"
            "        return f.read()"
        ),
        "explanation": (
            "Контекстний менеджер `with` реалізує протокол `__enter__` та `__exit__`. Він гарантує "
            "закриття дескриптора операційної системи в блоці `__exit__` навіть якщо виникне будь-який виняток, "
            "попереджуючи витік файлових дескрипторів без громіздких конструкцій try/finally."
        ),
        "key_points": [
            "Протокол контекстного менеджера (__enter__ / __exit__)",
            "Автоматичне вивільнення ресурсів при будь-яких помилках",
            "Ідіоматичний Python без зайвого try/finally",
        ],
    },
    {
        "id": "py-bug-exception-tuple",
        "node_id": "python-core",
        "card_kind": "micro_task",
        "challenge_type": "bug_hunt",
        "prompt": "Дебагінг / Знайдіть баг: Відлов кількох типів винятків",
        "code_starter": (
            "def parse_user_age(raw: str) -> int | None:\n"
            "    try:\n"
            "        return int(raw)\n"
            "    except ValueError, TypeError as e:  # <- Що тут не так?\n"
            "        return None"
        ),
        "model_answer": (
            "def parse_user_age(raw: str) -> int | None:\n"
            "    try:\n"
            "        return int(raw)\n"
            "    except (ValueError, TypeError) as e:\n"
            "        return None"
        ),
        "explanation": (
            "У Python для відлову кількох класів винятків одночасно їх ОБОВ'ЯЗКОВО потрібно обгортати "
            "в кортеж `(ValueError, TypeError)`. Синтаксис через кому без дужок у Python 2 означав прив'язку "
            "змінної помилки (еквівалент `as`), а в Python 3 викликає прямий `SyntaxError`."
        ),
        "key_points": [
            "Кілька винятків у блоці except обов'язково беруться в дужки (кортеж)",
            "Синтаксис без дужок викликає SyntaxError",
            "Завжди перехоплюйте конкретні винятки, а не загальний Exception",
        ],
    },
]


async def sanitize_legacy_cards(session: AsyncSession) -> int:
    """Finds legacy cards with empty prompts or raw slugs and enriches or removes them.

    Ensures no card ever renders as '#py-task-calculator' or with missing contents.
    """
    stmt = select(ReviewCard).where(
        or_(
            ReviewCard.prompt == "",
            ReviewCard.prompt.is_(None),
            ReviewCard.prompt.like("Повторення матеріалу: #%"),
            ReviewCard.prompt.like("Практичний патерн: #%"),
        )
    )
    legacy_cards = list((await session.scalars(stmt)).all())
    if not legacy_cards:
        return 0

    # Fetch all tasks map
    tasks_stmt = select(LearningTask)
    tasks = {t.id: t for t in (await session.scalars(tasks_stmt)).all()}

    updated_count = 0
    for card in legacy_cards:
        task_id = card.source_id.replace("task-", "")
        task = tasks.get(task_id) or tasks.get(card.source_id)

        if task:
            card.node_id = task.node_id or card.node_id or "python-core"
            card.card_kind = "micro_task"
            card.challenge_type = "micro_katana"
            card.prompt = f"Практичний виклик ({task.title}):\n\n{task.brief}"
            card.model_answer = task.solution_code or task.brief
            card.explanation = task.solution_explanation or task.brief
            if isinstance(task.acceptance_criteria, list):
                card.key_points = task.acceptance_criteria
            card.code_starter = task.starter_code
            updated_count += 1
        else:
            # Check if it matches a lesson step
            step_id = card.source_id.replace("-theory", "").replace("-micro", "")
            step_stmt = select(LessonStep).where(LessonStep.id == step_id)
            step = (await session.scalars(step_stmt)).first()
            if step:
                card.card_kind = "theory"
                card.challenge_type = "concept"
                card.prompt = f"Ментальна модель: {step.title}\n\nПоясніть сутність цієї концепції та як вона працює під капотом у Python."
                card.model_answer = step.content_markdown[:400]
                card.explanation = step.content_markdown
                updated_count += 1
            else:
                # Orphaned dummy card with no source - remove
                await session.delete(card)
                updated_count += 1

    await session.commit()
    return updated_count


async def sync_user_cards(session: AsyncSession, user_id: str) -> int:
    """Extracts curriculum items strictly from completed lessons, quizzes, and tasks,

    generating atomic review cards idempotently.
    Enforces that uncompleted lessons NEVER generate cards.
    Returns the number of new cards created.
    """
    now = datetime.now(UTC)
    new_cards_count = 0

    # 0. Sanitize any legacy cards first
    await sanitize_legacy_cards(session)

    # Fetch existing cards for this user to avoid redundant inserts
    existing_cards_stmt = select(ReviewCard).where(ReviewCard.user_id == user_id)
    existing_cards = {
        card.source_id: card for card in (await session.scalars(existing_cards_stmt)).all()
    }

    # 1. Lesson steps & theory cards: STRICTLY from completed lessons
    completed_lessons_stmt = (
        select(UserLessonProgress)
        .where(UserLessonProgress.user_id == user_id)
        .where(UserLessonProgress.is_completed == True)  # noqa: E712
    )
    completed_lesson_progresses = (await session.scalars(completed_lessons_stmt)).all()
    completed_lesson_ids = [p.lesson_id for p in completed_lesson_progresses]

    if completed_lesson_ids:
        lessons_stmt = select(Lesson).where(Lesson.id.in_(completed_lesson_ids))
        lessons_map = {lesson.id: lesson for lesson in (await session.scalars(lessons_stmt)).all()}

        steps_stmt = select(LessonStep).where(LessonStep.lesson_id.in_(completed_lesson_ids))
        steps = (await session.scalars(steps_stmt)).all()

        for step in steps:
            lesson = lessons_map.get(step.lesson_id)
            node_id = lesson.node_id if lesson else "python-core"
            lesson_title = lesson.title if lesson else "Python Core"

            # 1a. Core Theory Concept Card (Mental Model)
            theory_id = f"{step.id}-theory"
            if theory_id not in existing_cards:
                summary = step.content_markdown.strip()
                if len(summary) > 400:
                    summary = summary[:400] + "..."

                code_snippet = f"\n\n```python\n{step.code_example}\n```" if step.code_example else ""
                full_explanation = f"{step.content_markdown}{code_snippet}\n\n*Урок:* {lesson_title}"

                card = ReviewCard(
                    user_id=user_id,
                    source_id=theory_id,
                    card_kind="theory",
                    challenge_type="concept",
                    node_id=node_id,
                    prompt=(
                        f"Ментальна модель: {step.title} ({lesson_title})\n\n"
                        f"Поясніть сутність цієї концепції: як вона працює під капотом у Python, "
                        f"які її ключові правила та як це застосовується на практиці?"
                    ),
                    model_answer=summary,
                    explanation=full_explanation,
                    code_starter=step.code_example,
                    due_at=now,
                )
                session.add(card)
                existing_cards[theory_id] = card
                new_cards_count += 1

            # 1b. Step Micro-task (Practice Mini-Challenge)
            if step.micro_task and isinstance(step.micro_task, dict):
                micro_id = f"{step.id}-micro"
                if micro_id not in existing_cards:
                    task_prompt = step.micro_task.get("prompt") or step.title
                    card = ReviewCard(
                        user_id=user_id,
                        source_id=micro_id,
                        card_kind="micro_task",
                        challenge_type="micro_katana",
                        node_id=node_id,
                        prompt=f"Практичний виклик ({step.title}):\n\n{task_prompt}",
                        model_answer=step.micro_task.get("solution_code") or step.code_example or "",
                        explanation=step.micro_task.get("solution_explanation") or step.content_markdown[:300],
                        code_starter=step.micro_task.get("starter_code"),
                        code_test=step.micro_task.get("test_code"),
                        due_at=now,
                    )
                    session.add(card)
                    existing_cards[micro_id] = card
                    new_cards_count += 1

    # 2. Curated Practice Challenges (Spot the Bug & Clean Code Refactoring)
    # Only unlocked if user has completed at least 1 lesson
    if completed_lesson_ids:
        for ch in CURATED_CHALLENGES:
            ch_id = ch["id"]
            if ch_id not in existing_cards:
                card = ReviewCard(
                    user_id=user_id,
                    source_id=ch_id,
                    card_kind=ch["card_kind"],
                    challenge_type=ch["challenge_type"],
                    node_id=ch["node_id"],
                    prompt=ch["prompt"],
                    model_answer=ch["model_answer"],
                    explanation=ch["explanation"],
                    key_points=ch.get("key_points"),
                    code_starter=ch.get("code_starter"),
                    due_at=now,
                )
                session.add(card)
                existing_cards[ch_id] = card
                new_cards_count += 1

    # 3. Quiz cards from quiz attempts
    attempts_stmt = select(QuizAttempt).where(QuizAttempt.user_id == user_id)
    attempts = (await session.scalars(attempts_stmt)).all()
    node_ids_with_attempts = {a.node_id for a in attempts}

    if node_ids_with_attempts:
        quizzes_stmt = select(QuizQuestion).where(QuizQuestion.node_id.in_(node_ids_with_attempts))
        quizzes = (await session.scalars(quizzes_stmt)).all()

        for q in quizzes:
            quiz_card_id = f"quiz-{q.id}"
            if quiz_card_id not in existing_cards:
                correct_text = ""
                if q.options and 0 <= q.correct_index < len(q.options):
                    correct_text = q.options[q.correct_index]
                card = ReviewCard(
                    user_id=user_id,
                    source_id=quiz_card_id,
                    card_kind="quiz",
                    challenge_type="diagnostic_quiz",
                    node_id=q.node_id,
                    prompt=q.prompt,
                    model_answer=correct_text,
                    explanation=q.explanation,
                    options=q.options,
                    due_at=now,
                )
                session.add(card)
                existing_cards[quiz_card_id] = card
                new_cards_count += 1

    # 4. Completed Practical Tasks: enriched with full brief and solution
    task_progress_stmt = (
        select(UserTaskProgress)
        .where(UserTaskProgress.user_id == user_id)
        .where(UserTaskProgress.status == "completed")
    )
    task_progresses = (await session.scalars(task_progress_stmt)).all()
    completed_task_ids = [tp.task_id for tp in task_progresses]

    if completed_task_ids:
        tasks_stmt = select(LearningTask).where(LearningTask.id.in_(completed_task_ids))
        tasks = (await session.scalars(tasks_stmt)).all()

        for t in tasks:
            task_card_id = f"task-{t.id}"
            if task_card_id not in existing_cards and t.id not in existing_cards:
                card = ReviewCard(
                    user_id=user_id,
                    source_id=task_card_id,
                    card_kind="micro_task",
                    challenge_type="micro_katana",
                    node_id=t.node_id,
                    prompt=f"Практичний виклик ({t.title}):\n\n{t.brief}",
                    model_answer=t.solution_code or t.brief,
                    explanation=t.solution_explanation or t.brief,
                    key_points=t.acceptance_criteria if isinstance(t.acceptance_criteria, list) else None,
                    code_starter=t.starter_code,
                    due_at=now,
                )
                session.add(card)
                existing_cards[task_card_id] = card
                new_cards_count += 1

    # 5. Technical interview questions for completed modules
    if completed_lesson_ids:
        completed_nodes = {
            lessons_map[lid].node_id for lid in completed_lesson_ids if lid in lessons_map and lessons_map[lid].node_id
        }
        if completed_nodes:
            iq_stmt = select(InterviewQuestion).where(InterviewQuestion.node_id.in_(completed_nodes))
            interview_questions = (await session.scalars(iq_stmt)).all()

            for iq in interview_questions:
                iq_card_id = f"interview-{iq.id}"
                if iq_card_id not in existing_cards:
                    flags = ", ".join(iq.red_flags or [])
                    card = ReviewCard(
                        user_id=user_id,
                        source_id=iq_card_id,
                        card_kind="interview",
                        challenge_type="interview_scenario",
                        node_id=iq.node_id,
                        prompt=f"Співбесіда ({iq.grade}): {iq.question}",
                        model_answer=iq.model_answer,
                        explanation=f"Категорія: {iq.category}. Типові помилки/red flags: {flags}" if flags else iq.model_answer,
                        key_points=iq.key_points if isinstance(iq.key_points, list) else None,
                        due_at=now,
                    )
                    session.add(card)
                    existing_cards[iq_card_id] = card
                    new_cards_count += 1

    if new_cards_count > 0:
        await session.commit()

    return new_cards_count
