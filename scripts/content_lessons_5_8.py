"""
Lessons 5 to 8 for Python Core.
Strict progressive pedagogy:
Lesson 5: lists and tuples, methods (.append, .extend, .pop, .remove, .sort, sorted, min, max, sum, len, in), slicing, unpacking. NO def.
Lesson 6: dicts and sets, .get(), .items(), set operations (|, &, -), membership. NO def.
Lesson 7: def, arguments, return, default arguments & mutable default trap, variable scope, try/except/finally, raise.
Lesson 8: *args, **kwargs, closures, decorators (@wraps), generators (yield).
Zero emojis.
"""

LESSONS_5_8 = [
    {
        "id": "lesson-python-core-5",
        "node_id": "python-core",
        "title": "Списки та кортежі: базові структури послідовностей",
        "outcome": "Опануєте роботу зі списками (створення, додавання через append/extend, видалення через pop/remove, зрізи, сортування) та кортежами (незмінність, розпакування кортежів).",
        "sequence": 5,
        "steps": [
            {
                "title": "Створення списків та додавання елементів (.append, .extend)",
                "content": """Список (list) у Python — це впорядкована змінювана (mutable) колекція елементів довільного типу.

### Створення списків
Списки оголошуються за допомогою квадратних дужок [] або вбудованої функції list():
```python
empty_list = []
server_ports = [80, 443, 8080, 5432]
mixed_data = ["admin", 1, True]
```
Елементи списку зберігають свій порядок і доступні за індексами від 0 до len(list) - 1, а також підтримують від'ємні індекси (-1 для останнього елемента).

### Додавання елементів
Списки можна динамічно розширювати під час роботи програми:
1. .append(item) — додає один елемент у самий кінець списку.
2. .extend(iterable) — розпаковує та додає всі елементи з іншої послідовності в кінець списку.
3. .insert(index, item) — вставляє елемент на вказану позицію index, зміщуючи інші елементи вправо.

### Змінність списків (Mutability)
На відміну від незмінних рядків, списки можна змінювати на місці без створення нового об'єкта. Присвоєння нового значення за індексом lst[0] = "new" оновлює елемент безпосередньо в існуючому списку.""",
                "code_example": """# Створення черги завдань для бекенд-воркера
task_queue = ["send_welcome_email", "generate_pdf_report"]

# Додавання одного завдання в кінець черги
task_queue.append("sync_database")
print("Черга після append:", task_queue)

# Додавання пакету нових завдань через extend
batch_tasks = ["backup_logs", "cleanup_temp_files"]
task_queue.extend(batch_tasks)
print("Черга після extend:", task_queue)

# Зміна першого елемента черги
task_queue[0] = "send_urgent_notification"
print("Оновлена черга:", task_queue)""",
                "micro_task": {
                    "prompt": "Створіть порожній список active_services = []. За допомогою методу .append() додайте спочатку рядок 'auth-api', а потім рядок 'billing-api'. Потім за допомогою методу .extend() додайте до списку два нові сервіси з списку ['notification-worker', 'cron-job']. Виведіть довжину списку за допомогою print(len(active_services)) у консоль (має бути 4).",
                    "starter_code": """active_services = []

# 1. Додайте 'auth-api' та 'billing-api' через .append()
# 2. Додайте ['notification-worker', 'cron-job'] через .extend()
# 3. Виведіть len(active_services)
""",
                    "test_code": """assert 'active_services' in locals(), "Створіть змінну active_services"
assert active_services == ['auth-api', 'billing-api', 'notification-worker', 'cron-job'], f"Очікувався інший вміст: {active_services}"
assert len(active_services) == 4, "Довжина списку має дорівнювати 4"
""",
                    "solution_code": """active_services = []

active_services.append("auth-api")
active_services.append("billing-api")
active_services.extend(["notification-worker", "cron-job"])

print(len(active_services))
""",
                    "solution_explanation": "Метод append двічі додає по одному елементу, а extend розширює список двома елементами одразу. Функція len повертає фінальну кількість елементів — 4.",
                    "acceptance_criteria": [
                        "Створено список active_services з 4 елементами",
                        "Використано .append() та .extend()",
                        "Виведено довжину списку 4 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Викличте active_services.append('auth-api'), потім active_services.append('billing-api'), потім active_services.extend(['notification-worker', 'cron-job'])."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(len(active_services))."
                        }
                    ]
                }
            },
            {
                "title": "Видалення елементів та пошук у списку",
                "content": """Керування вмістом списку включає видалення опрацьованих даних та пошук потрібних значень.

### Способи видалення елементів
1. .pop([index]) — видаляє та повертає елемент за вказаним індексом. Якщо індекс не вказано, .pop() видаляє останній елемент. Це стандартна операція для реалізації структури «Стек» або «Черга».
2. .remove(value) — шукає та видаляє перше входження значення value. Якщо такого значення немає, виникає помилка ValueError.
3. del list[index] — оператор Python для видалення елемента або зрізу елементів за індексом без повернення значення.
4. .clear() — повністю очищає список, роблячи його порожнім [].

### Пошук та перевірка наявності
- Оператор in — повертає True, якщо елемент присутній у списку (наприклад, 404 in status_codes).
- .index(value) — повертає індекс першого знайденого елемента зі значенням value.
- .count(value) — рахує, скільки разів значення value зустрічається у списку.""",
                "code_example": """# Обробка списку помилок
active_alerts = ["cpu_high", "disk_full", "memory_leak", "cpu_high"]

# Видалення останньої тривоги за допомогою pop()
resolved_alert = active_alerts.pop()
print("Вирішена остання тривога:", resolved_alert)
print("Залишок тривог:", active_alerts)

# Видалення конкретної тривоги за назвою
if "disk_full" in active_alerts:
    active_alerts.remove("disk_full")
    print("Тривогу disk_full знято.")

print("Фінальний статус тривог:", active_alerts)""",
                "micro_task": {
                    "prompt": "Дано список активних сесій: sessions = ['session_101', 'session_102', 'session_103']. За допомогою методу .pop() видаліть останній елемент і збережіть його у змінну closed_session. Потім перевірте, чи залишився 'session_101' у списку (is_first_session_active = 'session_101' in sessions). Виведіть closed_session та is_first_session_active через розділювач ' | '.",
                    "starter_code": """sessions = ['session_101', 'session_102', 'session_103']

# 1. Видаліть останній елемент через .pop() у closed_session
# 2. Створіть is_first_session_active
# 3. Виведіть closed_session та is_first_session_active
""",
                    "test_code": """assert 'closed_session' in locals(), "Створіть змінну closed_session"
assert closed_session == 'session_103', f"Очікувалося 'session_103', отримано '{closed_session}'"
assert 'is_first_session_active' in locals(), "Створіть змінну is_first_session_active"
assert is_first_session_active is True, "is_first_session_active має бути True"
assert sessions == ['session_101', 'session_102'], f"У списку мали залишитися перші два елементи: {sessions}"
""",
                    "solution_code": """sessions = ['session_101', 'session_102', 'session_103']

closed_session = sessions.pop()
is_first_session_active = 'session_101' in sessions
print(closed_session, is_first_session_active, sep=" | ")
""",
                    "solution_explanation": "Метод pop() без аргументів вилучає останній елемент 'session_103', а оператор in підтверджує присутність 'session_101' серед решти елементів.",
                    "acceptance_criteria": [
                        "Викликано sessions.pop()",
                        "Створено closed_session зі значенням 'session_103'",
                        "Створено is_first_session_active зі значенням True",
                        "Виведено результати через ' | '"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть closed_session = sessions.pop(), потім is_first_session_active = 'session_101' in sessions, потім print(closed_session, is_first_session_active, sep=' | ')."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: closed_session = sessions.pop()\\nis_first_session_active = 'session_101' in sessions\\nprint(closed_session, is_first_session_active, sep=' | ')"
                        }
                    ]
                }
            },
            {
                "title": "Зрізи списків, агрегатні функції та сортування",
                "content": """Списки підтримують роботу зі зрізами та набір зручних математичних функцій для аналізу числових послідовностей.

### Зрізи списків
Синтаксис зрізу списку повністю аналогічний зрізам рядків: `список[start:stop:step]`
- `numbers[:3]` — перші 3 елементи.
- `numbers[-2:]` — останні 2 елементи.
- `numbers[:]` або `numbers.copy()` — створює поверхневу копію списку (shallow copy). Зміна копії не вплине на початковий список.

### Вбудовані агрегатні функції
- len(list) — кількість елементів у списку.
- min(list) — мінімальне значення серед елементів.
- max(list) — максимальне значення серед елементів.
- sum(list) — арифметична сума всіх чисел списку.

### Сортування списків: .sort() проти sorted()
1. Метод list.sort(reverse=False) — сортує початковий список на місці (in-place) і повертає None. Початковий список назавжди змінює свій порядок.
2. Функція sorted(iterable, reverse=False) — повертає абсолютно новий відсортований список, залишаючи початковий список незмінним.""",
                "code_example": """# Статистика часу відповіді API (у мілісекундах)
response_times = [120, 45, 310, 85, 95, 210]

# Розрахунок мінімального, максимального та середнього часу
min_time = min(response_times)
max_time = max(response_times)
avg_time = sum(response_times) / len(response_times)

print("Мінімальний час відповіді:", min_time)
print("Максимальний час відповіді:", max_time)
print(f"Середній час відповіді: {avg_time:.1f} мс")

# Отримання 3 найшвидших відповідей за допомогою sorted() та зрізу
fastest_three = sorted(response_times)[:3]
print("3 найшвидші відповіді:", fastest_three)""",
                "micro_task": {
                    "prompt": "Дано список цін товарів у кошику: cart_prices = [350, 120, 890, 45, 600]. Створіть змінну total_sum як суму цін за допомогою sum(), min_price як мінімальну ціну за допомогою min(), та max_price як максимальну ціну за допомогою max(). Потім створіть змінну sorted_prices, яка містить ціни, відсортовані за зростанням за допомогою sorted(). Виведіть total_sum у консоль.",
                    "starter_code": """cart_prices = [350, 120, 890, 45, 600]

# 1. Обчисліть total_sum, min_price, max_price
# 2. Створіть sorted_prices за допомогою sorted()
# 3. Виведіть total_sum
""",
                    "test_code": """assert 'total_sum' in locals(), "Створіть змінну total_sum"
assert total_sum == 2005, f"Очікувалося 2005, отримано {total_sum}"
assert 'min_price' in locals(), "Створіть змінну min_price"
assert min_price == 45, f"Очікувалося 45, отримано {min_price}"
assert 'max_price' in locals(), "Створіть змінну max_price"
assert max_price == 890, f"Очікувалося 890, отримано {max_price}"
assert sorted_prices == [45, 120, 350, 600, 890], f"Очікувався відсортований список: {sorted_prices}"
""",
                    "solution_code": """cart_prices = [350, 120, 890, 45, 600]

total_sum = sum(cart_prices)
min_price = min(cart_prices)
max_price = max(cart_prices)
sorted_prices = sorted(cart_prices)

print(total_sum)
""",
                    "solution_explanation": "Функції sum(), min() та max() швидко агрегують числові дані, а sorted() повертає новий відсортований список.",
                    "acceptance_criteria": [
                        "Створено total_sum зі значенням 2005",
                        "Створено min_price зі значенням 45",
                        "Створено max_price зі значенням 890",
                        "Створено sorted_prices",
                        "Виведено total_sum у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте вбудовані функції: total_sum = sum(cart_prices), min_price = min(cart_prices), max_price = max(cart_prices), sorted_prices = sorted(cart_prices)."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(total_sum)."
                        }
                    ]
                }
            },
            {
                "title": "Кортежі (Tuples) та розпакування значень (Unpacking)",
                "content": """Кортеж (tuple) — це впорядкована НЕЗМІННА (immutable) послідовність елементів.

### Створення кортежів
Кортежі створюються за допомогою круглих дужок () або коми між значеннями:
```python
db_config = ("127.0.0.1", 5432, "production_db")
single_item_tuple = (42,)  # Кома обов'язкова для кортежу з одного елемента!
```
Після створення кортеж неможливо змінити: спроба додати, видалити або замінити елемент (наприклад, db_config[0] = "localhost") викличе виняток TypeError.

### Коли використовувати кортежі замість списків
1. Захист від випадкових змін: кортежі ідеально підходять для константних конфігурацій, координат, записів із бази даних.
2. Ключі словників: оскільки кортежі незмінні, їх можна використовувати як ключі у словниках або додавати у множини (на відміну від списків).
3. Ефективність: кортежі займають менше пам'яті і створюються швидше, ніж списки.

### Розпакування кортежів та списків (Unpacking)
Розпакування дозволяє одним рядком присвоїти елементи послідовності окремим змінним:
```python
host, port, db_name = db_config
```
Кількість змінних зліва повинна строго збігатися з кількістю елементів справа.""",
                "code_example": """# Конфігурація підключення як незмінний кортеж
server_endpoint = ("api.payments.com", 443, True)

# Розпакування кортежу на три окремі змінні
host, port, is_secure = server_endpoint

print("Хост:", host)
print("Порт:", port)
print("Захищене з'єднання (HTTPS):", is_secure)

# Обмін значеннями двох змінних через кортежі без тимчасової змінної
primary_server = "Server_A"
backup_server = "Server_B"
primary_server, backup_server = backup_server, primary_server
print("Новий основний сервер після перемикання:", primary_server)""",
                "micro_task": {
                    "prompt": "Дано кортеж інформації про користувача: user_record = ('user_42', 'admin', 8000). За допомогою розпакування кортежу створіть три змінні: username, role та balance. Потім за допомогою f-string сформуйте рядок status_text у форматі: 'Користувач user_42 має роль admin з балансом 8000 грн' та виведіть status_text у консоль.",
                    "starter_code": """user_record = ('user_42', 'admin', 8000)

# 1. Розпакуйте user_record у username, role, balance
# 2. Сформуйте status_text через f-string
# 3. Виведіть status_text
""",
                    "test_code": """assert 'username' in locals(), "Створіть змінну username"
assert username == 'user_42', f"Очікувалося 'user_42', отримано '{username}'"
assert 'role' in locals(), "Створіть змінну role"
assert role == 'admin', f"Очікувалося 'admin', отримано '{role}'"
assert 'balance' in locals(), "Створіть змінну balance"
assert balance == 8000, f"Очікувалося 8000, отримано {balance}"
assert status_text == 'Користувач user_42 має роль admin з балансом 8000 грн', f"Текст не збігається: '{status_text}'"
""",
                    "solution_code": """user_record = ('user_42', 'admin', 8000)

username, role, balance = user_record
status_text = f"Користувач {username} має роль {role} з балансом {balance} грн"
print(status_text)
""",
                    "solution_explanation": "Розпакування розкладає елементи кортежу по змінних username, role та balance, після чого f-рядок формує готовий підсумковий рядок.",
                    "acceptance_criteria": [
                        "Виконано розпакування username, role, balance = user_record",
                        "Створено status_text зі значенням 'Користувач user_42 має роль admin з балансом 8000 грн'",
                        "Виведено status_text у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть username, role, balance = user_record, а потім status_text = f'Користувач {username} має роль {role} з балансом {balance} грн'."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(status_text)."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-6",
        "node_id": "python-core",
        "title": "Словники та множини: хеш-структури та унікальні дані",
        "outcome": "Опануєте структури даних ключ-значення (створення dict, читання, метод .get, ітерацію по ключах та значеннях через .items) та роботу з множинами set (унікальність, операції об'єднання, перетину та різниці).",
        "sequence": 6,
        "steps": [
            {
                "title": "Словники (dict): пари ключ-значення та додавання даних",
                "content": """Словник (dict) у Python — це змінювана колекція, яка зберігає дані у вигляді пар «ключ: значення» (key-value pairs).

### Принцип роботи хеш-таблиці
Словники реалізовані на основі хеш-таблиць. Завдяки цьому пошук, додавання та видалення елемента за ключем відбуваються практично миттєво — за константний час O(1), незалежно від того, чи містить словник 10 елементів, чи 10 мільйонів!

### Правила для ключів словника
- Ключі у словнику обов'язково мають бути унікальними. Якщо присвоїти значення вже існуючому ключу, старе значення буде перезаписано.
- Ключем може бути лише незмінний (хешований) тип: рядок (str), число (int, float) або кортеж (tuple). Списки [] або словники {} не можуть бути ключами!
- Значеннями можуть бути будь-які об'єкти без обмежень.

### Створення та доступ до даних
Словники створюються за допомогою фігурних дужок {}:
```python
user_profile = {
    "username": "daniil",
    "role": "admin",
    "is_active": True
}
```
Отримати значення за ключем можна через квадратні дужки: user_profile["username"].
Увага: якщо звернутися до ключа, якого не існує (наприклад, user_profile["age"]), Python викине помилку KeyError!""",
                "code_example": """# Профіль користувача в бекенді
client_data = {
    "user_id": 1054,
    "email": "alex@service.com",
    "tier": "standard"
}

# Читання даних за ключем
print("ID користувача:", client_data["user_id"])
print("Поточний тариф:", client_data["tier"])

# Додавання нового поля та оновлення існуючого
client_data["tier"] = "premium"
client_data["verified"] = True

print("Оновлені дані профілю:", client_data)""",
                "micro_task": {
                    "prompt": "Створіть словник app_config з двома ключами: 'env' зі значенням 'production' та 'port' зі значенням 8080. Потім додайте до словника новий ключ 'debug' зі значенням False. Змініть значення ключа 'port' на 9000. Виведіть оновлений порт за допомогою print(app_config['port']) у консоль.",
                    "starter_code": """# 1. Створіть app_config з ключами 'env' та 'port'
# 2. Додайте ключ 'debug' зі значенням False
# 3. Оновіть 'port' на 9000
# 4. Виведіть app_config['port']
""",
                    "test_code": """assert 'app_config' in locals(), "Створіть словник app_config"
assert app_config['env'] == 'production', "Значення 'env' має бути 'production'"
assert app_config['debug'] is False, "Значення 'debug' має бути False"
assert app_config['port'] == 9000, f"Значення 'port' має бути 9000, отримано {app_config.get('port')}"
""",
                    "solution_code": """app_config = {
    "env": "production",
    "port": 8080
}

app_config["debug"] = False
app_config["port"] = 9000

print(app_config["port"])
""",
                    "solution_explanation": "Словник створено з двома полями, додано поле debug та перезаписано значення ключа port на 9000.",
                    "acceptance_criteria": [
                        "Створено словник app_config",
                        "Додано debug = False",
                        "Оновлено port = 9000",
                        "Виведено значення ключа 'port' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть app_config = {'env': 'production', 'port': 8080}, потім app_config['debug'] = False, app_config['port'] = 9000."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(app_config['port'])."
                        }
                    ]
                }
            },
            {
                "title": "Безпечне читання (.get) та видалення ключів із словника",
                "content": """У реальних бекенд-сервісах зовнішні дані від клієнтів можуть містити не всі очікувані поля. Прямий доступ через квадратні дужки dict[key] ризикований, оскільки відсутність ключа призводить до аварійної зупинки програми з помилкою KeyError.

### Безпечне читання за допомогою методу .get()
Метод dict.get(key, default=None) дозволяє безпечно зчитувати значення:
```python
country = user_profile.get("country", "Україна")
```
- Якщо ключ знайдено — метод повертає його значення.
- Якщо ключа немає у словнику — метод повертає значення за замовчуванням (у нашому прикладі 'Україна'), не викидаючи жодних помилок!
- Якщо другий аргумент не вказано, метод поверне None.

### Видалення ключів зі словника
1. .pop(key, [default]) — видаляє ключ і повертає його значення. Якщо ключа немає і default не вказано — викидає KeyError.
2. del dict[key] — оператор для видалення пари за ключем.
3. .clear() — повністю очищає всі пари ключ-значення у словнику.""",
                "code_example": """# Дані запиту з відсутніми необов'язковими параметрами
request_headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer token_xyz"
}

# Безпечне читання необов'язкового заголовка з fallback-значенням
client_lang = request_headers.get("Accept-Language", "uk-UA")
print("Мова клієнта (за замовчуванням):", client_lang)

# Видалення конфіденційного заголовка перед логуванням
auth_token = request_headers.pop("Authorization", None)
print("Вилучений токен:", auth_token)
print("Безпечні заголовки для логу:", request_headers)""",
                "micro_task": {
                    "prompt": "Дано словник параметрів: payload = {'service': 'auth', 'timeout': 30}. За допомогою методу .get() безпечно зчитайте значення ключа 'retry_limit', вказавши значення за замовчуванням 3, і збережіть його у змінну max_retries. Потім за допомогою методу .pop() видаліть ключ 'timeout' і збережіть його значення у змінну timeout_val. Виведіть max_retries та timeout_val через кому.",
                    "starter_code": """payload = {'service': 'auth', 'timeout': 30}

# 1. Зчитайте 'retry_limit' через .get() зі значенням за замовчуванням 3
# 2. Видаліть 'timeout' через .pop()
# 3. Виведіть max_retries, timeout_val
""",
                    "test_code": """assert 'max_retries' in locals(), "Створіть змінну max_retries"
assert max_retries == 3, f"Очікувалося max_retries == 3, отримано {max_retries}"
assert 'timeout_val' in locals(), "Створіть змінну timeout_val"
assert timeout_val == 30, f"Очікувалося timeout_val == 30, отримано {timeout_val}"
assert 'timeout' not in payload, "Ключ 'timeout' мав бути видалений зі словника payload"
""",
                    "solution_code": """payload = {'service': 'auth', 'timeout': 30}

max_retries = payload.get("retry_limit", 3)
timeout_val = payload.pop("timeout")

print(max_retries, timeout_val, sep=", ")
""",
                    "solution_explanation": "Метод .get('retry_limit', 3) повертає дефолтне значення 3, оскільки ключа немає, а .pop('timeout') видаляє та повертає 30.",
                    "acceptance_criteria": [
                        "Використано payload.get('retry_limit', 3)",
                        "Використано payload.pop('timeout')",
                        "Створено змінні max_retries та timeout_val",
                        "Виведено значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть max_retries = payload.get('retry_limit', 3) та timeout_val = payload.pop('timeout')."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(max_retries, timeout_val, sep=', ')."
                        }
                    ]
                }
            },
            {
                "title": "Ітерація по словниках: .keys(), .values(), .items()",
                "content": """Для обробки словників за допомогою циклу for існують три спеціальні методи:

### Три методи обходу словника
1. dict.keys() — повертає всі ключі словника (це ж відбувається за замовчуванням при звичайному `for k in dict:`).
2. dict.values() — повертає всі значення словника.
3. dict.items() — повертає пари (ключ, значення) у вигляді кортежів. Це найпопулярніший та найзручніший спосіб ітерації.

### Розпакування у циклі for
Метод .items() дозволяє розпаковувати пару ключ-значення безпосередньо в заголовку циклу for:
```python
for key, value in dictionary.items():
    print(f"Ключ: {key}, Значення: {value}")
```
Це робить код дуже компактним, швидким і зрозумілим.""",
                "code_example": """# Статистика статус-кодів відповідей сервісу
status_counts = {
    "200_OK": 1450,
    "404_NOT_FOUND": 32,
    "500_SERVER_ERROR": 5
}

# Обчислення загальної кількості запитів через .values()
total_requests = sum(status_counts.values())
print("Всього запитів зафіксовано:", total_requests)

# Детальний розбір статистики через .items()
print("Звіт по кодах відповіді:")
for status, count in status_counts.items():
    percent = (count / total_requests) * 100
    print(f" - {status}: {count} запитів ({percent:.1f}%)")""",
                "micro_task": {
                    "prompt": "Дано словник цін товарів: prices = {'bread': 25, 'milk': 40, 'coffee': 150}. Створіть змінну total_price = 0. За допомогою циклу for key, val in prices.items() додайте вартість кожного товару до total_price. Після завершення циклу виведіть total_price у консоль (має вийти 215).",
                    "starter_code": """prices = {'bread': 25, 'milk': 40, 'coffee': 150}
total_price = 0

# Напишіть цикл for з prices.items() для підсумовування цін:
# Виведіть total_price:
""",
                    "test_code": """assert 'total_price' in locals(), "Створіть змінну total_price"
assert total_price == 215, f"Очікувалося 215, отримано {total_price}"
""",
                    "solution_code": """prices = {'bread': 25, 'milk': 40, 'coffee': 150}
total_price = 0

for product, price in prices.items():
    total_price += price

print(total_price)
""",
                    "solution_explanation": "Метод .items() на кожному кроці видає пару з назви товару та його ціни. Ціна додається до total_price, даючи 25 + 40 + 150 = 215.",
                    "acceptance_criteria": [
                        "Використано цикл for з prices.items()",
                        "Створено змінну total_price зі значенням 215",
                        "Виведено total_price у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть цикл: for item, price in prices.items(): total_price += price."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(total_price)."
                        }
                    ]
                }
            },
            {
                "title": "Множини (set): унікальність та операції над множинами",
                "content": """Множина (set) у Python — це незмінна колекція УНІКАЛЬНИХ елементів. Якщо додати в множину один і той самий елемент кілька разів, він збережеться лише один раз.

### Створення множин
Множини створюються за допомогою фігурних дужок {item1, item2} або функції set(iterable):
```python
unique_tags = {"python", "fastapi", "docker"}
empty_set = set()  # Увага: {} створює порожній словник, а не множину!
```

### Дедуплікація списків
Найпростіший спосіб прибрати повторювані елементи зі списку — це перетворити його на множину:
`unique_items = list(set(items_with_duplicates))`

### Математичні операції над множинами
Множини підтримують швидкі операції:
1. Об'єднання (union, оператор |): елементи, присутні хоча б в одній множині.
2. Перетин (intersection, оператор &): елементи, присутні в ОБИДВОХ множинах одночасно.
3. Різниця (difference, оператор -): елементи першої множини, яких немає у другій.
4. Швидка перевірка належності (in): операція `item in my_set` виконується за O(1) часу.""",
                "code_example": """# Права доступу користувача та необхідні права для роута API
user_permissions = {"read_posts", "create_comment"}
admin_permissions = {"read_posts", "create_comment", "delete_post", "ban_user"}

# Перетин (&) — спільні права
common_rights = user_permissions & admin_permissions
print("Спільні права:", common_rights)

# Різниця (-) — яких прав адміністратора бракує користувачеві
missing_rights = admin_permissions - user_permissions
print("Бракує прав доступу:", missing_rights)

# Дедуплікація списку IP-адрес відвідувачів
raw_ips = ["192.168.1.1", "10.0.0.1", "192.168.1.1", "172.16.0.1"]
unique_ips = set(raw_ips)
print("Унікальних відвідувачів:", len(unique_ips))""",
                "micro_task": {
                    "prompt": "Дано дві множини ролей: required_roles = {'admin', 'auditor'} та user_roles = {'user', 'auditor'}. Знайдіть перетин цих двох множин (user_roles & required_roles) і збережіть результат у змінну granted_roles. Перевірте, чи є 'auditor' у granted_roles (is_auditor_granted = 'auditor' in granted_roles). Виведіть is_auditor_granted у консоль (має бути True).",
                    "starter_code": """required_roles = {'admin', 'auditor'}
user_roles = {'user', 'auditor'}

# 1. Знайдіть перетин granted_roles за допомогою оператора &
# 2. Створіть is_auditor_granted через 'auditor' in granted_roles
# 3. Виведіть is_auditor_granted
""",
                    "test_code": """assert 'granted_roles' in locals(), "Створіть змінну granted_roles"
assert granted_roles == {'auditor'}, f"Очікувалося {{'auditor'}}, отримано {granted_roles}"
assert 'is_auditor_granted' in locals(), "Створіть змінну is_auditor_granted"
assert is_auditor_granted is True, "is_auditor_granted має бути True"
""",
                    "solution_code": """required_roles = {'admin', 'auditor'}
user_roles = {'user', 'auditor'}

granted_roles = user_roles & required_roles
is_auditor_granted = 'auditor' in granted_roles
print(is_auditor_granted)
""",
                    "solution_explanation": "Оператор перетину & залишає лише спільний елемент 'auditor'. Оператор in підтверджує присутність цієї ролі.",
                    "acceptance_criteria": [
                        "Використано оператор & для перетину",
                        "Створено granted_roles",
                        "Створено is_auditor_granted зі значенням True",
                        "Виведено is_auditor_granted у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть granted_roles = user_roles & required_roles, далі is_auditor_granted = 'auditor' in granted_roles."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(is_auditor_granted)."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-7",
        "node_id": "python-core",
        "title": "Функції та обробка помилок: def, return, try/except",
        "outcome": "Опануєте створення функцій за допомогою def, повернення значень через return, роботу з параметрами за замовчуванням, уникнення пастки змінних дефолтних аргументів, області видимості (LEGB) та обробку виняткових ситуацій за допомогою try / except.",
        "sequence": 7,
        "steps": [
            {
                "title": "Оголошення функцій (def) та повернення результатів (return)",
                "content": """Функція — це іменований блок коду, який можна викликати багаторазово з різними вхідними даними. Функції дозволяють дотримуватися принципу DRY (Don't Repeat Yourself — не повторюй себе) та розбивати складні завдання на прості кроки.

### Синтаксис функції
Функція створюється за допомогою ключового слова def:
```python
def назва_функції(параметр_1, параметр_2):
    # тіло функції
    return результат
```

### Різниця між print() та return
- print() лише виводить текст на екран у консоль для розробника. Цей текст не можна зберегти у змінну або передати в інший розрахунок.
- return завершує роботу функції та повертає результат тому, хто її викликав. Отримане значення можна зберегти у змінну, додати до іншого числа тощо.
- Якщо у функції немає інструкції return або написано просто return без значення, функція повертає None.""",
                "code_example": """# Функція розрахунку ціни зі знижкою
def calculate_discounted_price(original_price, discount_percent):
    discount_amount = original_price * (discount_percent / 100)
    final_price = original_price - discount_amount
    return final_price

# Виклик функції та збереження результату
book_price = calculate_discounted_price(500, 10)
laptop_price = calculate_discounted_price(25000, 5)

print("Ціна книги зі знижкою:", book_price)
print("Ціна ноутбука зі знижкою:", laptop_price)""",
                "micro_task": {
                    "prompt": "Напишіть функцію build_database_url(host, port, db_name), яка приймає три параметри і повертає рядок підключення у форматі: f'postgresql://{host}:{port}/{db_name}'. Викличте цю функцію з аргументами 'localhost', 5432, 'shop_db', збережіть результат у змінну db_url та виведіть db_url у консоль.",
                    "starter_code": """# Оголосіть функцію build_database_url(host, port, db_name)
# Викличте її з 'localhost', 5432, 'shop_db'
# Збережіть у db_url та виведіть
""",
                    "test_code": """assert 'build_database_url' in locals(), "Оголосіть функцію build_database_url"
test_res = build_database_url('127.0.0.1', 5433, 'test_db')
assert test_res == 'postgresql://127.0.0.1:5433/test_db', f"Очікувався інший формат: {test_res}"
assert 'db_url' in locals(), "Створіть змінну db_url"
assert db_url == 'postgresql://localhost:5432/shop_db', f"Очікувалося 'postgresql://localhost:5432/shop_db', отримано '{db_url}'"
""",
                    "solution_code": """def build_database_url(host, port, db_name):
    return f"postgresql://{host}:{port}/{db_name}"

db_url = build_database_url("localhost", 5432, "shop_db")
print(db_url)
""",
                    "solution_explanation": "Функція приймає три аргументи та повертає форматований f-рядок URL підключення. Результат виклику зберігається у змінну db_url.",
                    "acceptance_criteria": [
                        "Оголошено функцію build_database_url з 3 параметрами",
                        "Функція повертає рядок через return",
                        "Створено змінну db_url",
                        "Виведено db_url у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def build_database_url(host, port, db_name): return f'postgresql://{host}:{port}/{db_name}'."
                        },
                        {
                            "level": 2,
                            "content": "Потім викличте db_url = build_database_url('localhost', 5432, 'shop_db') та print(db_url)."
                        }
                    ]
                }
            },
            {
                "title": "Параметри за замовчуванням та пастка змінних значень",
                "content": """Функції можуть мати необов'язкові параметри зі значеннями за замовчуванням:
```python
def make_request(url, timeout=30):
    pass
```
Якщо при виклику передати лише url, параметр timeout автоматично прийме значення 30.
Важливе правило: усі параметри зі значеннями за замовчуванням повинні обов'язково йти після обов'язкових параметрів!

### Небезпечна пастка: змінні аргументи за замовчуванням
Найвідоміша пастка в Python для початківців — це використання змінного типу (наприклад, списку [] або словника {}) як значення за замовчуванням:
```python
# АНТИПАТТЕРН: список створюється один раз при завантаженні функції!
def append_log(event, log_list=[]):
    log_list.append(event)
    return log_list
```
У цьому випадку один і той самий список у пам'яті буде використовуватися між різними викликами функції, змішуючи дані різних користувачів!

### Правильний ідіоматичний підхід (None Sentinel)
Завжди використовуйте None як значення за замовчуванням для змінних об'єктів:
```python
def append_log(event, log_list=None):
    if log_list is None:
        log_list = []  # Створюємо НОВИЙ список для кожного окремого виклику
    log_list.append(event)
    return log_list
```""",
                "code_example": """# Безпечна функція додавання міток до логу
def create_event(name, tags=None):
    if tags is None:
        tags = []
    tags.append(name)
    return tags

# Кожен виклик створює власний незалежний список
user_events = create_event("login")
system_events = create_event("boot")

print("Події користувача:", user_events)  # ['login']
print("Події системи:", system_events)      # ['boot'] - не змішується з попереднім!""",
                "micro_task": {
                    "prompt": "Напишіть функцію add_permission(role, permissions_list=None), яка безпечно додає permissions_list. Якщо permissions_list is None, створіть новий порожній список всередині функції. Додайте передану роль role до списку через .append(role) та поверніть цей список через return. Протестуйте функцію: викличте admin_perms = add_permission('admin'), а потім guest_perms = add_permission('guest'). Виведіть len(guest_perms) у консоль (має дорівнювати 1, а не 2!).",
                    "starter_code": """# Оголосіть безпечну функцію add_permission(role, permissions_list=None)
# Викличте admin_perms = add_permission('admin')
# Викличте guest_perms = add_permission('guest')
# Виведіть len(guest_perms)
""",
                    "test_code": """assert 'add_permission' in locals(), "Оголосіть функцію add_permission"
p1 = add_permission('read')
p2 = add_permission('write')
assert p1 == ['read'], f"Помилка ізоляції списків: {p1}"
assert p2 == ['write'], f"Помилка ізоляції списків: {p2}"
assert 'admin_perms' in locals() and admin_perms == ['admin']
assert 'guest_perms' in locals() and guest_perms == ['guest']
""",
                    "solution_code": """def add_permission(role, permissions_list=None):
    if permissions_list is None:
        permissions_list = []
    permissions_list.append(role)
    return permissions_list

admin_perms = add_permission("admin")
guest_perms = add_permission("guest")

print(len(guest_perms))
""",
                    "solution_explanation": "Перевірка if permissions_list is None: permissions_list = [] гарантує створення нового ізольованого списку для кожного виклику.",
                    "acceptance_criteria": [
                        "Функція використовує permissions_list=None",
                        "Створено admin_perms та guest_perms",
                        "Списки повністю ізольовані один від одного",
                        "Виведено len(guest_perms) рівне 1"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі функції почніть з if permissions_list is None: permissions_list = []. Потім permissions_list.append(role), return permissions_list."
                        },
                        {
                            "level": 2,
                            "content": "Потім створіть змінні admin_perms, guest_perms та виведіть print(len(guest_perms))."
                        }
                    ]
                }
            },
            {
                "title": "Області видимості змінних (LEGB)",
                "content": """Область видимості (scope) визначає, в яких частинах програми доступна та чи інша змінна.

### Правило LEGB
Коли Python зустрічає назву змінної, він шукає її строго в такому порядку:
1. L (Local) — локальні змінні, оголошені всередині поточної функції. Вони існують лише під час виконання цієї функції та автоматично знищуються після її завершення.
2. E (Enclosing) — змінні зовнішньої (огортаючої) функції, якщо функції вкладені одна в іншу.
3. G (Global) — змінні модуля найвищого рівня (оголошені поза всіма функціями).
4. B (Built-in) — вбудовані назви мови Python (len, print, range, int, sum тощо).

### Локальні змінні не доступні ззовні
Якщо створити змінну всередині функції:
```python
def process_data():
    local_secret = 42
```
Спроба звернутися до `print(local_secret)` ззовні функції викличе помилку NameError.

### Чисті функції (Pure Functions)
Найкраща інженерна практика в бекенді — писати функції, які приймають усі потрібні дані через параметри і повертають результат через return, не використовуючи і не змінюючи глобальні змінні. Це робить код передбачуваним і простим для тестування.""",
                "code_example": """# Глобальна константа рівня модуля
DEFAULT_CURRENCY = "UAH"

def format_price(amount):
    # Локальна змінна formatted_str існує лише тут
    formatted_str = f"{amount:.2f} {DEFAULT_CURRENCY}"
    return formatted_str

# Виклик функції
result_price = format_price(199.9)
print(result_price)
# print(formatted_str)  # Викликало б NameError: name 'formatted_str' is not defined""",
                "micro_task": {
                    "prompt": "Оголосіть глобальну змінну SERVICE_ENV = 'staging'. Напишіть функцію get_service_status(service_name), яка використовує глобальну константу SERVICE_ENV та повертає f-рядок у форматі: f'[{SERVICE_ENV}] {service_name}: ACTIVE'. Викличте функцію для сервісу 'payment-gateway', збережіть результат у змінну current_status та виведіть current_status у консоль.",
                    "starter_code": """SERVICE_ENV = 'staging'

# Оголосіть функцію get_service_status(service_name)
# Викличте її для 'payment-gateway'
# Збережіть у current_status та виведіть
""",
                    "test_code": """assert 'SERVICE_ENV' in locals(), "Оголосіть SERVICE_ENV"
assert 'get_service_status' in locals(), "Оголосіть get_service_status"
res = get_service_status('auth')
assert res == '[staging] auth: ACTIVE', f"Очікувався інший результат: {res}"
assert current_status == '[staging] payment-gateway: ACTIVE', f"Невірне значення current_status: {current_status}"
""",
                    "solution_code": """SERVICE_ENV = "staging"

def get_service_status(service_name):
    return f"[{SERVICE_ENV}] {service_name}: ACTIVE"

current_status = get_service_status("payment-gateway")
print(current_status)
""",
                    "solution_explanation": "Функція звертається до змінної SERVICE_ENV з глобальної області видимості модуля (Global Scope) та повертає відформатований рядок статусу.",
                    "acceptance_criteria": [
                        "Створено SERVICE_ENV = 'staging'",
                        "Оголошено функцію get_service_status",
                        "Створено current_status зі значенням '[staging] payment-gateway: ACTIVE'",
                        "Виведено current_status у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def get_service_status(service_name): return f'[{SERVICE_ENV}] {service_name}: ACTIVE'."
                        },
                        {
                            "level": 2,
                            "content": "Потім current_status = get_service_status('payment-gateway') та print(current_status)."
                        }
                    ]
                }
            },
            {
                "title": "Обробка помилок та винятків: try, except, finally",
                "content": """Виняток (Exception) — це нештатна ситуація або помилка під час виконання програми (наприклад, ділення на нуль, некоректне перетворення типу чи звернення до неіснуючого ключа). Якщо виняток не перехопити, сервер зупиняє роботу аварійно (крашиться).

### Блоки try / except
Конструкція try / except дозволяє перехоплювати помилки та продовжувати стабільну роботу сервера:
```python
try:
    # код, який може викликати помилку
    result = int("не число")
except ValueError as error:
    # код, який рятує ситуацію при виникненні конкретної помилки ValueError
    result = 0
```

### Правила безпечної обробки
1. Завжди вказуйте конкретний тип помилки (ValueError, KeyError, ZeroDivisionError).
2. Ніколи не використовуйте порожній блок `except:` або `except Exception: pass` — це маскує критичні баги та унеможливлює діагностику проблем.
3. Блок finally — необов'язковий блок, який виконується ЗАВЖДИ (незалежно від того, сталася помилка чи все пройшло успішно). У ньому зазвичай закривають з'єднання з файлами чи базою даних.
4. Інструкція raise дозволяє викликати виняток самостійно: `raise ValueError("Неприпустиме значення")`.""",
                "code_example": """# Безпечний розрахунок середнього чека
def calculate_average_order(total_amount, orders_count):
    try:
        avg_order = total_amount / orders_count
        return avg_order
    except ZeroDivisionError:
        # Безпечна обробка випадку, коли замовлень ще не було (orders_count = 0)
        return 0.0

print("Середній чек (1000 грн / 4 зам.):", calculate_average_order(1000, 4))
print("Середній чек (0 зам.):", calculate_average_order(0, 0))""",
                "micro_task": {
                    "prompt": "Напишіть функцію safe_convert_port(raw_port, default_port=8080), яка намагається перетворити raw_port на ціле число за допомогою int(raw_port) всередині блоку try. Якщо виникає помилка ValueError, перехопіть її у блоці except ValueError та поверніть default_port. Протестуйте функцію: викличте valid_port = safe_convert_port('9000') та invalid_port = safe_convert_port('invalid_port'). Виведіть valid_port та invalid_port через кому.",
                    "starter_code": """# Оголосіть safe_convert_port(raw_port, default_port=8080) з блоком try / except ValueError
# Отримайте valid_port та invalid_port
# Виведіть їх через кому
""",
                    "test_code": """assert 'safe_convert_port' in locals(), "Оголосіть safe_convert_port"
assert safe_convert_port('3000') == 3000, "safe_convert_port('3000') має повернути 3000"
assert safe_convert_port('abc') == 8080, "safe_convert_port('abc') має повернути 8080"
assert safe_convert_port('abc', 5000) == 5000, "safe_convert_port('abc', 5000) має повернути 5000"
assert valid_port == 9000
assert invalid_port == 8080
""",
                    "solution_code": """def safe_convert_port(raw_port, default_port=8080):
    try:
        return int(raw_port)
    except ValueError:
        return default_port

valid_port = safe_convert_port("9000")
invalid_port = safe_convert_port("invalid_port")

print(valid_port, invalid_port, sep=", ")
""",
                    "solution_explanation": "Блок try намагається перетворити рядок у число. Коли рядок містить некоректні символи, перехоплюється ValueError і повертається резервний порт за замовчуванням.",
                    "acceptance_criteria": [
                        "Створено safe_convert_port з try/except ValueError",
                        "valid_port дорівнює 9000",
                        "invalid_port дорівнює 8080",
                        "Виведено результати через кому"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі функції напишіть: try: return int(raw_port) except ValueError: return default_port."
                        },
                        {
                            "level": 2,
                            "content": "Потім створіть valid_port = safe_convert_port('9000'), invalid_port = safe_convert_port('invalid_port') та викличте print(valid_port, invalid_port, sep=', ')."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-8",
        "node_id": "python-core",
        "title": "Просунуті функції: аргументи, замикання, декоратори та генератори",
        "outcome": "Опануєте роботу з динамічними аргументами (*args, **kwargs), функції першого класу та замикання (closures), створення декораторів з functools.wraps та створення генераторів з yield для оптимізації пам'яті.",
        "sequence": 8,
        "steps": [
            {
                "title": "Гнучкі аргументи функцій: *args та **kwargs",
                "content": """У реальних бекенд-фреймворках (FastAPI, Django, SQLAlchemy) функції часто приймають довільну кількість вхідних аргументів.

### Позиційні аргументи: *args
Символ зірочки (*) перед назвою параметра вказує Python зібрати всі зайві позиційні аргументи у незмінний кортеж (tuple) з назвою args:
```python
def calculate_sum(*args):
    # args — це кортеж із переданих чисел
    return sum(args)
```
Тепер функцію можна викликати з будь-якою кількістю чисел: calculate_sum(1, 2) або calculate_sum(10, 20, 30, 40).

### Іменовані аргументи: **kwargs
Подвійна зірочка (**) вказує зібрати всі передані іменовані аргументи (key=value) у словник (dict) з назвою kwargs (keyword arguments):
```python
def log_event(event_name, **kwargs):
    # kwargs — це словник із додатковими полями
    print("Подія:", event_name, "Параметри:", kwargs)
```

### Порядок параметрів у функції
Якщо функція використовує різні типи параметрів, вони повинні оголошуватися у строгому порядку:
1. Звичайні обов'язкові параметри.
2. *args.
3. Параметри зі значеннями за замовчуванням.
4. **kwargs.""",
                "code_example": """# Універсальний логер для сервісу
def create_audit_record(action, *tags, **metadata):
    record = {
        "action": action,
        "tags": list(tags),
        "metadata": metadata
    }
    return record

# Виклик з довільною кількістю тегів та іменованих метаданих
entry = create_audit_record(
    "USER_SIGNUP",
    "auth", "security", "onboarding",
    user_id=1402,
    ip_address="192.168.1.50"
)

print("Згенерований запис аудиту:", entry)""",
                "micro_task": {
                    "prompt": "Напишіть функцію build_query_string(base_url, **params), яка приймає базовий URL base_url та довільну кількість іменованих параметрів params. Якщо params порожній, поверніть base_url. Інакше сформуйте список пар у форматі f'{key}={val}', з'єднайте їх через '&' та поверніть f'{base_url}?{query}'. Протестуйте: url = build_query_string('https://api.site.com/users', limit=10, role='admin'). Виведіть url у консоль.",
                    "starter_code": """# Оголосіть build_query_string(base_url, **params)
# Викличте з 'https://api.site.com/users', limit=10, role='admin'
# Виведіть результат
""",
                    "test_code": """assert 'build_query_string' in locals(), "Оголосіть build_query_string"
u1 = build_query_string('https://api.com')
assert u1 == 'https://api.com', f"Очікувався базовий url, отримано {u1}"
u2 = build_query_string('https://api.com/items', sort='price')
assert u2 == 'https://api.com/items?sort=price', f"Невірний url: {u2}"
assert 'limit=10' in url and 'role=admin' in url
assert url.startswith('https://api.site.com/users?')
""",
                    "solution_code": """def build_query_string(base_url, **params):
    if not params:
        return base_url
    param_pairs = []
    for k, v in params.items():
        param_pairs.append(f"{k}={v}")
    query = "&".join(param_pairs)
    return f"{base_url}?{query}"

url = build_query_string("https://api.site.com/users", limit=10, role="admin")
print(url)
""",
                    "solution_explanation": "Метод params.items() перебирає іменовані аргументи, формуючи пари key=value, які з'єднуються знаком & через .join().",
                    "acceptance_criteria": [
                        "Функція приймає base_url та **params",
                        "Повертає рядок із query параметрами",
                        "Створено змінну url",
                        "Виведено url у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Перевірте if not params: return base_url. Далі створіть список pairs = [f'{k}={v}' for k, v in params.items()] або через цикл for, з'єднайте '&'.join(pairs) і поверніть f'{base_url}?{query}'."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом url = build_query_string('https://api.site.com/users', limit=10, role='admin') та print(url)."
                        }
                    ]
                }
            },
            {
                "title": "Функції як об'єкти першого класу та замикання (Closures)",
                "content": """У Python функції є об'єктами першого класу (First-Class Citizens). Це означає, що функцію можна зберегти у змінну, передати як аргумент в іншу функцію або повернути як результат роботи іншої функції.

### Замикання (Closure)
Замикання виникає тоді, коли внутрішня (вкладена) функція звертається до змінних із зовнішньої функції, і зовнішня функція повертає внутрішню функцію як об'єкт:
```python
def make_multiplier(factor):
    def multiplier(number):
        return number * factor  # 'factor' запам'ятовується навіть після завершення make_multiplier
    return multiplier
```
Внутрішня функція «замикає» в собі стан зовнішніх змінних на момент створення.

### Застосування у бекенді
Замикання використовуються для створення конфігурованих фабрик функцій (наприклад, генераторів префіксних логерів, валідаторів з попередньо налаштованими обмеженнями) та слугують фундаментом для розуміння декораторів.""",
                "code_example": """# Фабрика логерів із фіксованим префіксом сервісу
def create_logger(service_name):
    def log(message):
        return f"[{service_name.upper()}] {message}"
    return log

# Створення двох незалежних логерів
auth_log = create_logger("auth_service")
payment_log = create_logger("billing")

print(auth_log("Користувач увійшов у систему"))
print(payment_log("Транзакцію на 500 грн підтверджено"))""",
                "micro_task": {
                    "prompt": "Напишіть функцію-фабрику create_discount_calculator(discount_percent), яка повертає внутрішню функцію apply_discount(price). Внутрішня функція розраховує та повертає ціну зі знижкою: price * (1 - discount_percent / 100). Створіть калькулятор з 20% знижкою: ten_percent_calc = create_discount_calculator(20). Розрахуйте ціну для товару вартістю 1000: final_price = ten_percent_calc(1000). Виведіть final_price у консоль (має дорівнювати 800.0).",
                    "starter_code": """# Оголосіть create_discount_calculator(discount_percent)
# Створіть калькулятор зі знижкою 20%
# Обчисліть final_price для 1000
# Виведіть final_price
""",
                    "test_code": """assert 'create_discount_calculator' in locals(), "Оголосіть create_discount_calculator"
calc15 = create_discount_calculator(15)
assert calc15(200) == 170.0, f"Очікувалося 170.0, отримано {calc15(200)}"
assert final_price == 800.0, f"Очікувалося 800.0, отримано {final_price}"
""",
                    "solution_code": """def create_discount_calculator(discount_percent):
    def apply_discount(price):
        return price * (1 - discount_percent / 100)
    return apply_discount

ten_percent_calc = create_discount_calculator(20)
final_price = ten_percent_calc(1000)
print(final_price)
""",
                    "solution_explanation": "Внутрішня функція apply_discount замикає значення discount_percent=20. При виклику з price=1000 повертається 1000 * 0.8 = 800.0.",
                    "acceptance_criteria": [
                        "Створено функцію-фабрику з замиканням",
                        "Розраховано final_price для 1000 зі знижкою 20%",
                        "Виведено 800.0 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі create_discount_calculator оголосіть def apply_discount(price): return price * (1 - discount_percent / 100), а в кінці return apply_discount."
                        },
                        {
                            "level": 2,
                            "content": "Викличте ten_percent_calc = create_discount_calculator(20), потім final_price = ten_percent_calc(1000) та print(final_price)."
                        }
                    ]
                }
            },
            {
                "title": "Декоратори функцій та синтаксис @",
                "content": """Декоратор — це функція, яка приймає іншу функцію як аргумент, додає до неї додаткову поведінку (наприклад, логування, аутентифікацію чи вимірювання часу) та повертає оновлену функцію назад без зміни початкового вихідного коду самої функції.

### Синтаксис @ (Pie Syntax)
Конструкція:
```python
@my_decorator
def my_function():
    pass
```
є абсолютно еквівалентною прямому виклику:
`my_function = my_decorator(my_function)`

### Збереження метаданих через functools.wraps
Коли ви огортаєте функцію у wrapper, її оригінальне ім'я (__name__) та документація (__doc__) замінюються на ім'я wrapper.
Щоб запобігти цьому, стандартна бібліотека надає декоратор @functools.wraps, який копіює всі вихідні метадані оригінальної функції.

### Шаблон створення декоратора
```python
import functools

def standard_decorator(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        # 1. Дії ДО виклику функції
        result = func(*args, **kwargs)
        # 2. Дії ПІСЛЯ виклику функції
        return result
    return wrapper
```""",
                "code_example": """import functools

# Декоратор для логування викликів функцій
def log_execution(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        print(f"Початок виконання функції '{func.__name__}'...")
        result = func(*args, **kwargs)
        print(f"Функцію '{func.__name__}' успішно завершено.")
        return result
    return wrapper

@log_execution
def process_payment(amount, account_id):
    return f"Оплата на суму {amount} грн для акаунта {account_id} проведена"

status = process_payment(1500, "ACC-992")
print("Результат:", status)""",
                "micro_task": {
                    "prompt": "Створіть декоратор add_prefix_decorator(func), який огортає функцію, що повертає рядок, та додає перед повернутим результатом префікс '[SECURE] '. Обов'язково використайте functools.wraps(func). Задекоруйте функцію get_token(), яка повертає 'secret_token_123'. Викличте get_token(), збережіть результат у змінну secured_token та виведіть її в консоль (має бути '[SECURE] secret_token_123').",
                    "starter_code": """import functools

# 1. Створіть декоратор add_prefix_decorator(func)
# 2. Задекоруйте get_token()
# 3. Збережіть результат у secured_token та виведіть
""",
                    "test_code": """assert 'add_prefix_decorator' in locals(), "Створіть декоратор add_prefix_decorator"
assert 'get_token' in locals(), "Оголосіть get_token"
assert secured_token == '[SECURE] secret_token_123', f"Очікувалося '[SECURE] secret_token_123', отримано '{secured_token}'"
assert get_token.__name__ == 'get_token', "Метадані функції мають зберігатися через @functools.wraps"
""",
                    "solution_code": """import functools

def add_prefix_decorator(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        original_result = func(*args, **kwargs)
        return f"[SECURE] {original_result}"
    return wrapper

@add_prefix_decorator
def get_token():
    return "secret_token_123"

secured_token = get_token()
print(secured_token)
""",
                    "solution_explanation": "Декоратор перехоплює повернене значення оригінальної функції та додає до нього префікс '[SECURE] ', зберігаючи ім'я функції завдяки @functools.wraps.",
                    "acceptance_criteria": [
                        "Створено декоратор з @functools.wraps",
                        "Задекоровано функцію get_token",
                        "secured_token дорівнює '[SECURE] secret_token_123'",
                        "Збережено оригінальне ім'я get_token.__name__"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У wrapper викличте res = func(*args, **kwargs) і поверніть f'[SECURE] {res}'."
                        },
                        {
                            "level": 2,
                            "content": "Задекоруйте @add_prefix_decorator def get_token(): return 'secret_token_123', викличте secured_token = get_token() та print(secured_token)."
                        }
                    ]
                }
            },
            {
                "title": "Генератори та ліниві обчислення з yield",
                "content": """Коли бекенд працює з великими обсягами даних (наприклад, файл логів на 10 ГБ або таблиця на 1 000 000 рядків з бази даних), спроба завантажити всі дані у звичайний список list призведе до помилки Out of Memory (OOM) та падіння сервера.

### Ключове слово yield
Генератор — це спеціальна функція, яка повертає ітератор і віддає елементи «ліниво» (по одному на вимогу) за допомогою ключового слова yield:
```python
def count_up_to(limit):
    count = 1
    while count <= limit:
        yield count  # Заморожує стан функції і віддає поточне значення
        count += 1
```
Коли інтерпретатор зустрічає yield, він не закриває функцію, а заморожує її поточний стан і локальні змінні. При наступному запиті елемента виконання відновлюється з тієї самої точки!

### Переваги генераторів
1. Економія пам'яті O(1): генератор зберігає в пам'яті лише один поточний елемент, незалежно від загальної кількості даних.
2. Нескінченні потоки: генератори можуть генерувати нескінченні послідовності (наприклад, безперервний потік id подій).
3. Швидкий старт: генератор починає видавати перші дані миттєво, не чекаючи завершення всієї обробки.""",
                "code_example": """# Генератор пакетів ідентифікаторів (batching)
def id_batch_generator(total_count, batch_size):
    current = 1
    while current <= total_count:
        batch = list(range(current, min(current + batch_size, total_count + 1)))
        yield batch
        current += batch_size

# Послідовна обробка великої кількості записів без перевантаження RAM
print("Генерація пакетів для обробки:")
for batch in id_batch_generator(10, 3):
    print("Отримано пакет для відправки:", batch)""",
                "micro_task": {
                    "prompt": "Напишіть функцію-генератор even_numbers_generator(limit), яка за допомогою циклу for number in range(2, limit + 1, 2) віддає парні числа по одному за допомогою yield. За допомогою list(even_numbers_generator(10)) збережіть згенеровані числа у список generated_list та виведіть generated_list у консоль (має бути [2, 4, 6, 8, 10]).",
                    "starter_code": """# Оголосіть генератор even_numbers_generator(limit) з yield
# Створіть generated_list через list(even_numbers_generator(10))
# Виведіть generated_list
""",
                    "test_code": """assert 'even_numbers_generator' in locals(), "Оголосіть even_numbers_generator"
import inspect
assert inspect.isgeneratorfunction(even_numbers_generator), "even_numbers_generator має бути функцією-генератором з yield"
assert generated_list == [2, 4, 6, 8, 10], f"Очікувалося [2, 4, 6, 8, 10], отримано {generated_list}"
""",
                    "solution_code": """def even_numbers_generator(limit):
    for number in range(2, limit + 1, 2):
        yield number

generated_list = list(even_numbers_generator(10))
print(generated_list)
""",
                    "solution_explanation": "Ключове слово yield перетворює функцію на генератор, який послідовно видає парні числа без виділення пам'яті під весь список одночасно.",
                    "acceptance_criteria": [
                        "Створено функцію-генератор з yield",
                        "generated_list містить [2, 4, 6, 8, 10]",
                        "Виведено generated_list у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def even_numbers_generator(limit): for number in range(2, limit + 1, 2): yield number."
                        },
                        {
                            "level": 2,
                            "content": "Потім створіть generated_list = list(even_numbers_generator(10)) та print(generated_list)."
                        }
                    ]
                }
            }
        ]
    }
]
