"""
Tasks definition for Lessons 6 to 10 (17 practical tasks).
Strict rules:
- Lessons 6-8: No def, No class.
- Lessons 9-10: def allowed, No class.
- No direct solution formulas in brief or starter_code.
- Detailed Level 1 and Level 2 hints.
- Zero emojis.
"""

TASKS_L6_L10 = [
    # --- LESSON 6: Кортежі (tuple) ---
    {
        "id": "py-task-coordinate-parser",
        "title": "Парсинг кортежів географічних координат серверних датацентрів",
        "target_lesson_id": "lesson-python-core-6",
        "brief": """Система моніторингу мережі отримує локації серверів у вигляді кортежів.
Початкові дані:
- raw_location = ("EU-Central", 50.1109, 8.6821, "Frankfurt", "Active", "DC-01")

Ваше завдання:
1. За допомогою техніки розпакування послідовностей (tuple unpacking) та збирання залишку через зірочку (*extra_meta) розпакуйте raw_location:
   - Перший елемент збережіть у region_code.
   - Другий та третій елементи — у координати lat та lon.
   - Четвертий елемент — у city_name.
   - Усі наступні елементи кортежу зберіть у список extra_meta.
2. Сформуйте новий кортеж geo_point, що містить тільки числові координати (lat, lon).
3. Сформуйте звітний рядок location_summary у форматі f-string: '<city_name> (<region_code>): Lat <lat>, Lon <lon>'.
4. Виведіть geo_point, extra_meta та location_summary у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "region_code дорівнює 'EU-Central'",
            "geo_point дорівнює (50.1109, 8.6821)",
            "city_name дорівнює 'Frankfurt'",
            "extra_meta містить ['Active', 'DC-01']",
            "location_summary містить 'Frankfurt (EU-Central): Lat 50.1109, Lon 8.6821'",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_location = ("EU-Central", 50.1109, 8.6821, "Frankfurt", "Active", "DC-01")

# 1. Розпакуйте raw_location за допомогою *extra_meta
# 2. Сформуйте кортеж geo_point = (lat, lon)
# 3. Сформуйте location_summary
# 4. Виведіть результати
""",
        "test_code": """assert 'region_code' in locals(), "Створіть region_code"
assert region_code == 'EU-Central', f"Очікувалося 'EU-Central', отримано '{region_code}'"
assert 'geo_point' in locals(), "Створіть geo_point"
assert geo_point == (50.1109, 8.6821), f"Очікувалося (50.1109, 8.6821), отримано {geo_point}"
assert 'extra_meta' in locals(), "Створіть extra_meta"
assert extra_meta == ['Active', 'DC-01'], f"Очікувалося ['Active', 'DC-01'], отримано {extra_meta}"
assert 'location_summary' in locals(), "Створіть location_summary"
assert location_summary == 'Frankfurt (EU-Central): Lat 50.1109, Lon 8.6821', f"Отримано: '{location_summary}'"
""",
        "solution_code": """raw_location = ("EU-Central", 50.1109, 8.6821, "Frankfurt", "Active", "DC-01")

region_code, lat, lon, city_name, *extra_meta = raw_location
geo_point = (lat, lon)
location_summary = f"{city_name} ({region_code}): Lat {lat}, Lon {lon}"

print(geo_point, extra_meta, location_summary)
""",
        "solution_explanation": "Розпакування з *extra_meta акумулює хвостові поля в список, а компактний кортеж geo_point фіксує незмінні координати.",
        "hints": [
            {"level": 1, "content": "Використовуйте зірочку для залишкових елементів: var1, var2, var3, var4, *rest = tuple."},
            {"level": 2, "content": "region_code, lat, lon, city_name, *extra_meta = raw_location; geo_point = (lat, lon)"}
        ]
    },
    {
        "id": "py-task-db-record-unpacking",
        "title": "Розпакування рядка реляційної бази даних та аудит-міток",
        "target_lesson_id": "lesson-python-core-6",
        "brief": """Драйвер реляційної бази даних повертає рядок результату SQL-запиту як кортеж.
Початкова змінна:
- db_row = (1042, "admin@service.ua", "active", "2026-09-01", "login_ok", "profile_updated", "ip_verified")

Ваше завдання:
1. За допомогою розпакування кортежу виділіть перші 4 обов'язкові колонки у змінні user_id, email, account_status та created_at.
2. Усі подальші динамічні аудит-мітки зберіть у список audit_events через зірочку *audit_events.
3. Підрахуйте кількість зафіксованих аудит-подій та збережіть у audit_count.
4. Виведіть user_id, email, account_status, audit_events та audit_count у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "user_id дорівнює 1042",
            "email дорівнює 'admin@service.ua'",
            "account_status дорівнює 'active'",
            "created_at дорівнює '2026-09-01'",
            "audit_events містить ['login_ok', 'profile_updated', 'ip_verified']",
            "audit_count дорівнює 3",
            "Виведено результати у консоль"
        ],
        "starter_code": """db_row = (1042, "admin@service.ua", "active", "2026-09-01", "login_ok", "profile_updated", "ip_verified")

# 1. Розпакуйте рядок бази даних через *audit_events
# 2. Розрахуйте audit_count
# 3. Виведіть результати
""",
        "test_code": """assert 'user_id' in locals(), "Створіть user_id"
assert user_id == 1042, f"Очікувалося 1042, отримано {user_id}"
assert 'email' in locals(), "Створіть email"
assert email == 'admin@service.ua', f"Очікувалося 'admin@service.ua', отримано '{email}'"
assert 'audit_events' in locals(), "Створіть audit_events"
assert audit_events == ['login_ok', 'profile_updated', 'ip_verified'], f"Отримано: {audit_events}"
assert 'audit_count' in locals(), "Створіть audit_count"
assert audit_count == 3, f"Очікувалося 3, отримано {audit_count}"
""",
        "solution_code": """db_row = (1042, "admin@service.ua", "active", "2026-09-01", "login_ok", "profile_updated", "ip_verified")

user_id, email, account_status, created_at, *audit_events = db_row
audit_count = len(audit_events)

print(user_id, email, account_status, audit_events, audit_count)
""",
        "solution_explanation": "Розпакування з префіксом зірочки дозволяє відокремити фіксовану схему колонок таблиці від змінного списку пов'язаних подій.",
        "hints": [
            {"level": 1, "content": "Схема розпакування: a, b, c, d, *rest = db_row."},
            {"level": 2, "content": "user_id, email, account_status, created_at, *audit_events = db_row; audit_count = len(audit_events)"}
        ]
    },
    {
        "id": "py-task-gateway-config",
        "title": "Незмінний конфігураційний кортеж для зовнішнього API",
        "target_lesson_id": "lesson-python-core-6",
        "brief": """Для виклику платіжного шлюзу формується незмінний конфігураційний кортеж.
Початкові змінні:
- service_name = "payment_gw"
- host = "api.pay.ua"
- port = 8443
- timeout = 15

Ваше завдання:
1. Об'єднайте змінні в незмінний кортеж gateway_config у порядку: (service_name, host, port, timeout).
2. За допомогою f-рядка та значень із кортежу сформуйте повну URL-адресу базового ендпоінта base_url у вигляді: 'https://<host>:<port>/v1'.
3. Перевірте, чи є тип змінної gateway_config кортежем, та збережіть результат перевірки у булеву змінну is_tuple_type.
4. Виведіть gateway_config, base_url та is_tuple_type у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 15,
        "acceptance_criteria": [
            "gateway_config дорівнює ('payment_gw', 'api.pay.ua', 8443, 15)",
            "base_url дорівнює 'https://api.pay.ua:8443/v1'",
            "is_tuple_type дорівнює True",
            "Виведено результати у консоль"
        ],
        "starter_code": """service_name = "payment_gw"
host = "api.pay.ua"
port = 8443
timeout = 15

# 1. Створіть кортеж gateway_config
# 2. Сформуйте base_url
# 3. Перевірте тип через isinstance
# 4. Виведіть результати
""",
        "test_code": """assert 'gateway_config' in locals(), "Створіть gateway_config"
assert gateway_config == ('payment_gw', 'api.pay.ua', 8443, 15), f"Отримано: {gateway_config}"
assert 'base_url' in locals(), "Створіть base_url"
assert base_url == 'https://api.pay.ua:8443/v1', f"Очікувалося 'https://api.pay.ua:8443/v1', отримано '{base_url}'"
assert 'is_tuple_type' in locals(), "Створіть is_tuple_type"
assert is_tuple_type is True, "is_tuple_type має бути True"
""",
        "solution_code": """service_name = "payment_gw"
host = "api.pay.ua"
port = 8443
timeout = 15

gateway_config = (service_name, host, port, timeout)
base_url = f"https://{gateway_config[1]}:{gateway_config[2]}/v1"
is_tuple_type = isinstance(gateway_config, tuple)

print(gateway_config, base_url, is_tuple_type)
""",
        "solution_explanation": "Кортеж гарантує незмінність критичних конфігураційних параметрів у пам'яті під час роботи бекенда.",
        "hints": [
            {"level": 1, "content": "Для перевірки типу скористайтеся функцією isinstance(gateway_config, tuple)."},
            {"level": 2, "content": "gateway_config = (service_name, host, port, timeout); base_url = f'https://{host}:{port}/v1'; is_tuple_type = isinstance(gateway_config, tuple)"}
        ]
    },

    # --- LESSON 7: Словники (dict) ---
    {
        "id": "py-task-user-registry",
        "title": "Управління реєстром користувачів та швидкий пошук",
        "target_lesson_id": "lesson-python-core-7",
        "brief": """Бекенд зберігає кеш користувачів у вигляді словника з пошуком за ID за час O(1).
Початкові дані:
- users_cache = {
    101: {"username": "alex", "role": "admin", "is_active": True},
    102: {"username": "olena", "role": "editor", "is_active": True},
    103: {"username": "dmytro", "role": "guest", "is_active": False},
}

Ваше завдання:
1. За допомогою безпечного методу .get() отримайте роль користувача з ID 102 у змінну user_102_role.
2. Спробуйте отримати словник користувача з неіснуючим ID 999. Якщо такого ключа немає, поверніть словник за замовчуванням {"username": "anonymous", "role": "guest"} у змінну fallback_user.
3. Оновіть статус користувача 103, змінивши "is_active" на True безпосередньо у словнику users_cache.
4. Додайте нового користувача з ID 104: {"username": "iryna", "role": "editor", "is_active": True}.
5. За допомогою Dict Comprehension сформуйте словник active_usernames_by_id, де ключем є ID користувача, а значенням — його username, але ТІЛЬКИ для тих користувачів, у яких "is_active" дорівнює True.
6. Виведіть active_usernames_by_id у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "user_102_role дорівнює 'editor'",
            "fallback_user містить {'username': 'anonymous', 'role': 'guest'}",
            "Користувач 103 має is_active == True",
            "Користувача 104 додано до users_cache",
            "active_usernames_by_id містить {101: 'alex', 102: 'olena', 103: 'dmytro', 104: 'iryna'}",
            "Виведено active_usernames_by_id у консоль"
        ],
        "starter_code": """users_cache = {
    101: {"username": "alex", "role": "admin", "is_active": True},
    102: {"username": "olena", "role": "editor", "is_active": True},
    103: {"username": "dmytro", "role": "guest", "is_active": False},
}

# 1. Отримайте user_102_role через .get()
# 2. Отримайте fallback_user для ID 999
# 3. Активуйте користувача 103 (is_active = True)
# 4. Додайте користувача 104 (iryna)
# 5. Створіть active_usernames_by_id через Dict Comprehension
# 6. Виведіть active_usernames_by_id
""",
        "test_code": """assert 'user_102_role' in locals(), "Створіть user_102_role"
assert user_102_role == 'editor', f"Очікувалося 'editor', отримано '{user_102_role}'"
assert 'fallback_user' in locals(), "Створіть fallback_user"
assert fallback_user == {"username": "anonymous", "role": "guest"}, f"Отримано: {fallback_user}"
assert users_cache[103]["is_active"] is True, "is_active для 103 має бути True"
assert 104 in users_cache, "Додайте користувача 104"
assert 'active_usernames_by_id' in locals(), "Створіть active_usernames_by_id"
assert active_usernames_by_id == {101: 'alex', 102: 'olena', 103: 'dmytro', 104: 'iryna'}, f"Отримано: {active_usernames_by_id}"
""",
        "solution_code": """users_cache = {
    101: {"username": "alex", "role": "admin", "is_active": True},
    102: {"username": "olena", "role": "editor", "is_active": True},
    103: {"username": "dmytro", "role": "guest", "is_active": False},
}

user_102_role = users_cache.get(102, {}).get("role")
fallback_user = users_cache.get(999, {"username": "anonymous", "role": "guest"})
users_cache[103]["is_active"] = True
users_cache[104] = {"username": "iryna", "role": "editor", "is_active": True}

active_usernames_by_id = {
    user_id: data["username"]
    for user_id, data in users_cache.items()
    if data["is_active"]
}

print(active_usernames_by_id)
""",
        "solution_explanation": "Метод .get() уникає KeyError. Включення словника {k: v for k, v in dict.items() if ...} дозволяє швидко фільтрувати та індексувати дані за ключем.",
        "hints": [
            {"level": 1, "content": "Для безпечного читання використовуйте dict.get(key, default). Для Dict Comprehension використайте цикл по users_cache.items()."},
            {"level": 2, "content": "active_usernames_by_id = {uid: u['username'] for uid, u in users_cache.items() if u['is_active']}"}
        ]
    },
    {
        "id": "py-task-status-aggregation",
        "title": "Агрегація частоти HTTP статус-кодів у логах",
        "target_lesson_id": "lesson-python-core-7",
        "brief": """Сервіс моніторингу аналізує список отриманих статус-кодів веб-сервера.
Початкові дані:
- status_codes = [200, 404, 200, 500, 200, 404, 200, 500, 200]

Ваше завдання:
1. За допомогою циклу for створіть словник status_counts, де ключами будуть унікальні числові статус-коди, а значеннями — кількість їх появ у списку.
2. Знайдіть загальну кількість запитів у total_requests за допомогою функції len().
3. Розрахуйте відсоток успішних відповідей (код 200) від загальної кількості запитів та збережіть його у success_rate_percent, округливши до 1 знака після коми.
4. Виведіть status_counts, total_requests та success_rate_percent у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "status_counts містить {200: 5, 404: 2, 500: 2}",
            "total_requests дорівнює 9",
            "success_rate_percent дорівнює 55.6",
            "Виведено результати у консоль"
        ],
        "starter_code": """status_codes = [200, 404, 200, 500, 200, 404, 200, 500, 200]

status_counts = {}

# 1. Підрахуйте частоту кожного статусу у словнику status_counts
# 2. Розрахуйте total_requests
# 3. Обчисліть success_rate_percent
# 4. Виведіть результати
""",
        "test_code": """assert 'status_counts' in locals(), "Створіть status_counts"
assert status_counts == {200: 5, 404: 2, 500: 2}, f"Очікувалося {{200: 5, 404: 2, 500: 2}}, отримано {status_counts}"
assert 'total_requests' in locals(), "Створіть total_requests"
assert total_requests == 9, f"Очікувалося 9, отримано {total_requests}"
assert 'success_rate_percent' in locals(), "Створіть success_rate_percent"
assert success_rate_percent == 55.6, f"Очікувалося 55.6, отримано {success_rate_percent}"
""",
        "solution_code": """status_codes = [200, 404, 200, 500, 200, 404, 200, 500, 200]

status_counts = {}
for code in status_codes:
    status_counts[code] = status_counts.get(code, 0) + 1

total_requests = len(status_codes)
success_count = status_counts.get(200, 0)
success_rate_percent = round((success_count / total_requests) * 100, 1)

print(status_counts, total_requests, success_rate_percent)
""",
        "solution_explanation": "Шаблон status_counts[code] = status_counts.get(code, 0) + 1 — це канонічний спосіб підрахунку частот без виникнення KeyError.",
        "hints": [
            {"level": 1, "content": "Для підрахунку частот використовуйте status_counts[code] = status_counts.get(code, 0) + 1."},
            {"level": 2, "content": "success_rate_percent = round((status_counts.get(200, 0) / total_requests) * 100, 1)"}
        ]
    },
    {
        "id": "py-task-config-merger",
        "title": "Безпечне злиття базової та перевизначеної конфігурацій",
        "target_lesson_id": "lesson-python-core-7",
        "brief": """Бекенд завантажує стандартні конфігураційні параметри та накладає на них значення з файлу середовища.
Початкові дані:
- default_config = {"host": "localhost", "port": 8000, "debug": False, "timeout": 30}
- env_overrides = {"debug": True, "port": 9000, "workers": 4}

Ваше завдання:
1. Створіть новий словник active_config, який поєднує обидва словники. Значення з env_overrides повинні перевизначати однойменні значення з default_config, а нові ключі (наприклад, "workers") мають бути додані.
2. При цьому вихідні словники default_config та env_overrides НЕ повинні бути модифіковані (вони мають зберегти свій початковий стан).
3. Виведіть active_config у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 15,
        "acceptance_criteria": [
            "active_config містить {'host': 'localhost', 'port': 9000, 'debug': True, 'timeout': 30, 'workers': 4}",
            "default_config не змінився (містить port: 8000, debug: False)",
            "Виведено active_config у консоль"
        ],
        "starter_code": """default_config = {"host": "localhost", "port": 8000, "debug": False, "timeout": 30}
env_overrides = {"debug": True, "port": 9000, "workers": 4}

# 1. Створіть active_config шляхом злиття (використайте оператор | або метод .copy() з .update())
# 2. Переконайтеся, що default_config не мутував
# 3. Виведіть active_config
""",
        "test_code": """assert 'active_config' in locals(), "Створіть active_config"
assert active_config == {"host": "localhost", "port": 9000, "debug": True, "timeout": 30, "workers": 4}, f"Отримано: {active_config}"
assert default_config["port"] == 8000, "default_config не повинен змінюватися"
assert default_config["debug"] is False, "default_config не повинен змінюватися"
""",
        "solution_code": """default_config = {"host": "localhost", "port": 8000, "debug": False, "timeout": 30}
env_overrides = {"debug": True, "port": 9000, "workers": 4}

active_config = default_config | env_overrides

print(active_config)
""",
        "solution_explanation": "Оператор об'єднання словників | (доступний у Python 3.9+) створює новий словник, де праві операнди мають пріоритет над лівими, не змінюючи оригінали.",
        "hints": [
            {"level": 1, "content": "У сучасному Python для безпечного злиття словників використовується оператор |."},
            {"level": 2, "content": "Використайте: active_config = default_config | env_overrides"}
        ]
    },
    {
        "id": "py-task-session-indexer",
        "title": "Групування сесій користувачів за ідентифікатором клієнта",
        "target_lesson_id": "lesson-python-core-7",
        "brief": """Шлюз автентифікації отримує плоский список відкритих веб-сесій.
Початкові дані:
- raw_sessions = [
    {"session_id": "s-101", "user_id": 42},
    {"session_id": "s-102", "user_id": 99},
    {"session_id": "s-103", "user_id": 42},
    {"session_id": "s-104", "user_id": 15},
    {"session_id": "s-105", "user_id": 99},
]

Ваше завдання:
1. За допомогою циклу for згрупуйте сесії у словник user_sessions_map, де ключем є числовий user_id, а значенням — список рядків session_id, що належать цьому користувачеві.
2. Якщо користувача ще немає у словнику, ініціалізуйте для нього порожній список перед додаванням або використайте перевірку наявності ключа.
3. Виведіть user_sessions_map у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "user_sessions_map містить {42: ['s-101', 's-103'], 99: ['s-102', 's-105'], 15: ['s-104']}",
            "Виведено user_sessions_map у консоль"
        ],
        "starter_code": """raw_sessions = [
    {"session_id": "s-101", "user_id": 42},
    {"session_id": "s-102", "user_id": 99},
    {"session_id": "s-103", "user_id": 42},
    {"session_id": "s-104", "user_id": 15},
    {"session_id": "s-105", "user_id": 99},
]

user_sessions_map = {}

# 1. Згрупуйте session_id за user_id
# 2. Виведіть user_sessions_map
""",
        "test_code": """assert 'user_sessions_map' in locals(), "Створіть user_sessions_map"
assert user_sessions_map == {42: ['s-101', 's-103'], 99: ['s-102', 's-105'], 15: ['s-104']}, f"Отримано: {user_sessions_map}"
""",
        "solution_code": """raw_sessions = [
    {"session_id": "s-101", "user_id": 42},
    {"session_id": "s-102", "user_id": 99},
    {"session_id": "s-103", "user_id": 42},
    {"session_id": "s-104", "user_id": 15},
    {"session_id": "s-105", "user_id": 99},
]

user_sessions_map = {}
for item in raw_sessions:
    uid = item["user_id"]
    sid = item["session_id"]
    if uid not in user_sessions_map:
        user_sessions_map[uid] = []
    user_sessions_map[uid].append(sid)

print(user_sessions_map)
""",
        "solution_explanation": "Перевірка if uid not in map дозволяє ініціалізувати список для нового ключа та додавати значення через .append().",
        "hints": [
            {"level": 1, "content": "Перевіряйте, чи існує ключ: if uid not in user_sessions_map: user_sessions_map[uid] = []."},
            {"level": 2, "content": "for item in raw_sessions: uid = item['user_id']; user_sessions_map.setdefault(uid, []).append(item['session_id'])"}
        ]
    },

    # --- LESSON 8: Множини (set) ---
    {
        "id": "py-task-unique-visitors",
        "title": "Аналіз аудиторії та перетин користувацьких сесій",
        "target_lesson_id": "lesson-python-core-8",
        "brief": """Аналітика фіксує відвідувачів платформи за два послідовні дні у вигляді списків ID.
Початкові дані:
- day1_visitors = [101, 102, 103, 104, 105, 101, 103]
- day2_visitors = [103, 105, 106, 107, 108, 105]

Ваше завдання:
1. Перетворіть списки на множини унікальних відвідувачів: day1_set та day2_set.
2. Знайдіть клієнтів, які відвідали платформу в обидва дні (операція перетину множин), та збережіть у both_days_visitors.
3. Знайдіть усіх унікальних клієнтів за обидва дні сумарно (операція об'єднання), зберігши у all_unique_visitors.
4. Знайдіть користувачів, які були присутні тільки в перший день, але не з'явилися на другий день (різниця множин), у churned_users.
5. Знайдіть кількість людей, що повернулися (довжина both_days_visitors), та збережіть у returning_count.
6. Виведіть both_days_visitors, all_unique_visitors, churned_users та returning_count у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "both_days_visitors містить {103, 105}",
            "all_unique_visitors містить {101, 102, 103, 104, 105, 106, 107, 108}",
            "churned_users містить {101, 102, 104}",
            "returning_count дорівнює 2",
            "Виведено результати у консоль"
        ],
        "starter_code": """day1_visitors = [101, 102, 103, 104, 105, 101, 103]
day2_visitors = [103, 105, 106, 107, 108, 105]

# 1. Перетворіть списки на множини day1_set та day2_set
# 2. Знайдіть both_days_visitors (перетин)
# 3. Знайдіть all_unique_visitors (об'єднання)
# 4. Знайдіть churned_users (різниця)
# 5. Розрахуйте returning_count
# 6. Виведіть результати
""",
        "test_code": """assert 'both_days_visitors' in locals(), "Створіть both_days_visitors"
assert both_days_visitors == {103, 105}, f"Очікувалося {{103, 105}}, отримано {both_days_visitors}"
assert 'all_unique_visitors' in locals(), "Створіть all_unique_visitors"
assert all_unique_visitors == {101, 102, 103, 104, 105, 106, 107, 108}, f"Отримано: {all_unique_visitors}"
assert 'churned_users' in locals(), "Створіть churned_users"
assert churned_users == {101, 102, 104}, f"Очікувалося {{101, 102, 104}}, отримано {churned_users}"
assert 'returning_count' in locals(), "Створіть returning_count"
assert returning_count == 2, f"Очікувалося 2, отримано {returning_count}"
""",
        "solution_code": """day1_visitors = [101, 102, 103, 104, 105, 101, 103]
day2_visitors = [103, 105, 106, 107, 108, 105]

day1_set = set(day1_visitors)
day2_set = set(day2_visitors)

both_days_visitors = day1_set & day2_set
all_unique_visitors = day1_set | day2_set
churned_users = day1_set - day2_set
returning_count = len(both_days_visitors)

print(both_days_visitors, all_unique_visitors, churned_users, returning_count)
""",
        "solution_explanation": "Операції над множинами: & (перетин), | (об'єднання), - (різниця) виконуються миттєво за O(min(len(s1), len(s2))).",
        "hints": [
            {"level": 1, "content": "Використовуйте оператори множин: & для перетину, | для об'єднання, - для різниці."},
            {"level": 2, "content": "both_days_visitors = day1_set & day2_set; all_unique_visitors = day1_set | day2_set; churned_users = day1_set - day2_set"}
        ]
    },
    {
        "id": "py-task-permission-diff",
        "title": "Перевірка достатності системних дозволів",
        "target_lesson_id": "lesson-python-core-8",
        "brief": """Модуль безпеки перевіряє, чи володіє користувач усіма необхідними дозволами для виконання операції.
Початкові дані:
- assigned_permissions = {"read:posts", "write:posts", "read:users"}
- required_permissions = {"read:posts", "delete:posts", "export:data"}

Ваше завдання:
1. За допомогою операцій над множинами визначте, яких саме обов'язкових дозволів бракує користувачеві, та збережіть їх у множину missing_permissions.
2. Визначте, які дозволи з призначених є зайвими для цієї конкретної операції, та збережіть їх у extra_permissions.
3. Визначте булеве значення has_all_required, яке є True лише тоді, коли missing_permissions порожня (довжина дорівнює нулю).
4. Виведіть missing_permissions, extra_permissions та has_all_required у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "missing_permissions містить {'delete:posts', 'export:data'}",
            "extra_permissions містить {'write:posts', 'read:users'}",
            "has_all_required дорівнює False",
            "Виведено результати у консоль"
        ],
        "starter_code": """assigned_permissions = {"read:posts", "write:posts", "read:users"}
required_permissions = {"read:posts", "delete:posts", "export:data"}

# 1. Розрахуйте missing_permissions (різниця required мінус assigned)
# 2. Розрахуйте extra_permissions (різниця assigned мінус required)
# 3. Визначте has_all_required
# 4. Виведіть результати
""",
        "test_code": """assert 'missing_permissions' in locals(), "Створіть missing_permissions"
assert missing_permissions == {"delete:posts", "export:data"}, f"Отримано: {missing_permissions}"
assert 'extra_permissions' in locals(), "Створіть extra_permissions"
assert extra_permissions == {"write:posts", "read:users"}, f"Отримано: {extra_permissions}"
assert 'has_all_required' in locals(), "Створіть has_all_required"
assert has_all_required is False, "has_all_required має бути False"
""",
        "solution_code": """assigned_permissions = {"read:posts", "write:posts", "read:users"}
required_permissions = {"read:posts", "delete:posts", "export:data"}

missing_permissions = required_permissions - assigned_permissions
extra_permissions = assigned_permissions - required_permissions
has_all_required = len(missing_permissions) == 0

print(missing_permissions, extra_permissions, has_all_required)
""",
        "solution_explanation": "Різниця required - assigned показує незадоволені вимоги, а assigned - required — надлишкові права.",
        "hints": [
            {"level": 1, "content": "Різниця множин обчислюється через оператор мінус (-)."},
            {"level": 2, "content": "missing_permissions = required_permissions - assigned_permissions; has_all_required = len(missing_permissions) == 0"}
        ]
    },
    {
        "id": "py-task-email-dedup",
        "title": "Регістронезалежна дедуплікація підписників розсилки",
        "target_lesson_id": "lesson-python-core-8",
        "brief": """База підписників містить дублікати адрес у різному регістрі.
Початкові дані:
- raw_emails = ["test@ua.fm", "user@gmail.com", "TEST@UA.FM", "admin@corp.ua", "user@gmail.com"]

Ваше завдання:
1. Створіть множину unique_emails, що містить нормалізовані до нижнього регістру унікальні email-адреси.
2. Підрахуйте кількість видалених повторних адрес у duplicates_count як різницю між початковою кількістю адрес та кількістю елементів у множині.
3. Виведіть unique_emails та duplicates_count у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 15,
        "acceptance_criteria": [
            "unique_emails містить {'test@ua.fm', 'user@gmail.com', 'admin@corp.ua'}",
            "duplicates_count дорівнює 2",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_emails = ["test@ua.fm", "user@gmail.com", "TEST@UA.FM", "admin@corp.ua", "user@gmail.com"]

# 1. Створіть unique_emails через Set Comprehension або генератор з методом .lower()
# 2. Розрахуйте duplicates_count
# 3. Виведіть результати
""",
        "test_code": """assert 'unique_emails' in locals(), "Створіть unique_emails"
assert unique_emails == {'test@ua.fm', 'user@gmail.com', 'admin@corp.ua'}, f"Отримано: {unique_emails}"
assert 'duplicates_count' in locals(), "Створіть duplicates_count"
assert duplicates_count == 2, f"Очікувалося 2, отримано {duplicates_count}"
""",
        "solution_code": """raw_emails = ["test@ua.fm", "user@gmail.com", "TEST@UA.FM", "admin@corp.ua", "user@gmail.com"]

unique_emails = {email.lower() for email in raw_emails}
duplicates_count = len(raw_emails) - len(unique_emails)

print(unique_emails, duplicates_count)
""",
        "solution_explanation": "Включення множини {e.lower() for e in raw_emails} автоматично видаляє дублікати на етапі створення.",
        "hints": [
            {"level": 1, "content": "Використовуйте синтаксис множинного включення: {x.lower() for x in ...}."},
            {"level": 2, "content": "unique_emails = {email.lower() for email in raw_emails}; duplicates_count = len(raw_emails) - len(unique_emails)"}
        ]
    },

    # --- LESSON 9: Функції (def) ---
    {
        "id": "py-task-order-service",
        "title": "Проектування функції розрахунку вартості замовлення",
        "target_lesson_id": "lesson-python-core-9",
        "brief": """Створіть чисту бекенд-функцію для підрахунку вартості клієнтського замовлення.

Вимоги до функції calculate_order_total:
1. Приймає параметри:
   - items_subtotal (float): вартість товарів.
   - discount_percent (float, за замовчуванням 0.0): відсоток знижки на товари.
   - shipping_cost (float, за замовчуванням 50.0): вартість доставки.
   - tax_rate (float, за замовчуванням 0.20): ставка податку (20%).
2. Розрахунок виконується за правилами:
   - Спочатку обчислюється вартість товарів після вирахування знижки.
   - Податок нараховується на суму товарів після знижки.
   - До результату додається вартість доставки (доставка не оподатковується).
3. Функція повертає підсумкову вартість до сплати у вигляді числа float, округленого до 2 знаків після коми за допомогою round(..., 2).
4. Продемонструйте виклик функції з різними параметрами.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "calculate_order_total(100.0) повертає 170.0 (100 + 20 податку + 50 доставки)",
            "calculate_order_total(200.0, discount_percent=10.0, shipping_cost=0.0) повертає 216.0 (180 + 36)",
            "Параметри за замовчуванням мають правильні значення (0.0, 50.0, 0.20)"
        ],
        "starter_code": """# Оголосіть функцію calculate_order_total з відповідними параметрами за замовчуванням
def calculate_order_total(items_subtotal, discount_percent=0.0, shipping_cost=50.0, tax_rate=0.20):
    pass
""",
        "test_code": """assert 'calculate_order_total' in locals(), "Оголосіть calculate_order_total"
res1 = calculate_order_total(100.0)
assert res1 == 170.0, f"Очікувалося 170.0, отримано {res1}"
res2 = calculate_order_total(200.0, discount_percent=10.0, shipping_cost=0.0)
assert res2 == 216.0, f"Очікувалося 216.0, отримано {res2}"
""",
        "solution_code": """def calculate_order_total(items_subtotal, discount_percent=0.0, shipping_cost=50.0, tax_rate=0.20):
    discounted_items = items_subtotal * (1 - discount_percent / 100)
    tax_amount = discounted_items * tax_rate
    final_total = discounted_items + tax_amount + shipping_cost
    return round(final_total, 2)
""",
        "solution_explanation": "Чиста функція без побічних ефектів з іменованими параметрами за замовчуванням дозволяє гнучко розраховувати замовлення.",
        "hints": [
            {"level": 1, "content": "Знижка зменшує subtotal, податок рахується від суми зі знижкою, доставка додається в кінці."},
            {"level": 2, "content": "discounted_items = items_subtotal * (1 - discount_percent / 100); return round(discounted_items * (1 + tax_rate) + shipping_cost, 2)"}
        ]
    },
    {
        "id": "py-task-tax-calc-func",
        "title": "Функція розрахунку податку з безпечним значенням за замовчуванням",
        "target_lesson_id": "lesson-python-core-9",
        "brief": """Створіть функцію calculate_tax, що використовує безпечний патерн захисту від мутабельних аргументів.

Вимоги до функції:
1. Приймає параметри:
   - income (float): дохід до оподаткування.
   - brackets (список кортежів (поріг, ставка), за замовчуванням None).
2. Якщо brackets передано як None, функція всередині має встановити базову шкалу: [(10000.0, 0.10), (float('inf'), 0.20)].
3. Алгоритм розрахунку податку:
   - Дохід до 10000 оподатковується за ставкою 10%.
   - Залишок доходу понад 10000 оподатковується за ставкою 20%.
4. Повертає загальну суму податку, округлену до 2 знаків після коми.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "calculate_tax(8000.0) повертає 800.0",
            "calculate_tax(15000.0) повертає 2000.0 (1000 + 1000)",
            "Аргумент brackets має значення за замовчуванням None"
        ],
        "starter_code": """# Реалізуйте calculate_tax з шаблоном if brackets is None
def calculate_tax(income, brackets=None):
    pass
""",
        "test_code": """assert 'calculate_tax' in locals(), "Оголосіть calculate_tax"
assert calculate_tax(8000.0) == 800.0, f"Отримано {calculate_tax(8000.0)}"
assert calculate_tax(15000.0) == 2000.0, f"Очікувалося 2000.0, отримано {calculate_tax(15000.0)}"
""",
        "solution_code": """def calculate_tax(income, brackets=None):
    if brackets is None:
        brackets = [(10000.0, 0.10), (float('inf'), 0.20)]
    
    if income <= 10000.0:
        return round(income * 0.10, 2)
    else:
        first_bracket_tax = 10000.0 * 0.10
        second_bracket_tax = (income - 10000.0) * 0.20
        return round(first_bracket_tax + second_bracket_tax, 2)
""",
        "solution_explanation": "Використання None замість змінного об'єкта [] як дефолтного аргументу запобігає класичній помилці збереження стану між викликами.",
        "hints": [
            {"level": 1, "content": "Завжди перевіряйте: if brackets is None: brackets = [...] всередині тіла функції."},
            {"level": 2, "content": "Якщо income <= 10000: return income * 0.10; інакше: return 1000.0 + (income - 10000.0) * 0.20"}
        ]
    },
    {
        "id": "py-task-currency-converter",
        "title": "Функція конвертації валют з урахуванням комісії банку",
        "target_lesson_id": "lesson-python-core-9",
        "brief": """Створіть функцію convert_currency для фінансового сервісу.

Вимоги до функції:
1. Приймає параметри:
   - amount (float): сума у вихідній валюті.
   - exchange_rate (float): курс обміну.
   - bank_fee_percent (float, за замовчуванням 1.5): відсоток банківської комісії.
2. Сума спочатку конвертується за курсом обміну, а потім від неї віднімається банківська комісія.
3. Повертає отриману суму у вигляді float, округлену до 2 знаків після коми.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "convert_currency(100.0, 40.0) повертає 3940.0 (4000 мінус 1.5% комісії)",
            "convert_currency(50.0, 42.0, bank_fee_percent=0.0) повертає 2100.0"
        ],
        "starter_code": """def convert_currency(amount, exchange_rate, bank_fee_percent=1.5):
    pass
""",
        "test_code": """assert 'convert_currency' in locals(), "Створіть convert_currency"
assert convert_currency(100.0, 40.0) == 3940.0, f"Отримано: {convert_currency(100.0, 40.0)}"
assert convert_currency(50.0, 42.0, bank_fee_percent=0.0) == 2100.0
""",
        "solution_code": """def convert_currency(amount, exchange_rate, bank_fee_percent=1.5):
    gross_converted = amount * exchange_rate
    fee = gross_converted * (bank_fee_percent / 100)
    net_amount = gross_converted - fee
    return round(net_amount, 2)
""",
        "solution_explanation": "Функція ізолює математику валютної транзакції з явним значенням комісії за замовчуванням.",
        "hints": [
            {"level": 1, "content": "Помножте amount на exchange_rate, після чого вирахуйте відсоток bank_fee_percent."},
            {"level": 2, "content": "gross = amount * exchange_rate; return round(gross * (1 - bank_fee_percent / 100), 2)"}
        ]
    },
    {
        "id": "py-task-audit-logger-func",
        "title": "Функція генерації структурованого запису аудиту",
        "target_lesson_id": "lesson-python-core-9",
        "brief": """Створіть функцію create_audit_record для фіксації дій користувачів.

Вимоги до функції:
1. Приймає параметри:
   - action (str): назва події (наприклад, "USER_LOGIN").
   - entity_id (int): ідентифікатор цільового ресурсу.
   - actor (str, за замовчуванням "system").
   - metadata (dict, за замовчуванням None).
2. Якщо metadata дорівнює None, замінити на порожній словник {}.
3. Функція повертає словник структури:
   {
       "action": action,
       "entity_id": entity_id,
       "actor": actor,
       "metadata": metadata,
       "status": "RECORDED"
   }""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "create_audit_record('ORDER_CANCEL', 501, actor='admin') повертає валідний словник",
            "metadata за замовчуванням є порожнім словником {}",
            "Ключ status завжди дорівнює 'RECORDED'"
        ],
        "starter_code": """def create_audit_record(action, entity_id, actor="system", metadata=None):
    pass
""",
        "test_code": """assert 'create_audit_record' in locals(), "Створіть create_audit_record"
rec = create_audit_record("ORDER_CANCEL", 501, actor="admin")
assert rec == {
    "action": "ORDER_CANCEL",
    "entity_id": 501,
    "actor": "admin",
    "metadata": {},
    "status": "RECORDED"
}
""",
        "solution_code": """def create_audit_record(action, entity_id, actor="system", metadata=None):
    if metadata is None:
        metadata = {}
    return {
        "action": action,
        "entity_id": entity_id,
        "actor": actor,
        "metadata": metadata,
        "status": "RECORDED"
    }
""",
        "solution_explanation": "Шаблон безпечного ініціалізування словника metadata гарантує відсутність спільних мутацій між викликами логування.",
        "hints": [
            {"level": 1, "content": "Використовуйте конструкцію: if metadata is None: metadata = {}."},
            {"level": 2, "content": "Поверніть словник з усіма ключами action, entity_id, actor, metadata, status."}
        ]
    },

    # --- LESSON 10: Обробка винятків (try / except / finally) ---
    {
        "id": "py-task-safe-converter",
        "title": "Безпечний конвертер типів для API-пейлоадів",
        "target_lesson_id": "lesson-python-core-10",
        "brief": """Створіть надійну бекенд-функцію safe_cast_to_int для безпечного приведення параметрів рядка запиту до цілого числа.

Вимоги:
1. Приймає параметри:
   - val: вхідне значення будь-якого типу (рядок, число, None тощо).
   - default_value (int, за замовчуванням 0).
2. За допомогою блоку try / except спробуйте перетворити val на ціле число через int(val).
3. Якщо виникає виняток ValueError або TypeError, перехопіть його та поверніть default_value.
4. Категорично заборонено використовувати «голий» except без зазначення типів помилок!
5. Повертайте ціле число int.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "safe_cast_to_int('42') повертає 42",
            "safe_cast_to_int('abc', default_value=-1) повертає -1 (ValueError)",
            "safe_cast_to_int(None, default_value=10) повертає 10 (TypeError)",
            "safe_cast_to_int(15.8) повертає 15"
        ],
        "starter_code": """def safe_cast_to_int(val, default_value=0):
    # Використайте try / except (ValueError, TypeError):
    pass
""",
        "test_code": """assert 'safe_cast_to_int' in locals(), "Створіть safe_cast_to_int"
assert safe_cast_to_int("42") == 42
assert safe_cast_to_int("abc", default_value=-1) == -1
assert safe_cast_to_int(None, default_value=10) == 10
assert safe_cast_to_int(15.8) == 15
""",
        "solution_code": """def safe_cast_to_int(val, default_value=0):
    try:
        return int(val)
    except (ValueError, TypeError):
        return default_value
""",
        "solution_explanation": "Перехоплення конкретного кортежу винятків (ValueError, TypeError) робить API стійким до битих даних у запитах.",
        "hints": [
            {"level": 1, "content": "У блоці except можна перелічити декілька класів винятків у дужках: except (ValueError, TypeError):"},
            {"level": 2, "content": "try: return int(val) except (ValueError, TypeError): return default_value"}
        ]
    },
    {
        "id": "py-task-payload-parser",
        "title": "Безпечний парсер вхідного словника параметрів запиту",
        "target_lesson_id": "lesson-python-core-10",
        "brief": """Створіть функцію parse_user_age_payload для валідації вхідних JSON-даних.

Вимоги:
1. Приймає словник payload.
2. Пробує отримати значення за ключем "age" та перетворити його на int.
3. Якщо ключа "age" немає, перехопити KeyError та повернути кортеж (False, "missing_age").
4. Якщо значення не можна конвертувати в число, перехопити ValueError або TypeError та повернути (False, "invalid_format").
5. Якщо вік менший за 0 або більший за 120, викликати raise ValueError та повернути (False, "out_of_range").
6. Якщо валідація успішна, повернути (True, вік_як_int).""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "parse_user_age_payload({'age': '25'}) повертає (True, 25)",
            "parse_user_age_payload({}) повертає (False, 'missing_age')",
            "parse_user_age_payload({'age': 'not_number'}) повертає (False, 'invalid_format')",
            "parse_user_age_payload({'age': 150}) повертає (False, 'out_of_range')"
        ],
        "starter_code": """def parse_user_age_payload(payload):
    pass
""",
        "test_code": """assert 'parse_user_age_payload' in locals(), "Створіть parse_user_age_payload"
assert parse_user_age_payload({"age": "25"}) == (True, 25)
assert parse_user_age_payload({}) == (False, "missing_age")
assert parse_user_age_payload({"age": "abc"}) == (False, "invalid_format")
assert parse_user_age_payload({"age": 150}) == (False, "out_of_range")
""",
        "solution_code": """def parse_user_age_payload(payload):
    try:
        raw_age = payload["age"]
    except KeyError:
        return (False, "missing_age")
    
    try:
        age = int(raw_age)
    except (ValueError, TypeError):
        return (False, "invalid_format")
    
    if not (0 <= age <= 120):
        return (False, "out_of_range")
        
    return (True, age)
""",
        "solution_explanation": "Розділення блоків try/except дозволяє генерувати точні коди помилок для API-відповідей замість загального збою.",
        "hints": [
            {"level": 1, "content": "Окремо перехоплюйте KeyError при читанні з payload, і окремо ValueError/TypeError при приведенні int()."},
            {"level": 2, "content": "try: raw = payload['age'] except KeyError: return (False, 'missing_age') ... try: age = int(raw) except (ValueError, TypeError): return (False, 'invalid_format')"}
        ]
    },
    {
        "id": "py-task-average-order-calc",
        "title": "Безпечний розрахунок середньої суми замовлення",
        "target_lesson_id": "lesson-python-core-10",
        "brief": """Створіть функцію calculate_average_order для аналітичного звіту.

Вимоги:
1. Приймає параметри:
   - total_revenue: загальний виторг.
   - order_count: кількість замовлень.
2. Розраховує середній чек як total_revenue / order_count.
3. Захищає від ділення на нуль (ZeroDivisionError) та повертає 0.0, якщо замовлень немає.
4. Захищає від некоректних типів даних (TypeError) та повертає 0.0.
5. При успішному розрахунку повертає результат, округлений до 2 знаків після коми.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "calculate_average_order(1500.0, 5) повертає 300.0",
            "calculate_average_order(0.0, 0) повертає 0.0",
            "calculate_average_order('invalid', 5) повертає 0.0"
        ],
        "starter_code": """def calculate_average_order(total_revenue, order_count):
    pass
""",
        "test_code": """assert 'calculate_average_order' in locals(), "Створіть calculate_average_order"
assert calculate_average_order(1500.0, 5) == 300.0
assert calculate_average_order(0.0, 0) == 0.0
assert calculate_average_order("100", 2) == 0.0
""",
        "solution_code": """def calculate_average_order(total_revenue, order_count):
    try:
        return round(total_revenue / order_count, 2)
    except (ZeroDivisionError, TypeError):
        return 0.0
""",
        "solution_explanation": "Блок try/except із ZeroDivisionError та TypeError гарантує безперебійну роботу фінансових агрегаторів.",
        "hints": [
            {"level": 1, "content": "Оберніть ділення у try: return round(total_revenue / order_count, 2) except ..."},
            {"level": 2, "content": "except (ZeroDivisionError, TypeError): return 0.0"}
        ]
    }
]

print(f"Loaded {len(TASKS_L6_L10)} tasks for L6..L10.")
