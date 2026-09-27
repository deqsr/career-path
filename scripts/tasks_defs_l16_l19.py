"""
Tasks definition for Lessons 16 to 19 (4 practical tasks).
- Zero emojis.
- Clean condition statements.
"""

TASKS_L16_L19 = [
    {
        "id": "py-task-log-analyzer",
        "title": "Комплексний аналізатор логів сервісу автентифікації",
        "target_lesson_id": "lesson-python-core-16",
        "brief": """Система моніторингу аналізує логи сервера після збою.
Початкові дані:
- raw_logs = [
    "2026-09-25 10:00:01 [INFO] Server started on port 8000",
    "2026-09-25 10:02:15 [ERROR] DatabaseConnectionError: host unreachable",
    "2026-09-25 10:03:00 [WARNING] HighMemoryUsage: 85% reached",
    "2026-09-25 10:05:42 [ERROR] PaymentTimeout: provider not responding"
]

Ваше завдання:
1. За допомогою спискового включення відфільтруйте записи логів, які містять рівень '[ERROR]'.
2. Витягніть лише текстове повідомлення про помилку (все, що йде після мітки '[ERROR] '), та збережіть у список error_messages.
3. Підрахуйте загальну кількість знайдених критичних помилок у total_errors.
4. Виведіть error_messages та total_errors у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "error_messages містить повідомлення обох помилок",
            "total_errors дорівнює 2",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_logs = [
    "2026-09-25 10:00:01 [INFO] Server started on port 8000",
    "2026-09-25 10:02:15 [ERROR] DatabaseConnectionError: host unreachable",
    "2026-09-25 10:03:00 [WARNING] HighMemoryUsage: 85% reached",
    "2026-09-25 10:05:42 [ERROR] PaymentTimeout: provider not responding"
]

# 1. Відфільтруйте логи рівня [ERROR] у список error_messages
# 2. Розрахуйте total_errors
# 3. Виведіть результати
""",
        "test_code": """assert 'error_messages' in locals(), "Створіть error_messages"
assert len(error_messages) == 2, f"Очікувалося 2 помилки, отримано {len(error_messages)}"
assert 'DatabaseConnectionError' in error_messages[0]
assert 'total_errors' in locals() and total_errors == 2
""",
        "solution_code": """raw_logs = [
    "2026-09-25 10:00:01 [INFO] Server started on port 8000",
    "2026-09-25 10:02:15 [ERROR] DatabaseConnectionError: host unreachable",
    "2026-09-25 10:03:00 [WARNING] HighMemoryUsage: 85% reached",
    "2026-09-25 10:05:42 [ERROR] PaymentTimeout: provider not responding"
]

error_messages = [log.split("[ERROR] ")[1] for log in raw_logs if "[ERROR]" in log]
total_errors = len(error_messages)

print(error_messages, total_errors)
""",
        "solution_explanation": "Фільтрація за підрядком '[ERROR]' знаходить дві помилки та витягує опис збою за допомогою split.",
        "hints": [
            {"level": 1, "content": "Використайте split('[ERROR] ')[1] у списковому включенні з умовою if '[ERROR]' in log."},
            {"level": 2, "content": "error_messages = [log.split('[ERROR] ')[1] for log in raw_logs if '[ERROR]' in log]; total_errors = len(error_messages)"}
        ]
    },
    {
        "id": "py-task-code-refactor",
        "title": "Рефакторинг коду за стандартами PEP 8 та типізацією",
        "target_lesson_id": "lesson-python-core-17",
        "brief": """Перепишіть код пагінації відповідно до стандартів чистого коду PEP 8.

Вимоги:
1. Оголосіть константу MAX_PAGE_SIZE = 100.
2. Оголосіть функцію get_page_slice(total_items: int, page: int = 1, page_size: int = 20) -> tuple[int, int]:
   - Додайте рядок документації (docstring) 'Обчислює індекси початку та кінця зрізу для пагінації.'
   - Якщо page_size перевищує MAX_PAGE_SIZE, обмежте його константою.
   - Обчисліть індекс початку зрізу start_idx та індекс кінця end_idx (не більше за total_items).
   - Поверніть кортеж (start_idx, end_idx).
3. Розрахуйте pagination_slice = get_page_slice(150, page=2, page_size=20) та виведіть pagination_slice у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено константу MAX_PAGE_SIZE = 100",
            "Оголошено функцію з Type Hints",
            "get_page_slice(150, 2, 20) повертає (20, 40)",
            "Виведено результат у консоль"
        ],
        "starter_code": """# 1. Оголосіть константу MAX_PAGE_SIZE
# 2. Оголосіть get_page_slice з типізацією та docstring
# 3. Обчисліть pagination_slice для 150 елементів (page=2, page_size=20)
# 4. Виведіть pagination_slice
""",
        "test_code": """assert 'MAX_PAGE_SIZE' in locals() and MAX_PAGE_SIZE == 100
assert 'get_page_slice' in locals()
assert get_page_slice(150, 1, 20) == (0, 20)
assert get_page_slice(150, 2, 20) == (20, 40)
assert get_page_slice(50, 1, 200) == (0, 50)
assert 'pagination_slice' in locals() and pagination_slice == (20, 40)
""",
        "solution_code": """MAX_PAGE_SIZE = 100

def get_page_slice(total_items: int, page: int = 1, page_size: int = 20) -> tuple[int, int]:
    \"\"\"Обчислює індекси початку та кінця зрізу для пагінації.\"\"\"
    if page_size > MAX_PAGE_SIZE:
        page_size = MAX_PAGE_SIZE
    start_idx = (page - 1) * page_size
    end_idx = min(start_idx + page_size, total_items)
    return (start_idx, end_idx)

pagination_slice = get_page_slice(150, page=2, page_size=20)
print(pagination_slice)
""",
        "solution_explanation": "Код відповідає PEP 8: чисті назви, явні анотації типів, константа у верхньому регістрі та docstring.",
        "hints": [
            {"level": 1, "content": "Формула індексів: start = (page - 1) * page_size; end = min(start + page_size, total_items)."},
            {"level": 2, "content": "Поверніть кортеж: return (start_idx, end_idx)"}
        ]
    },
    {
        "id": "py-task-pattern-matcher",
        "title": "Маршрутизатор вебхуків платіжної системи через match / case",
        "target_lesson_id": "lesson-python-core-18",
        "brief": """Реалізуйте обробник подій платіжного шлюзу за допомогою конструкції match / case.

Вимоги:
1. Оголосіть функцію route_webhook(event: dict) -> str.
2. За допомогою match event обробіть випадки:
   - Словник із 'type': 'PAYMENT_SUCCESS', 'order_id': oid, 'amount': amt -> рядок f'Paid {amt} for order {oid}'
   - Словник із 'type': 'REFUND_REQUESTED', 'order_id': oid -> рядок f'Refund initiated for order {oid}'
   - Словник із 'type': 'DISPUTE_OPENED', 'order_id': oid, 'reason': r -> рядок f'Dispute on {oid}: {r}'
   - Будь-який інший випадок (case _) -> 'Unsupported event'
3. Перевірте роботу на події:
   ev = {'type': 'PAYMENT_SUCCESS', 'order_id': 'ORD-441', 'amount': 750.0}
   res = route_webhook(ev)
4. Виведіть res у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Використано конструкцію match event",
            "route_webhook повертає точні рядки для кожного шаблону",
            "res дорівнює 'Paid 750.0 for order ORD-441'",
            "Виведено res у консоль"
        ],
        "starter_code": """# 1. Оголосіть route_webhook через match event
# 2. Обробіть тестову подію ev
# 3. Виведіть res
""",
        "test_code": """assert 'route_webhook' in locals()
assert route_webhook({'type': 'PAYMENT_SUCCESS', 'order_id': '1', 'amount': 10}) == 'Paid 10 for order 1'
assert route_webhook({'type': 'REFUND_REQUESTED', 'order_id': '2'}) == 'Refund initiated for order 2'
assert route_webhook({}) == 'Unsupported event'
assert 'res' in locals() and res == 'Paid 750.0 for order ORD-441'
""",
        "solution_code": """def route_webhook(event: dict) -> str:
    match event:
        case {"type": "PAYMENT_SUCCESS", "order_id": oid, "amount": amt}:
            return f"Paid {amt} for order {oid}"
        case {"type": "REFUND_REQUESTED", "order_id": oid}:
            return f"Refund initiated for order {oid}"
        case {"type": "DISPUTE_OPENED", "order_id": oid, "reason": r}:
            return f"Dispute on {oid}: {r}"
        case _:
            return "Unsupported event"

ev = {"type": "PAYMENT_SUCCESS", "order_id": "ORD-441", "amount": 750.0}
res = route_webhook(ev)
print(res)
""",
        "solution_explanation": "match/case автоматично деструктурує словник та присвоює змінні без ручного звернення за ключами.",
        "hints": [
            {"level": 1, "content": "Використовуйте шаблони співпадіння словників: case {'type': '...', ...}:"},
            {"level": 2, "content": "case {'type': 'PAYMENT_SUCCESS', 'order_id': oid, 'amount': amt}: return f'Paid {amt} for order {oid}'"}
        ]
    },
    {
        "id": "py-task-fermi-estimator",
        "title": "Оцінка Фермі: розрахунок серверної пам'яті та пропускної здатності",
        "target_lesson_id": "lesson-python-core-19",
        "brief": """Оцініть вимоги до серверної інфраструктури для бекенд-сервісу за методом Фермі.

Початкові метрики:
- daily_active_users = 100000 (100 тисяч активних користувачів на добу)
- requests_per_user_per_day = 50 (середня кількість запитів від одного клієнта за день)
- avg_payload_kb = 2.0 (середній розмір корисної відповіді в кілобайтах)

Ваше завдання:
1. Визначте загальну добову кількість запитів, яку має обробити система (збережіть у total_daily_requests).
2. Визначте середню пропускну здатність у запитах на секунду (RPS) з урахуванням кількості секунд у добі, округливши до 2 знаків після коми (збережіть у average_rps).
3. Визначте сумарний добовий обсяг вихідного трафіку в гігабайтах (ГБ) з урахуванням того, що 1 ГБ = 1024 * 1024 КБ, округливши до 2 знаків (збережіть у daily_traffic_gb).
4. Виведіть average_rps та daily_traffic_gb у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "total_daily_requests дорівнює 5000000",
            "average_rps дорівнює 57.87",
            "daily_traffic_gb дорівнює 9.54",
            "Виведено результати у консоль"
        ],
        "starter_code": """daily_active_users = 100000
requests_per_user_per_day = 50
avg_payload_kb = 2.0

# 1. Розрахуйте total_daily_requests
# 2. Розрахуйте average_rps (запити / 86400 секунд у добі)
# 3. Розрахуйте daily_traffic_gb (обсяг трафіку в ГБ)
# 4. Виведіть average_rps та daily_traffic_gb
""",
        "test_code": """assert 'total_daily_requests' in locals() and total_daily_requests == 5000000
assert 'average_rps' in locals() and average_rps == 57.87
assert 'daily_traffic_gb' in locals() and daily_traffic_gb == 9.54
""",
        "solution_code": """daily_active_users = 100000
requests_per_user_per_day = 50
avg_payload_kb = 2.0

total_daily_requests = daily_active_users * requests_per_user_per_day
average_rps = round(total_daily_requests / 86400, 2)
daily_traffic_gb = round((total_daily_requests * avg_payload_kb) / (1024 * 1024), 2)

print(average_rps, daily_traffic_gb)
""",
        "solution_explanation": "5 мільйонів запитів на добу дають приблизно ~58 RPS та ~9.54 ГБ вихідного трафіку щодня.",
        "hints": [
            {"level": 1, "content": "У добі 86400 секунд (24 * 3600). Для переведення КБ у ГБ поділіть на (1024 * 1024)."},
            {"level": 2, "content": "average_rps = round(total_daily_requests / 86400, 2); daily_traffic_gb = round((total_daily_requests * avg_payload_kb) / (1024 * 1024), 2)"}
        ]
    }
]

print(f"Loaded {len(TASKS_L16_L19)} tasks for L16..L19.")
