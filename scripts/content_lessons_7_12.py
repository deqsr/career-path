"""
Lessons 7 to 12 for Python Core:
7. Dictionaries (dict): hash table concept, .get(), .items(), dict comprehensions. NO def, NO class.
8. Sets (set): unique items, O(1) membership, set operations (|, &, -, ^), deduplication. NO def, NO class.
9. Functions (def): design, positional & keyword args, default mutable trap (None), LEGB scope. NO class.
10. Exceptions (try/except/finally): built-in exceptions, specific catching, else/finally, raise. NO class.
11. Advanced functions: *args, **kwargs, unpacking, higher-order functions, closures. NO class.
12. Decorators & Generators: @decorator, functools.wraps, decorators with arguments, generators with yield. NO class.

Zero emojis. All microtasks follow: Context -> Дано: -> Завдання:
"""

LESSONS_7_12 = [
    {
        "id": "lesson-python-core-7",
        "node_id": "python-core",
        "title": "Словники (dict): хеш-таблиці та структури ключ-значення",
        "outcome": "Опануєте роботу зі словниками dict, розуміння хеш-таблиць і швидкість доступу O(1), безпечне читання через .get(), додавання, модифікацію, видалення елементів, методи .keys(), .values(), .items() та Dict Comprehensions.",
        "sequence": 7,
        "steps": [
            {
                "title": "Концепція словника, ключі та хешування (O(1) доступ)",
                "content": """Словник (dict) у Python — це змінювана колекція пар ключ: значення. На відміну від списків, де доступ здійснюється за числовим індексом, у словнику доступ відбувається за ключем.

### Внутрішня будова та швидкість
Всередині словник реалізований як хеш-таблиця. Завдяки цьому пошук, додавання та видалення елементів за ключем відбуваються миттєво — за постійний час O(1), незалежно від того, чи зберігається у словнику 10 записів, чи 10 мільйонів.

### Вимоги до ключів
Ключем словника може бути лише незмінний (immutable) об'єкт: рядок (str), число (int, float), булеве значення (bool) або кортеж (tuple). Список (list) чи інший словник не можуть бути ключами.""",
                "code_example": """# Оголошення словника параметрів запиту
user_session = {
    "user_id": 849,
    "ip_address": "192.168.1.10",
    "is_authenticated": True
}

# Доступ до значень за ключем у квадратних дужках []
print("Ідентифікатор користувача:", user_session["user_id"])
print("Статус автентифікації:", user_session["is_authenticated"])

# Зміна значення існуючого ключа
user_session["ip_address"] = "10.0.0.1"
print("Оновлений IP:", user_session["ip_address"])""",
                "micro_task": {
                    "prompt": """Під час входу користувача сервер формує інформаційний словник сесії для подальшої перевірки прав доступу.

Дано вхідні параметри сесії:
- Ключ 'user_id' зі значенням 902
- Ключ 'username' зі значенням 'alex_lead'
- Ключ 'role' зі значенням 'admin'

Завдання:
1. Створіть словник session_data з цими трьома парами ключ-значення.
2. Витягніть значення ролі за ключем session_data['role'] та збережіть у змінну user_role.
3. Виведіть user_role та повний словник session_data у консоль.""",
                    "starter_code": """# 1. Створіть session_data з полями user_id, username, role
# 2. Збережіть роль у user_role
# 3. Виведіть user_role та session_data
""",
                    "test_code": """assert 'session_data' in locals(), "Створіть session_data"
assert session_data['user_id'] == 902
assert session_data['username'] == 'alex_lead'
assert session_data['role'] == 'admin'
assert 'user_role' in locals(), "Створіть user_role"
assert user_role == 'admin'
""",
                    "solution_code": """session_data = {
    "user_id": 902,
    "username": "alex_lead",
    "role": "admin"
}

user_role = session_data["role"]
print(user_role, session_data)
""",
                    "solution_explanation": "Створено словник із трьома ключами та прочитано поле 'role' за постійний час O(1).",
                    "acceptance_criteria": [
                        "Створено словник session_data з полями 'user_id', 'username', 'role'",
                        "Створено user_role == 'admin'",
                        "Виведено значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть session_data = {'user_id': 902, 'username': 'alex_lead', 'role': 'admin'}, потім user_role = session_data['role']."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nsession_data = {'user_id': 902, 'username': 'alex_lead', 'role': 'admin'}\nuser_role = session_data['role']\nprint(user_role, session_data)"
                        }
                    ]
                }
            },
            {
                "title": "Безпечне читання за допомогою методу .get()",
                "content": """Якщо звернутися до словника за ключем, якого не існує (наприклад, user['middle_name']), Python зупинить роботу програми критичною помилкою KeyError.

### Метод .get(key, default=None)
У бекенді більшість полів клієнтських запитів є опціональними. Метод .get() дозволяє безпечно отримати значення:
- Якщо ключ існує — повертається його значення.
- Якщо ключа немає — метод повертає None або задане значення за замовчуванням (не викликаючи винятку).""",
                "code_example": """user_profile = {
    "id": 142,
    "username": "daniil_dev"
}

# Пряме звернення до відсутнього ключа викликало б KeyError:
# email = user_profile["email"] -> KeyError: 'email'

# Безпечне читання через .get()
user_email = user_profile.get("email")
print("Email користувача:", user_email)  # None

# Вказання значення за замовчуванням
user_role = user_profile.get("role", "standard_user")
print("Роль користувача:", user_role)    # "standard_user" """,
                "micro_task": {
                    "prompt": """Сервер приймає налаштування сповіщень користувача. Поле 'email_notifications' може бути відсутнім у запиті, тому його необхідно прочитати безпечно за допомогою методу .get() зі значенням за замовчуванням True.

Дано словник вхідних налаштувань:
- user_settings = {'theme': 'dark', 'language': 'uk'}

Завдання:
1. За допомогою методу .get('email_notifications', True) прочитайте значення та збережіть у змінну notifications_enabled.
2. За допомогою методу .get('theme', 'light') прочитайте обрану тему та збережіть у змінну active_theme.
3. Виведіть notifications_enabled та active_theme у консоль.""",
                    "starter_code": """user_settings = {"theme": "dark", "language": "uk"}

# 1. Прочитайте notifications_enabled через .get() зі значенням True за замовчуванням
# 2. Прочитайте active_theme через .get() зі значенням 'light' за замовчуванням
# 3. Виведіть результати
""",
                    "test_code": """assert 'notifications_enabled' in locals(), "Створіть notifications_enabled"
assert notifications_enabled is True, f"Очікувалося True, отримано {notifications_enabled}"
assert 'active_theme' in locals(), "Створіть active_theme"
assert active_theme == 'dark', f"Очікувалося 'dark', отримано {active_theme}"
""",
                    "solution_code": """user_settings = {"theme": "dark", "language": "uk"}

notifications_enabled = user_settings.get("email_notifications", True)
active_theme = user_settings.get("theme", "light")
print(notifications_enabled, active_theme)
""",
                    "solution_explanation": "Оскільки 'email_notifications' відсутній у словнику, .get повертає дефолтний True. Для 'theme' повертається реальне значення 'dark'.",
                    "acceptance_criteria": [
                        "Створено notifications_enabled == True через .get()",
                        "Створено active_theme == 'dark' через .get()",
                        "Виведено результати у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте user_settings.get('email_notifications', True) та user_settings.get('theme', 'light')."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nnotifications_enabled = user_settings.get('email_notifications', True)\nactive_theme = user_settings.get('theme', 'light')\nprint(notifications_enabled, active_theme)"
                        }
                    ]
                }
            },
            {
                "title": "Модифікація, ітерування (.keys, .values, .items) та Dict Comprehensions",
                "content": """Словники підтримують додавання нових пар, пакетне оновлення та зручні методи обходу.

### Модифікація словника
- Додавання або оновлення одного ключа: `dict[key] = value`
- Пакетне оновлення: `dict.update(other_dict)`
- Видалення ключа: `val = dict.pop(key)`

### Ітерування
- `.keys()` — повертає перегляд усіх ключів.
- `.values()` — повертає перегляд усіх значень.
- `.items()` — повертає пари (ключ, значення) у вигляді кортежів для ітерування у циклі.

### Dict Comprehensions
Синтаксис: `{key_expr: val_expr for item in collection if condition}`.""",
                "code_example": """product_stock = {"laptop": 5, "phone": 12, "monitor": 0}

# Обхід пар ключ-значення через .items()
for product, count in product_stock.items():
    print(f"Товар: {product}, залишок на складі: {count}")

# Dict comprehension: залишаємо лише товари в наявності (count > 0)
available = {prod: cnt for prod, cnt in product_stock.items() if cnt > 0}
print("В наявності:", available)""",
                "micro_task": {
                    "prompt": """Сервер агрегує баланси рахунків користувачів у різних валютах. Необхідно відфільтрувати рахунки за допомогою Dict Comprehension, залишивши лише валюти з ненульовим додатним балансом (баланс > 0).

Дано словник залишків:
- account_balances = {'USD': 1500.0, 'EUR': 0.0, 'UAH': 42000.0, 'GBP': -50.0}

Завдання:
1. За допомогою Dict Comprehension створіть новий словник active_balances, що містить пари curr: bal зі словника account_balances.items(), якщо bal > 0.
2. Виведіть active_balances у консоль.""",
                    "starter_code": """account_balances = {"USD": 1500.0, "EUR": 0.0, "UAH": 42000.0, "GBP": -50.0}

# 1. Створіть active_balances через Dict Comprehension
# 2. Виведіть active_balances
""",
                    "test_code": """assert 'active_balances' in locals(), "Створіть active_balances"
assert active_balances == {'USD': 1500.0, 'UAH': 42000.0}, f"Очікувалося {{'USD': 1500.0, 'UAH': 42000.0}}, отримано {active_balances}"
""",
                    "solution_code": """account_balances = {"USD": 1500.0, "EUR": 0.0, "UAH": 42000.0, "GBP": -50.0}

active_balances = {curr: bal for curr, bal in account_balances.items() if bal > 0}
print(active_balances)
""",
                    "solution_explanation": "Dict Comprehension фільтрує валюти, залишаючи тільки рахунки з балансом більше нуля.",
                    "acceptance_criteria": [
                        "Створено active_balances == {'USD': 1500.0, 'UAH': 42000.0}",
                        "Використано Dict Comprehension з умовою if bal > 0",
                        "Виведено active_balances у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть active_balances = {curr: bal for curr, bal in account_balances.items() if bal > 0}."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nactive_balances = {curr: bal for curr, bal in account_balances.items() if bal > 0}\nprint(active_balances)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-8",
        "node_id": "python-core",
        "title": "Множини (set): унікальні колекції та операції над множинами",
        "outcome": "Опануєте роботу з невпорядкованими колекціями унікальних елементів set, миттєву перевірку входження in за час O(1), дедуплікацію даних та операції теорії множин: об'єднання (|), перетин (&), різницю (-) та симетричну різницю (^).",
        "sequence": 8,
        "steps": [
            {
                "title": "Властивості множин, унікальність та миттєва перевірка входження O(1)",
                "content": """Множина (set) у Python — це невпорядкована колекція унікальних елементів. Якщо спробувати додати в множину дублікат, він буде автоматично проігнорований.

### Швидкість перевірки входження (in)
Як і словники, множини побудовані на основі хеш-таблиць.
- Перевірка `item in my_list` у списку вимагає перебору всіх елементів і працює за час O(N).
- Перевірка `item in my_set` у множині працює за миттєвий час O(1).
Саме тому множини постійно використовуються в бекенді для чорних списків токенів, перевірки прав доступу та унікальних відвідувачів.""",
                "code_example": """# Створення множини
allowed_roles = {"admin", "moderator", "auditor"}

# Миттєва перевірка O(1)
user_role = "admin"
is_allowed = user_role in allowed_roles
print("Доступ за роллю дозволено:", is_allowed)

# Дедуплікація списку за допомогою set()
raw_tags = ["python", "api", "python", "backend", "api"]
unique_tags = list(set(raw_tags))
print("Унікальні теги:", sorted(unique_tags))""",
                "micro_task": {
                    "prompt": """Під час аудиту безпеки система виявила сирий список IP-адрес, що здійснювали запити до сервера. Список містить багато повторів. Необхідно провести дедуплікацію за допомогою функції set() та перевірити наявність підозрілої IP-адреси.

Дано вхідні дані:
- Сирий список IP: raw_ips = ['10.0.0.1', '192.168.1.1', '10.0.0.1', '172.16.0.5', '192.168.1.1']
- Підозріла адреса: suspicious_ip = '10.0.0.1'

Завдання:
1. Перетворіть raw_ips на множину за допомогою функції set() та збережіть у змінну unique_ips.
2. Перевірте входження suspicious_ip in unique_ips та збережіть булевий результат у змінну is_detected.
3. Виведіть кількість унікальних адрес len(unique_ips) та прапорець is_detected у консоль.""",
                    "starter_code": """raw_ips = ["10.0.0.1", "192.168.1.1", "10.0.0.1", "172.16.0.5", "192.168.1.1"]
suspicious_ip = "10.0.0.1"

# 1. Створіть unique_ips як set(raw_ips)
# 2. Перевірте suspicious_ip in unique_ips у змінну is_detected
# 3. Виведіть len(unique_ips) та is_detected
""",
                    "test_code": """assert 'unique_ips' in locals(), "Створіть unique_ips"
assert isinstance(unique_ips, set), "unique_ips має бути set"
assert len(unique_ips) == 3, f"Очікувалося 3 унікальні IP, отримано {len(unique_ips)}"
assert 'is_detected' in locals(), "Створіть is_detected"
assert is_detected is True, "is_detected має бути True"
""",
                    "solution_code": """raw_ips = ["10.0.0.1", "192.168.1.1", "10.0.0.1", "172.16.0.5", "192.168.1.1"]
suspicious_ip = "10.0.0.1"

unique_ips = set(raw_ips)
is_detected = suspicious_ip in unique_ips
print(len(unique_ips), is_detected)
""",
                    "solution_explanation": "Множина автоматично видалила повтори, залишивши 3 унікальні адреси. Оператор in повернув True за час O(1).",
                    "acceptance_criteria": [
                        "Створено unique_ips як set(raw_ips)",
                        "len(unique_ips) == 3",
                        "is_detected is True",
                        "Виведено результати у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть unique_ips = set(raw_ips), is_detected = suspicious_ip in unique_ips."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nunique_ips = set(raw_ips)\nis_detected = suspicious_ip in unique_ips\nprint(len(unique_ips), is_detected)"
                        }
                    ]
                }
            },
            {
                "title": "Операції над множинами: об'єднання, перетин та різниця",
                "content": """Python підтримує математичні операції теорії множин, які виражаються зручними лаконічними операторами:

### Оператори множин
1. Об'єднання (`set1 | set2` або `.union()`): повертає елементи, які є хоча б в одній із множин.
2. Перетин (`set1 & set2` або `.intersection()`): повертає спільні елементи, які присутні в обох множинах одночасно.
3. Різниця (`set1 - set2` або `.difference()`): повертає елементи з set1, яких немає в set2.
4. Симетрична різниця (`set1 ^ set2`): повертає елементи, які є тільки в одній із множин, але не в обох.""",
                "code_example": """service_a_users = {"alex", "maria", "igor"}
service_b_users = {"maria", "igor", "daniil"}

# Спільні користувачі обох сервісів (перетин &)
shared_users = service_a_users & service_b_users
print("Спільні користувачі:", shared_users)

# Користувачі, які є в сервісі А, але ще не зареєстровані в Б (різниця -)
only_in_a = service_a_users - service_b_users
print("Тільки в сервісі А:", only_in_a)

# Усі унікальні користувачі обох систем (об'єднання |)
all_users = service_a_users | service_b_users
print("Загальна аудиторія:", all_users)""",
                "micro_task": {
                    "prompt": """Система розмежування доступу порівнює необхідні права доступу для ендпоінта з фактичними правами користувача. Необхідно знайти відсутні права за допомогою операції різниці множин (-).

Дано множини прав:
- Необхідні права: required_permissions = {'read', 'write', 'delete', 'export'}
- Фактичні права користувача: user_permissions = {'read', 'write'}

Завдання:
1. За допомогою операції різниці множин (required_permissions - user_permissions) обчисліть відсутні права та збережіть у змінну missing_permissions.
2. За допомогою оператора bool() перевірте, чи є користувач повноправним: has_all_permissions = (len(missing_permissions) == 0).
3. Виведіть missing_permissions та has_all_permissions у консоль.""",
                    "starter_code": """required_permissions = {"read", "write", "delete", "export"}
user_permissions = {"read", "write"}

# 1. Обчисліть missing_permissions через -
# 2. Обчисліть has_all_permissions
# 3. Виведіть missing_permissions та has_all_permissions
""",
                    "test_code": """assert 'missing_permissions' in locals(), "Створіть missing_permissions"
assert missing_permissions == {'delete', 'export'}, f"Очікувалося {{'delete', 'export'}}, отримано {missing_permissions}"
assert 'has_all_permissions' in locals(), "Створіть has_all_permissions"
assert has_all_permissions is False
""",
                    "solution_code": """required_permissions = {"read", "write", "delete", "export"}
user_permissions = {"read", "write"}

missing_permissions = required_permissions - user_permissions
has_all_permissions = (len(missing_permissions) == 0)
print(missing_permissions, has_all_permissions)
""",
                    "solution_explanation": "Різниця множин містить елементи {'delete', 'export'}, яких не вистачає користувачеві.",
                    "acceptance_criteria": [
                        "Створено missing_permissions == {'delete', 'export'}",
                        "has_all_permissions is False",
                        "Виведено результати у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть missing_permissions = required_permissions - user_permissions, потім has_all_permissions = (len(missing_permissions) == 0)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nmissing_permissions = required_permissions - user_permissions\nhas_all_permissions = (len(missing_permissions) == 0)\nprint(missing_permissions, has_all_permissions)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-9",
        "node_id": "python-core",
        "title": "Функції (def): проектування, параметри та області видимості",
        "outcome": "Опануєте декомпозицію логіки за допомогою функцій def, передачу позиційних та іменованих параметрів, повернення значень через return, захист від пастки мутабельних аргументів за замовчуванням (шаблон з None) та області видимості LEGB.",
        "sequence": 9,
        "steps": [
            {
                "title": "Оголошення функцій def, аргументи та інструкція return",
                "content": """Функція — це іменований ізольований блок коду, який приймає вхідні параметри, виконує обчислення та повертає результат за допомогою інструкції return. Функції запобігають дублюванню коду (принцип DRY — Don't Repeat Yourself) та структурують систему.

### Синтаксис
Функція оголошується ключовим словом def, після якого вказується ім'я у стилі snake_case та круглі дужки з параметрами:
`def function_name(param1, param2):`

### Інструкція return
Інструкція return повертає обчислене значення з функції назад у місце виклику та негайно завершує виконання функції. Якщо return не вказано явно, функція автоматично повертає None.""",
                "code_example": """# Функція розрахунку вартості зі знижкою
def calculate_discounted_price(price, discount_percent):
    discount_amount = price * (discount_percent / 100)
    final_price = price - discount_amount
    return final_price

# Виклик функції з різними параметрами
order_1 = calculate_discounted_price(1000, 10)
order_2 = calculate_discounted_price(500, 20)

print("Замовлення 1 зі знижкою:", order_1)
print("Замовлення 2 зі знижкою:", order_2)""",
                "micro_task": {
                    "prompt": """Для білінгового сервісу необхідно написати функцію розрахунку податку на додану вартість (ПДВ).

Завдання:
1. Оголосіть функцію calculate_tax(amount, tax_rate), яка приймає суму amount та податкову ставку tax_rate (наприклад, 0.20 для 20%).
2. Усередині функції поверніть результат множення amount * tax_rate.
3. Викличте функцію: result = calculate_tax(1500, 0.20).
4. Виведіть значення result у консоль.""",
                    "starter_code": """# 1. Оголосіть calculate_tax(amount, tax_rate)
# 2. Поверніть amount * tax_rate
# 3. Викличте result = calculate_tax(1500, 0.20)
# 4. Виведіть result
""",
                    "test_code": """assert 'calculate_tax' in locals(), "Оголосіть calculate_tax"
assert callable(calculate_tax), "calculate_tax має бути функцією"
assert calculate_tax(1000, 0.20) == 200.0
assert 'result' in locals(), "Створіть змінну result"
assert result == 300.0, f"Очікувалося 300.0, отримано {result}"
""",
                    "solution_code": """def calculate_tax(amount, tax_rate):
    return amount * tax_rate

result = calculate_tax(1500, 0.20)
print(result)
""",
                    "solution_explanation": "Функція calculate_tax множить суму 1500 на ставку 0.20 та повертає 300.0 через return.",
                    "acceptance_criteria": [
                        "Оголошено функцію calculate_tax з двома параметрами",
                        "Функція повертає коректний добуток",
                        "Створено result == 300.0",
                        "Виведено result у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def calculate_tax(amount, tax_rate): return amount * tax_rate, потім result = calculate_tax(1500, 0.20)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef calculate_tax(amount, tax_rate):\n    return amount * tax_rate\nresult = calculate_tax(1500, 0.20)\nprint(result)"
                        }
                    ]
                }
            },
            {
                "title": "Параметри за замовчуванням та пастка мутабельних аргументів",
                "content": """Функції можуть мати параметри за замовчуванням, які дозволяють викликати функцію, опускаючи необов'язкові аргументи:
`def fetch_data(timeout=30):`

### Пастка мутабельних аргументів (Mutable Default Trap)
Значення за замовчуванням обчислюються ОДИН РАЗ у момент завантаження файлу інтерпретатором, а не при кожному виклику функції!
Якщо вказати мутабельний об'єкт (список `[]` або словник `{}`) як дефолтне значення:
`def append_tag(tag, tag_list=[]):  # НЕБЕЗПЕЧНО!`
усі виклики функції розділятимуть один і той самий спільний список у пам'яті, що призводить до катастрофічних прихованих багів.

### Правильний інженерний шаблон (None Sentinel)
Завжди використовуйте `None` як дефолтне значення для змінюваних аргументів:
```python
def append_tag(tag, tag_list=None):
    if tag_list is None:
        tag_list = []
    tag_list.append(tag)
    return tag_list
```""",
                "code_example": """# Безпечний патерн роботи з опціональними списками
def add_user_role(role, current_roles=None):
    if current_roles is None:
        current_roles = []
    current_roles.append(role)
    return current_roles

user_1_roles = add_user_role("member")
user_2_roles = add_user_role("admin")

print("Ролі юзера 1:", user_1_roles)  # ['member']
print("Ролі юзера 2:", user_2_roles)  # ['admin'] (ізольовано!)""",
                "micro_task": {
                    "prompt": """Необхідно написати безпечну сервісну функцію додавання заголовка авторизації до словника заголовків HTTP-запиту, уникаючи пастки мутабельних аргументів за замовчуванням.

Завдання:
1. Оголосіть функцію prepare_headers(auth_token, custom_headers=None).
2. Якщо custom_headers is None, створіть локальний порожній словник custom_headers = {}.
3. Додайте в custom_headers ключ 'Authorization' зі значенням f'Bearer {auth_token}'.
4. Поверніть custom_headers через return.
5. Викличте res1 = prepare_headers('token_abc') та виведіть res1 у консоль.""",
                    "starter_code": """# 1. Оголосіть prepare_headers(auth_token, custom_headers=None)
# 2. Якщо custom_headers is None: custom_headers = {}
# 3. Додайте 'Authorization': f'Bearer {auth_token}'
# 4. Поверніть custom_headers
# 5. Викличте res1 = prepare_headers('token_abc') та виведіть res1
""",
                    "test_code": """assert 'prepare_headers' in locals(), "Оголосіть prepare_headers"
h1 = prepare_headers("token_1")
h2 = prepare_headers("token_2")
assert h1 is not h2, "Кожен виклик має повертати новий незалежний словник"
assert h1['Authorization'] == 'Bearer token_1'
assert 'res1' in locals(), "Створіть res1"
assert res1['Authorization'] == 'Bearer token_abc'
""",
                    "solution_code": """def prepare_headers(auth_token, custom_headers=None):
    if custom_headers is None:
        custom_headers = {}
    custom_headers["Authorization"] = f"Bearer {auth_token}"
    return custom_headers

res1 = prepare_headers("token_abc")
print(res1)
""",
                    "solution_explanation": "Шаблон з custom_headers=None гарантує, що при кожному виклику створюється свій незалежний словник без розділення стану.",
                    "acceptance_criteria": [
                        "Параметр custom_headers має дефолт None",
                        "Перевірено if custom_headers is None: custom_headers = {}",
                        "res1['Authorization'] == 'Bearer token_abc'",
                        "Виведено res1 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі функції перевірте if custom_headers is None: custom_headers = {}, потім custom_headers['Authorization'] = f'Bearer {auth_token}', return custom_headers."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef prepare_headers(auth_token, custom_headers=None):\n    if custom_headers is None:\n        custom_headers = {}\n    custom_headers['Authorization'] = f'Bearer {auth_token}'\n    return custom_headers\nres1 = prepare_headers('token_abc')\nprint(res1)"
                        }
                    ]
                }
            },
            {
                "title": "Області видимості змінних: правило LEGB",
                "content": """Коли код звертається до назви змінної, Python шукає її у строгому порядку областей видимості за правилом LEGB:

1. L (Local) — локальна область видимості всередині поточної функції. Змінні, створені всередині функції, доступні лише всередині неї.
2. E (Enclosing) — охоплююча область видимості (наприклад, зовнішня функція для вкладеної функції).
3. G (Global) — глобальна область видимості на рівні всього поточного файлу/модуля.
4. B (Built-in) — вбудовані функції мови (print, len, range, int тощо).

Змінні, створені всередині функції, не видно ззовні.""",
                "code_example": """# Глобальна константа рівня модуля
DEFAULT_CURRENCY = "UAH"

def format_payment(amount):
    # Локальна змінна formatted_str
    formatted_str = f"{amount} {DEFAULT_CURRENCY}"
    return formatted_str

print(format_payment(500))
# Спроба звернутися до formatted_str тут викличе NameError""",
                "micro_task": {
                    "prompt": """Модуль платіжного шлюзу містить глобальну назву валюти за замовчуванням. Необхідно створити функцію форматування чека, яка використовує цю глобальну константу.

Дано глобальну змінну:
- BASE_CURRENCY = 'USD'

Завдання:
1. Оголосіть функцію build_invoice(amount), яка приймає числове значення amount.
2. Усередині функції поверніть рядок у форматі: f'Total: {amount} {BASE_CURRENCY}'.
3. Викличте invoice_text = build_invoice(250).
4. Виведіть invoice_text у консоль.""",
                    "starter_code": """BASE_CURRENCY = "USD"

# 1. Оголосіть build_invoice(amount)
# 2. Поверніть f'Total: {amount} {BASE_CURRENCY}'
# 3. Створіть invoice_text = build_invoice(250)
# 4. Виведіть invoice_text
""",
                    "test_code": """assert 'build_invoice' in locals(), "Оголосіть build_invoice"
assert build_invoice(100) == 'Total: 100 USD'
assert 'invoice_text' in locals(), "Створіть invoice_text"
assert invoice_text == 'Total: 250 USD'
""",
                    "solution_code": """BASE_CURRENCY = "USD"

def build_invoice(amount):
    return f"Total: {amount} {BASE_CURRENCY}"

invoice_text = build_invoice(250)
print(invoice_text)
""",
                    "solution_explanation": "Функція build_invoice читає глобальну константу BASE_CURRENCY за правилом LEGB (G - Global).",
                    "acceptance_criteria": [
                        "Оголошено функцію build_invoice(amount)",
                        "Використано глобальну константу BASE_CURRENCY",
                        "invoice_text == 'Total: 250 USD'",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def build_invoice(amount): return f'Total: {amount} {BASE_CURRENCY}', потім invoice_text = build_invoice(250)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef build_invoice(amount):\n    return f'Total: {amount} {BASE_CURRENCY}'\ninvoice_text = build_invoice(250)\nprint(invoice_text)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-10",
        "node_id": "python-core",
        "title": "Обробка винятків (try / except / finally) та надійність бекенду",
        "outcome": "Опануєте перехоплення та коректну обробку помилок за допомогою конструкції try / except / else / finally, зрозумієте ієрархію базових винятків (ValueError, KeyError, ZeroDivisionError), заборону голого except та інструкцію raise для генерації помилок.",
        "sequence": 10,
        "steps": [
            {
                "title": "Концепція винятків та блок try / except",
                "content": """Виняток (Exception) — це сигнал про помилку, яка виникає під час виконання програми (наприклад, ділення на нуль, звернення до відсутнього ключа чи невдала спроба перетворити рядок 'abc' на число int).

Якщо виняток не перехопити, інтерпретатор Python аварійно зупинить процес бекенду (crash).

### Блок try / except
Конструкція try / except дозволяє перехопити помилку та виконати альтернативний сценарій без падіння сервера:
```python
try:
    number = int(raw_string)
except ValueError:
    number = 0  # резервне значення
```

### Заборона голого except
Категорично заборонено писати `except:` без вказання типу винятку! Це приховує баги і перехоплює системні сигнали зупинки процесу (KeyboardInterrupt, SystemExit). Завжди вказуйте конкретні типи помилок (`except (ValueError, KeyError):`).""",
                "code_example": """# Безпечний парсер віку користувача
def parse_user_age(raw_age):
    try:
        age = int(raw_age)
        return age
    except ValueError:
        print(f"Попередження: некоректне значення віку '{raw_age}'")
        return None

print("Результат 1:", parse_user_age("25"))    # 25
print("Результат 2:", parse_user_age("twenty")) # None""",
                "micro_task": {
                    "prompt": """Під час обробки математичних операцій від клієнта бекенд виконує ділення. Необхідно написати функцію безпечного ділення safe_divide(a, b), яка перехоплює ZeroDivisionError і повертає None замість падіння програми.

Завдання:
1. Оголосіть функцію safe_divide(a, b).
2. Усередині блоку try: обчисліть та поверніть a / b.
3. У блоці except ZeroDivisionError: поверніть None.
4. Викличте res = safe_divide(10, 0) та виведіть res у консоль.""",
                    "starter_code": """# 1. Оголосіть safe_divide(a, b)
# 2. У блоці try: return a / b
# 3. У блоці except ZeroDivisionError: return None
# 4. Викличте res = safe_divide(10, 0) та виведіть res
""",
                    "test_code": """assert 'safe_divide' in locals(), "Оголосіть safe_divide"
assert safe_divide(10, 2) == 5.0
assert safe_divide(10, 0) is None
assert 'res' in locals(), "Створіть res"
assert res is None
""",
                    "solution_code": """def safe_divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return None

res = safe_divide(10, 0)
print(res)
""",
                    "solution_explanation": "Ділення на 0 перехоплюється блоком except ZeroDivisionError і функція повертає None замість зупинки програми.",
                    "acceptance_criteria": [
                        "Оголошено функцію safe_divide(a, b)",
                        "Перехоплено ZeroDivisionError",
                        "res is None для ділення на 0",
                        "Виведено res у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def safe_divide(a, b): try: return a / b except ZeroDivisionError: return None."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef safe_divide(a, b):\n    try:\n        return a / b\n    except ZeroDivisionError:\n        return None\nres = safe_divide(10, 0)\nprint(res)"
                        }
                    ]
                }
            },
            {
                "title": "Блоки else, finally та створення винятків інструкцією raise",
                "content": """Повна конструкція обробки винятків має 4 блоки:

1. try — код, який потенційно може викликати помилку.
2. except — обробка конкретної помилки.
3. else — виконується ТІЛЬКИ тоді, коли в блоці try НЕ виникло жодного винятку.
4. finally — виконується ЗАВЖДИ (навіть якщо виникла невідома помилка або спрацював return). Використовується для закриття файлів, з'єднань із базою даних чи звільнення блокувань.

### Інструкція raise
Інструкція raise дозволяє самостійно згенерувати виняток, якщо вхідні параметри порушують бізнес-правила:
`raise ValueError("Сума платежу повинна бути більшою за 0")`""",
                "code_example": """# Валідація суми поповнення рахунку
def deposit(amount):
    if amount <= 0:
        raise ValueError("Сума поповнення має бути більшою за нуль")
    return f"Успішно поповнено на {amount} UAH"

try:
    print(deposit(100))
    # print(deposit(-50)) # Це викличе ValueError
except ValueError as err:
    print("Помилка валідації:", err)
finally:
    print("Операцію завершено (запис в аудит лог).")""",
                "micro_task": {
                    "prompt": """Необхідно написати функцію валідації суми транзакції validate_amount(val). Якщо сума val менша або дорівнює 0, функція повинна згенерувати виняток ValueError з текстом 'Invalid amount'. Якщо сума валідна — повернути True.

Завдання:
1. Оголосіть функцію validate_amount(val).
2. Якщо val <= 0: викличте raise ValueError('Invalid amount').
3. Інакше поверніть True.
4. Викличте ok = validate_amount(50) та виведіть ok у консоль.""",
                    "starter_code": """# 1. Оголосіть validate_amount(val)
# 2. Якщо val <= 0: raise ValueError('Invalid amount')
# 3. Інакше return True
# 4. Викличте ok = validate_amount(50) та виведіть ok
""",
                    "test_code": """assert 'validate_amount' in locals(), "Оголосіть validate_amount"
assert validate_amount(100) is True
try:
    validate_amount(-10)
    assert False, "Має бути викинуто ValueError для від'ємної суми"
except ValueError as e:
    assert str(e) == 'Invalid amount'
assert 'ok' in locals(), "Створіть ok"
assert ok is True
""",
                    "solution_code": """def validate_amount(val):
    if val <= 0:
        raise ValueError("Invalid amount")
    return True

ok = validate_amount(50)
print(ok)
""",
                    "solution_explanation": "Інструкція raise генерує ValueError, якщо валідація не пройшла. Для коректних значень повертається True.",
                    "acceptance_criteria": [
                        "Оголошено validate_amount(val)",
                        "Викликається raise ValueError('Invalid amount') при val <= 0",
                        "ok is True",
                        "Виведено ok у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def validate_amount(val): if val <= 0: raise ValueError('Invalid amount') return True."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef validate_amount(val):\n    if val <= 0:\n        raise ValueError('Invalid amount')\n    return True\nok = validate_amount(50)\nprint(ok)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-11",
        "node_id": "python-core",
        "title": "Просунуті функції: *args, **kwargs, замикання та лямбди",
        "outcome": "Опануєте роботу з варіативною кількістю аргументів *args та **kwargs, техніку розпакування списків та словників у викликах функцій, концепцію першокласних функцій (First-Class Citizens) та створення замикань (closures).",
        "sequence": 11,
        "steps": [
            {
                "title": "Варіативні аргументи: *args та **kwargs",
                "content": """Іноді функція повинна приймати довільну кількість позиційних або іменованих параметрів (наприклад, функція логування подій або побудови URL-запиту).

### Синтаксис *args
Символ зірочки перед параметром `*args` збирає всі додаткові позиційні аргументи в один кортеж (tuple).

### Синтаксис **kwargs
Подвійна зірочка `**kwargs` (keyword arguments) збирає всі додаткові іменовані аргументи в один словник (dict).""",
                "code_example": """# Функція, що приймає довільні параметри
def log_event(event_name, *tags, **metadata):
    print(f"Подія: {event_name}")
    print("Теги (args tuple):", tags)
    print("Контекстні дані (kwargs dict):", metadata)

log_event(
    "USER_SIGNUP",
    "web", "marketing",
    user_id=402, ip="127.0.0.1"
)""",
                "micro_task": {
                    "prompt": """Для сервісу збору аналітики необхідно створити функцію підрахунку загальної суми довільної кількості числових метрик, переданих через *args.

Завдання:
1. Оголосіть функцію sum_metrics(*values), яка приймає будь-яку кількість числових значень.
2. Усередині функції поверніть суму переданих аргументів за допомогою sum(values).
3. Викличте total = sum_metrics(10, 25, 40, 5).
4. Виведіть total у консоль.""",
                    "starter_code": """# 1. Оголосіть sum_metrics(*values)
# 2. Поверніть sum(values)
# 3. Викличте total = sum_metrics(10, 25, 40, 5)
# 4. Виведіть total
""",
                    "test_code": """assert 'sum_metrics' in locals(), "Оголосіть sum_metrics"
assert sum_metrics(1, 2, 3) == 6
assert sum_metrics() == 0
assert 'total' in locals(), "Створіть total"
assert total == 80, f"Очікувалося 80, отримано {total}"
""",
                    "solution_code": """def sum_metrics(*values):
    return sum(values)

total = sum_metrics(10, 25, 40, 5)
print(total)
""",
                    "solution_explanation": "*values пакує всі передані числа у кортеч values, а вбудована функція sum() обчислює їх підсумок.",
                    "acceptance_criteria": [
                        "Оголошено функцію sum_metrics з параметром *values",
                        "Функція повертає sum(values)",
                        "total == 80",
                        "Виведено total у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def sum_metrics(*values): return sum(values), потім total = sum_metrics(10, 25, 40, 5)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef sum_metrics(*values):\n    return sum(values)\ntotal = sum_metrics(10, 25, 40, 5)\nprint(total)"
                        }
                    ]
                }
            },
            {
                "title": "Функції вищого порядку та замикання (Closures)",
                "content": """У Python функції є об'єктами першого класу (First-Class Citizens). Це означає, що функцію можна:
- Зберегти у змінну
- Передати як аргумент в іншу функцію
- Повернути як результат з іншої функції

### Замикання (Closure)
Замикання — це внутрішня функція, яка запам'ятовує змінні зі своєї зовнішньої (охоплюючої) функції навіть після того, як зовнішня функція завершила своє виконання. Замикання є фундаментом для створення декораторів.""",
                "code_example": """# Фабрика функцій для додавання префікса до повідомлень
def create_logger(prefix):
    def log_message(text):
        return f"[{prefix}] {text}"
    return log_message

# Створення спеціалізованих логерів
auth_log = create_logger("AUTH")
pay_log = create_logger("BILLING")

print(auth_log("Користувач увійшов"))
print(pay_log("Платіж проведено"))""",
                "micro_task": {
                    "prompt": """Для білінгового сервісу необхідно створити фабрику податкових калькуляторів за допомогою замикання. Функція make_tax_calculator(tax_rate) повинна повертати функцію, яка обчислює податок для переданої суми.

Завдання:
1. Оголосіть функцію make_tax_calculator(tax_rate).
2. Усередині оголосіть вкладену функцію calculate(amount), яка повертає amount * tax_rate.
3. Поверніть функцію calculate із make_tax_calculator.
4. Створіть калькулятор: vat_20 = make_tax_calculator(0.20).
5. Розрахуйте tax_val = vat_20(1000) та виведіть tax_val у консоль.""",
                    "starter_code": """# 1. Оголосіть make_tax_calculator(tax_rate)
# 2. Вкладена def calculate(amount): return amount * tax_rate
# 3. Поверніть calculate
# 4. Створіть vat_20 = make_tax_calculator(0.20)
# 5. Обчисліть tax_val = vat_20(1000) та виведіть tax_val
""",
                    "test_code": """assert 'make_tax_calculator' in locals(), "Оголосіть make_tax_calculator"
vat_10 = make_tax_calculator(0.10)
assert vat_10(500) == 50.0
assert 'tax_val' in locals(), "Створіть tax_val"
assert tax_val == 200.0, f"Очікувалося 200.0, отримано {tax_val}"
""",
                    "solution_code": """def make_tax_calculator(tax_rate):
    def calculate(amount):
        return amount * tax_rate
    return calculate

vat_20 = make_tax_calculator(0.20)
tax_val = vat_20(1000)
print(tax_val)
""",
                    "solution_explanation": "Внутрішня функція calculate замикає параметр tax_rate=0.20 і обчислює 1000 * 0.20 = 200.0.",
                    "acceptance_criteria": [
                        "Створено фабрику make_tax_calculator із замиканням",
                        "vat_20(1000) повертає 200.0",
                        "Виведено tax_val у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def make_tax_calculator(tax_rate): def calculate(amount): return amount * tax_rate return calculate."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef make_tax_calculator(tax_rate):\n    def calculate(amount):\n        return amount * tax_rate\n    return calculate\nvat_20 = make_tax_calculator(0.20)\ntax_val = vat_20(1000)\nprint(tax_val)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-12",
        "node_id": "python-core",
        "title": "Декоратори та генератори: ліниві обчислення",
        "outcome": "Опануєте створення кастомних декораторів з синтаксисом @, збереження метаданих за допомогою functools.wraps, створення генераторів через оператор yield для економії оперативної пам'яті та генераторні вирази.",
        "sequence": 12,
        "steps": [
            {
                "title": "Патерн 'Декоратор' та збереження метаданих через functools.wraps",
                "content": """Декоратор — це функція, яка приймає іншу функцію як аргумент, додає до неї додаткову поведінку (наприклад, логування, аутентифікацію чи замір часу виконання) та повертає змінену функцію.

### Синтаксичний цукор @decorator
Замість ручного переприсвоєння `fn = my_decorator(fn)` у Python використовується символ `@`:
```python
@my_decorator
def handle_request():
    pass
```

### Навіщо потрібен functools.wraps
Коли функція обертається в декоратор, її системне ім'я `__name__` та документація `__doc__` перезаписуються внутрішньою функцією wrapper. Декоратор `@functools.wraps(fn)` копіює оригінальні метадані назад, що критично важливо для діагностики та фреймворків (FastAPI, Flask).""",
                "code_example": """import functools

def log_execution(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        print(f"Початок виклику: {fn.__name__}")
        result = fn(*args, **kwargs)
        print(f"Завершення виклику: {fn.__name__}")
        return result
    return wrapper

@log_execution
def pay_invoice(invoice_id):
    return f"Рахунок {invoice_id} успішно оплачено"

print(pay_invoice(104))
print("Оригінальне ім'я збережено:", pay_invoice.__name__)""",
                "micro_task": {
                    "prompt": """Необхідно створити декоратор log_action, який перед виконанням цільової функції виводить рядок '[LOG] Action initiated', після чого виконує функцію та повертає її результат.

Завдання:
1. Імпортуйте бібліотеку functools.
2. Оголосіть декоратор log_action(fn), всередині якого використайте @functools.wraps(fn) над def wrapper(*args, **kwargs):.
3. У wrapper виведіть '[LOG] Action initiated', потім поверніть fn(*args, **kwargs).
4. Задекоруйте функцію get_user_status(user_id), яка повертає f'User {user_id} ACTIVE'.
5. Викличте res = get_user_status(77) та виведіть res у консоль.""",
                    "starter_code": """import functools

# 1. Оголосіть декоратор log_action(fn)
# 2. @functools.wraps(fn) def wrapper(*args, **kwargs):
# 3. Виведіть '[LOG] Action initiated', return fn(*args, **kwargs)
# 4. @log_action def get_user_status(user_id): return f'User {user_id} ACTIVE'
# 5. Викличте res = get_user_status(77) та виведіть res
""",
                    "test_code": """assert 'log_action' in locals(), "Оголосіть log_action"
assert 'get_user_status' in locals(), "Оголосіть get_user_status"
assert get_user_status.__name__ == 'get_user_status', "Метадані мають бути збережені через @functools.wraps"
assert 'res' in locals(), "Створіть res"
assert res == 'User 77 ACTIVE'
""",
                    "solution_code": """import functools

def log_action(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        print("[LOG] Action initiated")
        return fn(*args, **kwargs)
    return wrapper

@log_action
def get_user_status(user_id):
    return f"User {user_id} ACTIVE"

res = get_user_status(77)
print(res)
""",
                    "solution_explanation": "Декоратор log_action перехоплює виклик, додає логування і коректно повертає результат виклику оригінальної функції.",
                    "acceptance_criteria": [
                        "Створено декоратор з @functools.wraps(fn)",
                        "get_user_status зберегла своє ім'я",
                        "res == 'User 77 ACTIVE'",
                        "Виведено res у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте стандартний патерн: def log_action(fn): @functools.wraps(fn) def wrapper(*args, **kwargs): print('[LOG] Action initiated') return fn(*args, **kwargs) return wrapper."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nimport functools\ndef log_action(fn):\n    @functools.wraps(fn)\n    def wrapper(*args, **kwargs):\n        print('[LOG] Action initiated')\n        return fn(*args, **kwargs)\n    return wrapper\n@log_action\ndef get_user_status(user_id):\n    return f'User {user_id} ACTIVE'\nres = get_user_status(77)\nprint(res)"
                        }
                    ]
                }
            },
            {
                "title": "Генератори та оператор yield: ліниві потокові обчислення",
                "content": """Якщо звичайна функція обробляє великий файл на 10 мільйонів рядків і повертає список (list), вона спробує завантажити всі гігабайти даних у оперативну пам'ять одночасно, що призведе до помилки Out of Memory (OOM Crash).

### Оператор yield
Генератор — це функція, яка повертає значення по одному за запитом за допомогою оператора `yield`.
- При зустрічі `yield` виконання функції тимчасово заморожується, а значення віддається споживачеві.
- При наступному виклику функція відновлює роботу рівно з того місця, де зупинилася.
- Пам'ять витрачається лише на одне поточне значення (O(1) за пам'яттю)!""",
                "code_example": """# Генератор порцій даних (пагінація)
def generate_ids(count):
    for i in range(1, count + 1):
        yield f"ID_{i}"

# Використання генератора в циклі
for item_id in generate_ids(3):
    print("Отримано значення:", item_id)""",
                "micro_task": {
                    "prompt": """Для потокової обробки логів великого розміру необхідно написати функцію-генератор batch_generator(total_count, batch_size), яка повертає номери порцій від 1 до total_count з кроком batch_size за допомогою оператора yield.

Завдання:
1. Оголосіть функцію-генератор batch_generator(total_count, batch_size).
2. За допомогою циклу for offset in range(0, total_count, batch_size) віддавайте offset через оператор yield.
3. Перетворіть результат виклику batch_generator(100, 25) на список за допомогою list() та збережіть у змінну batches.
4. Виведіть batches у консоль.""",
                    "starter_code": """# 1. Оголосіть генератор batch_generator(total_count, batch_size)
# 2. Цикл for offset in range(0, total_count, batch_size): yield offset
# 3. Створіть batches = list(batch_generator(100, 25))
# 4. Виведіть batches
""",
                    "test_code": """assert 'batch_generator' in locals(), "Оголосіть batch_generator"
import inspect
assert inspect.isgeneratorfunction(batch_generator), "batch_generator має бути генератором з yield"
assert 'batches' in locals(), "Створіть batches"
assert batches == [0, 25, 50, 75], f"Очікувалося [0, 25, 50, 75], отримано {batches}"
""",
                    "solution_code": """def batch_generator(total_count, batch_size):
    for offset in range(0, total_count, batch_size):
        yield offset

batches = list(batch_generator(100, 25))
print(batches)
""",
                    "solution_explanation": "Генератор послідовно видає зсуви 0, 25, 50, 75 через yield, заощаджуючи оперативну пам'ять.",
                    "acceptance_criteria": [
                        "Оголошено функцію-генератор з yield",
                        "batches == [0, 25, 50, 75]",
                        "Виведено batches у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def batch_generator(total_count, batch_size): for offset in range(0, total_count, batch_size): yield offset."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef batch_generator(total_count, batch_size):\n    for offset in range(0, total_count, batch_size):\n        yield offset\nbatches = list(batch_generator(100, 25))\nprint(batches)"
                        }
                    ]
                }
            }
        ]
    }
]
