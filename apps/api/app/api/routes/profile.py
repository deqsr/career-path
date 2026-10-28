from datetime import datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.api.schemas.profile import (
    EvaluationDetail,
    EvaluationSummary,
    GenerateEvaluationInput,
    ProfileResponse,
    StudentStats,
)
from app.core.config import get_settings
from app.db.models import (
    LearningTask,
    Lesson,
    StudentEvaluation,
    User,
    UserLessonProgress,
    UserTaskProgress,
)
from app.services.analytics import calculate_readiness

router = APIRouter(prefix="/profile", tags=["profile"])


DEFAULT_BASELINE_REPORT_MD = """# Комплексна інженерна діагностика студента (Python Core)

## Оцінка стартового етапу: **5.0 / 10**
> **«Студент-початківець із хорошим синтаксичним стартом (6.5/10), який впевнено розв'язує базові вправи та починає бачити логічні зв'язки, але перебуває на початковій стадії формування алгоритмічного мислення (4.0/10).»**

---

### ⚠️ Важливе роз'яснення щодо шкали та статусу Intern:
**Оцінка 5.0 / 10 стосується виключно базових процедурних тем Модуля 1 (перші 6 уроків), а НЕ загальної готовності до комерційного стажування.**

Студент наразі освоює лише **перший модуль із десяти** повної кар'єрної програми підготовки Python Backend Developer:
* **Етап 1: Базовий синтаксис та алгоритміка** ➔ *(Студент зараз тут: ~50% першого модуля)*
* **Етап 2: Проектування коду** *(Словники, Множини, Функції, Модульність, ООП, Обробка винятків)*
* **Етап 3: Робота з даними** *(PostgreSQL, реляційні зв'язки, SQL-запити, ORM SQLAlchemy)*
* **Етап 4: Серверні веб-сервіси** *(FastAPI, REST API, Pydantic, контейнеризація в Docker, тести pytest)*
* **Етап 5: Продакшн-практика та вихід на ринок** *(CI/CD, асинхронність, портфоліо-проєкт, офери Intern/Junior)*

Для реального працевлаштування на позицію **Python Intern** одного лише знання синтаксису циклів та списків недостатньо: необхідне впевнене володіння ООП, робота з базами даних (SQL), вміння створювати API на FastAPI та пакувати сервіси в Docker.

Тому поточна оцінка 5.0 / 10 означає: **учень успішно подолав приблизно половину шляху в межах першого початкового модуля**. Це здоровий і закономірний старт.

---

### 1. Знання синтаксису та базового Python: **6.5 / 10**
Найбільш впевнена зона в межах пройденого матеріалу:
* `if / elif / else`, розгалуження та порогові умови;
* `for`, `range`, `continue`, `break`, `enumerate`;
* Агрегації `sum`, `len`, `min`, `max`, `round`;
* Методи рядків `split`, `join`, `replace`, `upper`, `strip`, зрізи;
* **List comprehensions** (самостійно пише фільтри на кшталт `[x.upper() for x in data if ...]`);
* **Tuple unpacking** (впевнено розбирає кортежі `region, lat, lon, city, *extra`).

*Чому не 8–9?* Тому що це лише база 6 уроків. Студент ще не практикував функції у реальній декомпозиції, словники в алгоритмах, обробку винятків, генератори, файли та ООП.

---

### 2. Дослідницький стиль та інженерний інстинкт: **7.0 / 10** (Ключова суперсила)
Учень не боїться сказати «не знаю», миттєво формулює робочу гіпотезу, пише мінімальний тестовий фрагмент у терміналі, перевіряє поведінку та робить точний висновок. Це найцінніший метанавичок для бекенд-інженера, який із часом швидко компенсує брак досвіду.

---

### 3. Критичний аналіз бізнес-вимог: **6.5 / 10**
Не кодить «наосліп». Звертає увагу на суперечності в ТЗ (наприклад, штучний темп транзакцій по годинах, безпека `else` у системі доступу RBAC, коректність розрахунку часу). Потрібно лише спрямувати цей інстинкт, щоб учень розрізняв суперечливість ТЗ і власну тимчасову розгубленість перед алгоритмом.

---

### 4. Відладка (Debugging): **6.0 / 10**
Здатність знаходити та виправляти помилки розвинена добре: бачить невідповідність, ставить запитання, тестує, виправляє та може пояснити причину. Проте сам процес пошуку поки що повільний і вимагає структурованого підходу.

---

### 5. Головне вузьке місце: Алгоритмічне мислення та Декомпозиція (**4.0 – 4.5 / 10**)
Студент знає всі окремі «цеглинки» (`for`, `+=`, `if`, `break`, `enumerate`, `list`), проте коли задача стає нешаблонною (як-от розрахунок екватора піраміди блоків), йому складно:
1. Заздалегідь визначити, які проміжні стани потрібні;
2. Розділити індекс і номер елемента, кількість і накопичену суму;
3. Спочатку спланувати кроки, а вже потім відкривати редактор коду.

---

## 🎯 План розвитку в межах Модуля 1
Зараз найшвидший результат дасть не вивчення нових синтаксичних фішок, а **прокачування декомпозиції**:
1. **Проста задача ➔ Задача з 2 залежними етапами ➔ Задача зі станом ➔ Задача з кількома виводами ➔ Декомпозиція через функції.**
2. Обов'язкове заповнення чеклиста підзадач у блоці під терміналом перед написанням першого рядка коду.
"""


def create_baseline_evaluation_dict(user_id: str) -> dict:
    return {
        "id": f"eval-{user_id[:8]}-baseline",
        "user_id": user_id,
        "evaluator_type": "human_mentor",
        "evaluator_name": "Tech Lead & AI Mentor",
        "version_title": "Первинна діагностика: Синтаксис та алгоритміка Модуля 1",
        "overall_score": 5.0,
        "current_level_label": "Початківець (Модуль 1 із 10: Базові конструкції)",
        "summary": (
            "Студент успішно опановує старт Модуля 1: впевнено володіє синтаксисом циклів, умов та списків (6.5/10), "
            "має сильний інженерний інстинкт тестування гіпотез (7.0/10). Головна точка росту — самостійна "
            "декомпозиція алгоритму (4.0/10) перед кодуванням. Зверніть увагу: ця оцінка 5.0/10 стосується суто "
            "перших 6 уроків Модуля 1 (~15% кар'єрного треку). До рівня Python Intern попереду ще повний курс "
            "функцій, ООП, бази даних PostgreSQL, FastAPI та Docker."
        ),
        "radar_competencies": [
            {
                "skill": "Знання синтаксису та базових конструкцій",
                "score": 6.5,
                "max_score": 10.0,
                "status": "confident",
                "details": "Впевнено застосовує if/elif/else, for, range, enumerate, slicing, list comprehension, tuple unpacking.",
            },
            {
                "skill": "Розуміння знайомого та чужого коду",
                "score": 6.0,
                "max_score": 10.0,
                "status": "good",
                "details": "Швидко розуміє, чому elif відсікає попередній випадок, поведінку else в RBAC та зміщення індексів.",
            },
            {
                "skill": "Булева логіка та умови",
                "score": 6.0,
                "max_score": 10.0,
                "status": "good",
                "details": "Гарно працює зі складними умовами в задачах на знижки, скоринг кредитів та повторні спроби.",
            },
            {
                "skill": "Інженерна перевірка невідомого (Гіпотези)",
                "score": 7.0,
                "max_score": 10.0,
                "status": "strong",
                "details": "Не боїться невідомого: формулює гіпотезу, пише мінімальний тестовий код у консолі й перевіряє.",
            },
            {
                "skill": "Відладка та пошук помилок (Debugging)",
                "score": 6.0,
                "max_score": 10.0,
                "status": "good",
                "details": "Знаходить розбіжності, експериментує та вміє чітко пояснити причину проблеми після виправлення.",
            },
            {
                "skill": "Робота зі станом (State & Accumulators)",
                "score": 5.0,
                "max_score": 10.0,
                "status": "average",
                "details": "Добре розуміє прості лічильники total += x, але губиться при одночасному відстеженні кількох залежних станів.",
            },
            {
                "skill": "Аналіз граничних випадків (Edge cases)",
                "score": 5.0,
                "max_score": 10.0,
                "status": "average",
                "details": "Здатний бачити межі та порожні значення, але здебільшого після підказки або спрямування.",
            },
            {
                "skill": "Самостійний вибір конструкцій",
                "score": 5.5,
                "max_score": 10.0,
                "status": "average",
                "details": "У простих задачах самостійно вибирає правильний інструмент (comprehension, enumerate, break, slices).",
            },
            {
                "skill": "Неймінг та моделювання сутностей",
                "score": 4.5,
                "max_score": 10.0,
                "status": "growth",
                "details": "Дотримується snake_case, проте імена змінних іноді описують проміжну дію, а не реальну сутність у предметній області.",
            },
            {
                "skill": "Алгоритмічне мислення",
                "score": 4.5,
                "max_score": 10.0,
                "status": "growth",
                "details": "Знаючи окремі інструменти, складно самостійно зібрати їх у цілісну модель розв'язку нестандартної задачі.",
            },
            {
                "skill": "Декомпозиція текстового ТЗ",
                "score": 4.0,
                "max_score": 10.0,
                "status": "growth",
                "details": "Головний блокер: спроба відразу писати код замість попереднього розбиття задачі на дані та кроки виконання.",
            },
            {
                "skill": "Функції та модульна абстракція",
                "score": 3.5,
                "max_score": 10.0,
                "status": "untested",
                "details": "Синтаксис def відомий, але функції поки не стали робочим інструментом для розбиття коду на зони відповідальності.",
            },
        ],
        "strengths": [
            {
                "title": "Впевнене володіння базовим синтаксисом",
                "desc": "Самостійно та без підказок застосовує list comprehension, зрізи, розпакування кортежів та методи рядків.",
                "evidence": "Складна фільтрація подій [event.upper() for event in raw_events if ...], парсинг логів сервера",
            },
            {
                "title": "Дослідницький стиль: перевірка гіпотез",
                "desc": "Не боїться сказати 'не знаю': формулює гіпотезу, пише мінімальний тестовий скрипт і сам перевіряє поведінку.",
                "evidence": "Швидке самостійне тестування unpacking та операцій зрізів у консолі",
            },
            {
                "title": "Критичне мислення до вимог замовника",
                "desc": "Не приймає умови 'наосліп' — помічає суперечності в логіці та ставить точні запитання щодо меж і правил.",
                "evidence": "Питання по безпеці гілки else в системі доступу RBAC, аналіз умови order_amount vs final_cost",
            },
            {
                "title": "Глибинне розуміння розгалужень та меж",
                "desc": "Чітко відчуває, чому elif виключає попередній діапазон, та як працюють межі інтервалів (>= vs >).",
                "evidence": "Задачі на багаторівневі знижки, перевірку прав користувача та скоринг позичальника",
            },
        ],
        "bottlenecks": [
            {
                "title": "Декомпозиція: перехід від ТЗ до алгоритму",
                "severity": "high",
                "desc": "Прагнення відразу писати код, пропускаючи фазу аналізу вхідних/вихідних даних і складання плану дій.",
                "remedy": "Завжди виписувати підзадачі у блок 'Мій план дій' під терміналом перед початком написання коду.",
            },
            {
                "title": "Робота зі складним або абстрактним станом",
                "severity": "medium",
                "desc": "Плутанина при одночасному відстеженні кількох залежних змінних (де індекс, де номер, де накопичена сума).",
                "remedy": "Практикувати задачі з двома пов'язаними лічильниками (наприклад, поточна та максимальна серії).",
            },
            {
                "title": "Смисловий неймінг змінних",
                "severity": "medium",
                "desc": "Імена іноді описують дію (half_blocks_used), а не реальний зміст сутності (threshold_blocks).",
                "remedy": "Задавати собі контрольне питання: 'Яку реальну величину зберігає ця змінна в бізнес-моделі?'",
            },
            {
                "title": "Функціональна декомпозиція",
                "severity": "high",
                "desc": "Функції поки не використовуються для розділення складної задачі на автономні ізольовані частини.",
                "remedy": "Взяти вирішені задачі та переписати їх у вигляді 2–3 чистих функцій із чіткими параметрами та return.",
            },
        ],
        "theory_mastery": {
            "completed_topics": [
                {
                    "topic": "Урок 1: Базові типи даних та змінні (int, float, bool, None)",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
                {
                    "topic": "Урок 2: Робота з текстом: рядки (str), зрізи та методи",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
                {
                    "topic": "Урок 3: Булева логіка, оператори порівняння та розгалуження",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
                {
                    "topic": "Урок 4: Цикли for, while, break, continue, range",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
                {
                    "topic": "Урок 5: Списки (list), масиви та трансформації даних",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
                {
                    "topic": "Урок 6: Кортежі (tuple) та безпечне розпакування",
                    "status": "completed",
                    "grade": "🟢 Опановано",
                },
            ],
            "in_progress_milestone": "🎯 Закріплення перших навичок (15 комплексних бізнес-задач 'На подумати')",
            "next_theoretical_step": "Урок 7: Словники (dict), Урок 8: Множини (set), Урок 9: Проектування функцій (def)",
        },
        "action_plan": [
            {
                "step": 1,
                "title": "Пройти комплексні завдання 'На подумати'",
                "desc": "Завершити 15 завдань на закріплення перших навичок, обов'язково самостійно виписуючи підзадачі в чеклист під терміналом.",
            },
            {
                "step": 2,
                "title": "Правило '3 хвилини без коду'",
                "desc": "Отримавши задачу, 3 хвилини не чіпати клавіатуру: визначити Дано ➔ Потрібно знайти ➔ Проміжні змінні ➔ Порядок дій.",
            },
            {
                "step": 3,
                "title": "Опанувати словники (dict) та множини (set)",
                "desc": "Перейти до уроку 7 та 8, щоб розширити арсенал структур даних для швидкого групування та пошуку за O(1).",
            },
            {
                "step": 4,
                "title": "Практика функціональної декомпозиції",
                "desc": "Взяти будь-яку готову задачу (наприклад, валідатор паролів чи обробку замовлення) і розбити на 2-3 чисті функції з типізацією.",
            },
        ],
        "full_report_markdown": DEFAULT_BASELINE_REPORT_MD,
    }


@router.get("", response_model=ProfileResponse)
async def get_profile(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> ProfileResponse:
    # 1. Fetch user
    user = await session.get(User, user_id)
    if not user:
        # Fallback or demo user
        user = (await session.scalars(select(User).limit(1))).first()
        if not user:
            raise HTTPException(status_code=404, detail="Користувача не знайдено")
        user_id = user.id

    # 2. Compute stats
    total_tasks = await session.scalar(select(func.count(LearningTask.id))) or 1
    completed_tasks = (
        await session.scalar(
            select(func.count(UserTaskProgress.id)).where(
                UserTaskProgress.user_id == user_id,
                UserTaskProgress.status == "completed",
            )
        )
        or 0
    )

    total_lessons = await session.scalar(select(func.count(Lesson.id))) or 1
    completed_lessons = (
        await session.scalar(
            select(func.count(UserLessonProgress.id)).where(
                UserLessonProgress.user_id == user_id,
                UserLessonProgress.is_completed == True,  # noqa: E712
            )
        )
        or 0
    )

    readiness = None
    if not get_settings().retention_enabled:
        readiness = await calculate_readiness(user_id, session)

    stats = StudentStats(
        completed_tasks_count=completed_tasks,
        total_tasks_count=total_tasks,
        completed_lessons_count=completed_lessons,
        total_lessons_count=total_lessons,
        readiness_percent=readiness["overall_percent"] if readiness is not None else None,
        xp=user.xp,
        level=user.level,
    )

    # 3. Fetch evaluations from DB
    eval_stmt = (
        select(StudentEvaluation)
        .where(StudentEvaluation.user_id == user_id)
        .order_by(StudentEvaluation.created_at.desc())
    )
    evaluations = list((await session.scalars(eval_stmt)).all())

    # If no evaluation exists, seed the rich baseline evaluation for this user
    if not evaluations:
        base_dict = create_baseline_evaluation_dict(user_id)
        evaluation_obj = StudentEvaluation(
            id=base_dict["id"],
            user_id=user_id,
            evaluator_type=base_dict["evaluator_type"],
            evaluator_name=base_dict["evaluator_name"],
            version_title=base_dict["version_title"],
            overall_score=base_dict["overall_score"],
            current_level_label=base_dict["current_level_label"],
            summary=base_dict["summary"],
            radar_competencies=base_dict["radar_competencies"],
            strengths=base_dict["strengths"],
            bottlenecks=base_dict["bottlenecks"],
            theory_mastery=base_dict["theory_mastery"],
            action_plan=base_dict["action_plan"],
            full_report_markdown=base_dict["full_report_markdown"],
        )
        session.add(evaluation_obj)
        await session.commit()
        await session.refresh(evaluation_obj)
        evaluations = [evaluation_obj]

    # Map latest and history
    latest_obj = evaluations[0]
    latest_evaluation = EvaluationDetail(
        id=latest_obj.id,
        user_id=latest_obj.user_id,
        evaluator_type=latest_obj.evaluator_type,
        evaluator_name=latest_obj.evaluator_name,
        version_title=latest_obj.version_title,
        overall_score=latest_obj.overall_score,
        current_level_label=latest_obj.current_level_label,
        summary=latest_obj.summary,
        radar_competencies=latest_obj.radar_competencies or [],
        strengths=latest_obj.strengths or [],
        bottlenecks=latest_obj.bottlenecks or [],
        theory_mastery=latest_obj.theory_mastery or {},
        action_plan=latest_obj.action_plan or [],
        full_report_markdown=latest_obj.full_report_markdown,
        created_at=latest_obj.created_at or datetime.utcnow(),
    )

    history = [
        EvaluationSummary(
            id=e.id,
            version_title=e.version_title,
            evaluator_name=e.evaluator_name,
            evaluator_type=e.evaluator_type,
            overall_score=e.overall_score,
            current_level_label=e.current_level_label,
            created_at=e.created_at or datetime.utcnow(),
        )
        for e in evaluations
    ]

    return ProfileResponse(
        user_id=user.id,
        email=user.email,
        level=user.level,
        xp=user.xp,
        stats=stats,
        latest_evaluation=latest_evaluation,
        evaluations_history=history,
    )


@router.get("/evaluations/{evaluation_id}", response_model=EvaluationDetail)
async def get_evaluation_by_id(
    evaluation_id: str,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> EvaluationDetail:
    ev = await session.get(StudentEvaluation, evaluation_id)
    if not ev or ev.user_id != user_id:
        raise HTTPException(status_code=404, detail="Звіт не знайдено")

    return EvaluationDetail(
        id=ev.id,
        user_id=ev.user_id,
        evaluator_type=ev.evaluator_type,
        evaluator_name=ev.evaluator_name,
        version_title=ev.version_title,
        overall_score=ev.overall_score,
        current_level_label=ev.current_level_label,
        summary=ev.summary,
        radar_competencies=ev.radar_competencies or [],
        strengths=ev.strengths or [],
        bottlenecks=ev.bottlenecks or [],
        theory_mastery=ev.theory_mastery or {},
        action_plan=ev.action_plan or [],
        full_report_markdown=ev.full_report_markdown,
        created_at=ev.created_at or datetime.utcnow(),
    )


@router.post("/evaluations/generate", response_model=EvaluationDetail)
async def generate_evaluation(
    payload: GenerateEvaluationInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> EvaluationDetail:
    """
    Generates a new AI evaluation snapshot based on current progress.
    Can be called in the future through AI integration or automated mentor review.
    """
    completed_tasks_count = (
        await session.scalar(
            select(func.count(UserTaskProgress.id)).where(
                UserTaskProgress.user_id == user_id,
                UserTaskProgress.status == "completed",
            )
        )
        or 0
    )
    completed_lessons_count = (
        await session.scalar(
            select(func.count(UserLessonProgress.id)).where(
                UserLessonProgress.user_id == user_id,
                UserLessonProgress.is_completed == True,  # noqa: E712
            )
        )
        or 0
    )

    # Dynamic calculation or AI synthesis
    eval_count = (
        await session.scalar(
            select(func.count(StudentEvaluation.id)).where(StudentEvaluation.user_id == user_id)
        )
        or 0
    )

    version_num = eval_count + 1
    new_score = round(min(10.0, 5.0 + (completed_tasks_count * 0.05)), 1)

    new_report_md = f"""# Аналітичний звіт від AI Mentor (Версія {version_num}.0)

## Оцінка динаміки: **{new_score} / 10**
* Опановано уроків теорії: **{completed_lessons_count}**
* Виконано практичних задач: **{completed_tasks_count}**

### Висновок AI-асистента:
Студент продовжує активну роботу на платформі. Усі завершені задачі демонструють стабільне засвоєння синтаксичних структур. Основна увага продовжує фокусуватися на підвищенні алгоритмічної самостійності.
"""
    if payload.focus_notes:
        new_report_md += f"\n\n### Додатковий коментар куратора:\n{payload.focus_notes}\n"

    base = create_baseline_evaluation_dict(user_id)
    new_eval = StudentEvaluation(
        user_id=user_id,
        evaluator_type="ai_mentor",
        evaluator_name=payload.evaluator_name or "AI Mentor & Senior Tech Lead",
        version_title=f"Діагностика #{version_num}: AI зріз знань та динаміка прогресу",
        overall_score=new_score,
        current_level_label=f"Початківець+ ({new_score}/10)",
        summary=f"Оновлений аналітичний зріз від AI Mentor. Зафіксовано {completed_tasks_count} виконаних задач та {completed_lessons_count} вивчених тем.",
        radar_competencies=base["radar_competencies"],
        strengths=base["strengths"],
        bottlenecks=base["bottlenecks"],
        theory_mastery=base["theory_mastery"],
        action_plan=base["action_plan"],
        full_report_markdown=new_report_md,
    )
    session.add(new_eval)
    await session.commit()
    await session.refresh(new_eval)

    return EvaluationDetail(
        id=new_eval.id,
        user_id=new_eval.user_id,
        evaluator_type=new_eval.evaluator_type,
        evaluator_name=new_eval.evaluator_name,
        version_title=new_eval.version_title,
        overall_score=new_eval.overall_score,
        current_level_label=new_eval.current_level_label,
        summary=new_eval.summary,
        radar_competencies=new_eval.radar_competencies or [],
        strengths=new_eval.strengths or [],
        bottlenecks=new_eval.bottlenecks or [],
        theory_mastery=new_eval.theory_mastery or {},
        action_plan=new_eval.action_plan or [],
        full_report_markdown=new_eval.full_report_markdown,
        created_at=new_eval.created_at or datetime.utcnow(),
    )
