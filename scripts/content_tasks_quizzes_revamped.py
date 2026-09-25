"""
Tasks, Quizzes, Interview Questions, and Reinforcement Tasks for Python Core (19 lessons).
Every task has:
- target_lesson_id matching lesson-python-core-1 .. 19
- Strict pedagogical constraint: Task N uses only material from lessons 1..N.
- Zero emojis.
"""

TASKS = [
    {
        "id": "py-task-calculator",
        "title": "Розрахунок вартості замовлення з податками та знижкою",
        "target_lesson_id": "lesson-python-core-1",
        "brief": """У системі електронної комерції надходять параметри замовлення клієнта.
Початкові дані вже збережені у змінних:
- item_price = 120.0 (вартість однієї одиниці товару)
- quantity = 3 (кількість одиниць товару)
- discount_percent = 10 (відсоток знижки на замовлення)
- tax_rate = 0.20 (ставка ПДВ: 20%)

Ваше завдання:
1. Розрахуйте проміжну вартість товарів subtotal як ціну помножити на кількість.
2. Розрахуйте суму знижки discount_amount як subtotal помножити на (discount_percent / 100).
3. Розрахуйте оподатковувану вартість taxable_amount як різницю (subtotal - discount_amount).
4. Розрахуйте суму податку tax_amount як taxable_amount помножити на tax_rate.
5. Розрахуйте фінальну суму до сплати final_total як taxable_amount + tax_amount.
6. Виведіть final_total у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "Створено змінну subtotal зі значенням 360.0",
            "Створено змінну discount_amount зі значенням 36.0",
            "Створено змінну taxable_amount зі значенням 324.0",
            "Створено змінну tax_amount зі значенням 64.8",
            "Створено змінну final_total зі значенням 388.8",
            "Значення final_total виведено в консоль"
        ],
        "starter_code": """item_price = 120.0
quantity = 3
discount_percent = 10
tax_rate = 0.20

# 1. Розрахуйте subtotal
# 2. Розрахуйте discount_amount
# 3. Розрахуйте taxable_amount
# 4. Розрахуйте tax_amount
# 5. Розрахуйте final_total
# 6. Виведіть final_total
""",
        "test_code": """assert 'subtotal' in locals(), "Створіть змінну subtotal"
assert subtotal == 360.0, f"Очікувалося subtotal == 360.0, отримано {subtotal}"
assert 'discount_amount' in locals(), "Створіть змінну discount_amount"
assert discount_amount == 36.0, f"Очікувалося discount_amount == 36.0, отримано {discount_amount}"
assert 'taxable_amount' in locals(), "Створіть змінну taxable_amount"
assert taxable_amount == 324.0, f"Очікувалося taxable_amount == 324.0, отримано {taxable_amount}"
assert 'tax_amount' in locals(), "Створіть змінну tax_amount"
assert round(tax_amount, 2) == 64.8, f"Очікувалося tax_amount == 64.8, отримано {tax_amount}"
assert 'final_total' in locals(), "Створіть змінну final_total"
assert round(final_total, 2) == 388.8, f"Очікувалося final_total == 388.8, отримано {final_total}"
""",
        "solution_code": """item_price = 120.0
quantity = 3
discount_percent = 10
tax_rate = 0.20

subtotal = item_price * quantity
discount_amount = subtotal * (discount_percent / 100)
taxable_amount = subtotal - discount_amount
tax_amount = taxable_amount * tax_rate
final_total = taxable_amount + tax_amount

print(final_total)
""",
        "solution_explanation": "Послідовний розрахунок замовлення: вартість товарів становить 360.0, знижка 10% складає 36.0, сума після знижки — 324.0, податок 20% — 64.8, фінальна вартість — 388.8.",
        "hints": [
            {"level": 1, "content": "subtotal обчислюється як item_price * quantity."},
            {"level": 2, "content": "discount_amount дорівнює subtotal * (discount_percent / 100), final_total = taxable_amount + tax_amount."}
        ]
    },
    {
        "id": "py-task-username-validator",
        "title": "Очищення та валідація контактних даних користувача",
        "target_lesson_id": "lesson-python-core-2",
        "brief": """Під час реєстрації користувача сервер отримує сирі текстові дані з форми.
Початкові змінні:
- raw_email = '   Alex.Petrov@Company.COM \\n\\t'
- raw_phone = '+38 (050) 123-45-67'

Ваше завдання:
1. Очистіть raw_email від зайвих пробілів з обох кінців за допомогою .strip() та переведіть у нижній регістр за допомогою .lower(). Збережіть результат у clean_email.
2. Витягніть ім'я користувача username з clean_email як частину до символу '@' за допомогою зрізу або методу .split('@')[0].
3. Очистіть номер телефону raw_phone: видаліть символи '+', '(', ')', '-', та пробіли ' ' за допомогою ланцюжка викликів .replace(). Збережіть очищений номер, що містить лише цифри ('380501234567'), у змінну digits_only_phone.
4. Виведіть clean_email, username та digits_only_phone у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "clean_email містить 'alex.petrov@company.com'",
            "username містить 'alex.petrov'",
            "digits_only_phone містить '380501234567'",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_email = "   Alex.Petrov@Company.COM \\n\\t"
raw_phone = "+38 (050) 123-45-67"

# 1. Очистіть raw_email у clean_email (.strip().lower())
# 2. Витягніть username (частина до '@')
# 3. Очистіть raw_phone у digits_only_phone (лише цифри через .replace())
# 4. Виведіть clean_email, username, digits_only_phone
""",
        "test_code": """assert 'clean_email' in locals(), "Створіть clean_email"
assert clean_email == 'alex.petrov@company.com', f"Очікувалося 'alex.petrov@company.com', отримано '{clean_email}'"
assert 'username' in locals(), "Створіть username"
assert username == 'alex.petrov', f"Очікувалося 'alex.petrov', отримано '{username}'"
assert 'digits_only_phone' in locals(), "Створіть digits_only_phone"
assert digits_only_phone == '380501234567', f"Очікувалося '380501234567', отримано '{digits_only_phone}'"
""",
        "solution_code": """raw_email = "   Alex.Petrov@Company.COM \\n\\t"
raw_phone = "+38 (050) 123-45-67"

clean_email = raw_email.strip().lower()
username = clean_email.split("@")[0]
digits_only_phone = raw_phone.replace("+", "").replace("(", "").replace(")", "").replace("-", "").replace(" ", "")

print(clean_email, username, digits_only_phone)
""",
        "solution_explanation": "Нормалізація вхідних даних: .strip().lower() видаляє пробіли та зводить до нижнього регістру, .split('@')[0] витягує логін, а ланцюжок .replace() залишає лише цифри номера.",
        "hints": [
            {"level": 1, "content": "Для отримання логіну використайте clean_email.split('@')[0]."},
            {"level": 2, "content": "Для телефону послідовно викличте .replace() для '+', '(', ')', '-', ' '."}
        ]
    },
    {
        "id": "py-task-discount-checker",
        "title": "Оцінка знижки та прав клієнта за бізнес-правилами",
        "target_lesson_id": "lesson-python-core-3",
        "brief": """Сервіс замовлень обчислює знижку на основі статусу підписки та суми замовлення.
Початкові дані:
- order_amount = 1250.0
- is_subscriber = True
- promo_code = 'SALE20'

Правила нарахування знижки (у відсотках):
1. Якщо promo_code == 'SALE20' — знижка 20%.
2. Інакше, якщо is_subscriber == True та order_amount >= 1000.0 — знижка 15%.
3. Інакше, якщо order_amount >= 500.0 — знижка 5%.
4. У всіх інших випадках — знижка 0%.

Ваше завдання:
1. За допомогою конструкції if / elif / else визначте відсоток знижки та збережіть у змінну discount_percent.
2. Розрахуйте суму до сплати final_cost = order_amount - (order_amount * discount_percent / 100).
3. Створіть змінну is_free_shipping: безкоштовна доставка надається, якщо final_cost >= 1000.0 або is_subscriber дорівнює True.
4. Виведіть discount_percent, final_cost та is_free_shipping у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "discount_percent дорівнює 20",
            "final_cost дорівнює 1000.0",
            "is_free_shipping дорівнює True",
            "Виведено результати у консоль"
        ],
        "starter_code": """order_amount = 1250.0
is_subscriber = True
promo_code = "SALE20"

# 1. Визначте discount_percent через if / elif / else
# 2. Розрахуйте final_cost
# 3. Визначте is_free_shipping (final_cost >= 1000.0 or is_subscriber)
# 4. Виведіть результати
""",
        "test_code": """assert 'discount_percent' in locals(), "Створіть discount_percent"
assert discount_percent == 20, f"Очікувалося 20, отримано {discount_percent}"
assert 'final_cost' in locals(), "Створіть final_cost"
assert final_cost == 1000.0, f"Очікувалося 1000.0, отримано {final_cost}"
assert 'is_free_shipping' in locals(), "Створіть is_free_shipping"
assert is_free_shipping is True, "is_free_shipping має бути True"
""",
        "solution_code": """order_amount = 1250.0
is_subscriber = True
promo_code = "SALE20"

if promo_code == "SALE20":
    discount_percent = 20
elif is_subscriber and order_amount >= 1000.0:
    discount_percent = 15
elif order_amount >= 500.0:
    discount_percent = 5
else:
    discount_percent = 0

final_cost = order_amount - (order_amount * discount_percent / 100)
is_free_shipping = (final_cost >= 1000.0) or is_subscriber

print(discount_percent, final_cost, is_free_shipping)
""",
        "solution_explanation": "Промокод 'SALE20' дає 20% знижки. Сума до сплати: 1250 - 250 = 1000.0. Оскільки клієнт є підписником, доставка безкоштовна (True).",
        "hints": [
            {"level": 1, "content": "Почніть перевірку з умови if promo_code == 'SALE20': discount_percent = 20."},
            {"level": 2, "content": "Для безкоштовної доставки використайте: is_free_shipping = (final_cost >= 1000.0) or is_subscriber."}
        ]
    },
    {
        "id": "py-task-transaction-scanner",
        "title": "Сканування списку транзакцій та перевірка лімітів",
        "target_lesson_id": "lesson-python-core-4",
        "brief": """Фоновий процес сканує потік транзакцій клієнта.
Початкові дані:
- transactions = [150.0, -20.0, 300.0, 0.0, 850.0, 2000.0, 100.0]
- fraud_limit = 1500.0

Ваше завдання:
1. За допомогою циклу for обробіть транзакції:
   - Пропускайте від'ємні та нульові значення (tx <= 0) за допомогою оператора continue.
   - Якщо транзакція перевищує ліміт підозрілості (tx > fraud_limit), встановіть flag_triggered = True і негайно перервіть цикл оператором break.
   - Коректні транзакції додавайте до накопичувальної суми valid_total, а кількість доданих транзакцій рахуйте в valid_count.
2. Виведіть valid_total, valid_count та flag_triggered у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "valid_total дорівнює 1300.0 (150 + 300 + 850)",
            "valid_count дорівнює 3",
            "flag_triggered дорівнює True",
            "Виведено результати у консоль"
        ],
        "starter_code": """transactions = [150.0, -20.0, 300.0, 0.0, 850.0, 2000.0, 100.0]
fraud_limit = 1500.0

valid_total = 0.0
valid_count = 0
flag_triggered = False

# 1. Цикл for tx in transactions:
# 2. Якщо tx <= 0 -> continue
# 3. Якщо tx > fraud_limit -> flag_triggered = True, break
# 4. Додайте tx до valid_total, збільшіть valid_count на 1
# 5. Виведіть результати
""",
        "test_code": """assert 'valid_total' in locals(), "Створіть valid_total"
assert valid_total == 1300.0, f"Очікувалося 1300.0, отримано {valid_total}"
assert 'valid_count' in locals(), "Створіть valid_count"
assert valid_count == 3, f"Очікувалося 3, отримано {valid_count}"
assert 'flag_triggered' in locals(), "Створіть flag_triggered"
assert flag_triggered is True, "flag_triggered має бути True"
""",
        "solution_code": """transactions = [150.0, -20.0, 300.0, 0.0, 850.0, 2000.0, 100.0]
fraud_limit = 1500.0

valid_total = 0.0
valid_count = 0
flag_triggered = False

for tx in transactions:
    if tx <= 0:
        continue
    if tx > fraud_limit:
        flag_triggered = True
        break
    valid_total += tx
    valid_count += 1

print(valid_total, valid_count, flag_triggered)
""",
        "solution_explanation": "Транзакції -20.0 та 0.0 пропущено через continue. Транзакції 150, 300, 850 додано (разом 1300.0, count 3). На 2000.0 спрацював break.",
        "hints": [
            {"level": 1, "content": "У тілі циклу спочатку перевірте if tx <= 0: continue, потім if tx > fraud_limit: flag_triggered = True; break."},
            {"level": 2, "content": "Після умов виконуйте valid_total += tx та valid_count += 1."}
        ]
    },
    {
        "id": "py-task-cart-summary",
        "title": "Обробка списку цін товарів у кошику покупця",
        "target_lesson_id": "lesson-python-core-5",
        "brief": """Бекенд інтернет-магазину агрегує ціни товарів у замовленні клієнта.
Початкові ціни:
- cart_prices = [120, 450, 80, 990, 30, 250]

Ваше завдання:
1. За допомогою List Comprehension відфільтруйте ціни, залишивши лише товари вартістю 100 або більше, та застосуйте до них знижку 10% (помножити на 0.9). Збережіть результат як список заокруглених цілих чисел [round(p * 0.9) for p in cart_prices if p >= 100] у змінну filtered_discounted.
2. Знайдіть мінімальну вартість у filtered_discounted за допомогою min() та збережіть у min_price.
3. Знайдіть максимальну вартість за допомогою max() та збережіть у max_price.
4. Знайдіть загальну суму товарів за допомогою sum() та збережіть у total_sum.
5. Виведіть filtered_discounted, min_price, max_price та total_sum у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "filtered_discounted дорівнює [108, 405, 891, 225]",
            "min_price дорівнює 108",
            "max_price дорівнює 891",
            "total_sum дорівнює 1629",
            "Виведено результати у консоль"
        ],
        "starter_code": """cart_prices = [120, 450, 80, 990, 30, 250]

# 1. Створіть filtered_discounted через List Comprehension (p >= 100, round(p * 0.9))
# 2. Збережіть min_price
# 3. Збережіть max_price
# 4. Збережіть total_sum
# 5. Виведіть результати
""",
        "test_code": """assert 'filtered_discounted' in locals(), "Створіть filtered_discounted"
assert filtered_discounted == [108, 405, 891, 225], f"Очікувалося [108, 405, 891, 225], отримано {filtered_discounted}"
assert 'min_price' in locals() and min_price == 108
assert 'max_price' in locals() and max_price == 891
assert 'total_sum' in locals() and total_sum == 1629
""",
        "solution_code": """cart_prices = [120, 450, 80, 990, 30, 250]

filtered_discounted = [round(p * 0.9) for p in cart_prices if p >= 100]
min_price = min(filtered_discounted)
max_price = max(filtered_discounted)
total_sum = sum(filtered_discounted)

print(filtered_discounted, min_price, max_price, total_sum)
""",
        "solution_explanation": "List Comprehension відфільтрував 80 та 30, застосував 10% знижку до 120, 450, 990, 250. Агрегатні функції обчислили min=108, max=891, sum=1629.",
        "hints": [
            {"level": 1, "content": "Використайте [round(p * 0.9) for p in cart_prices if p >= 100]."},
            {"level": 2, "content": "Далі min_price = min(filtered_discounted), max_price = max(filtered_discounted), total_sum = sum(filtered_discounted)."}
        ]
    },
    {
        "id": "py-task-coordinate-parser",
        "title": "Парсинг кортежів серверних координат та статусів",
        "target_lesson_id": "lesson-python-core-6",
        "brief": """Шлюз моніторингу датацентру повертає кортеж зі статусом відповіді:
- server_packet = (200, 'KYIV-DC1', 50.45, 30.52, 'PING_OK', '0.012s')

Ваше завдання:
1. За допомогою техніки розпакування із зірочкою розпакуйте server_packet на змінні:
   - status_code
   - dc_name
   - lat
   - lon
   - *diagnostics (збирає залишок елементів у список)
2. Перевірте, чи є статус успішним: is_success = (status_code == 200).
3. Створіть незмінний кортеж координат geo_point = (lat, lon).
4. Виведіть status_code, dc_name, geo_point та diagnostics у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "status_code дорівнює 200",
            "dc_name дорівнює 'KYIV-DC1'",
            "geo_point дорівнює (50.45, 30.52)",
            "diagnostics дорівнює ['PING_OK', '0.012s']",
            "Виведено результати у консоль"
        ],
        "starter_code": """server_packet = (200, "KYIV-DC1", 50.45, 30.52, "PING_OK", "0.012s")

# 1. Розпакуйте server_packet у status_code, dc_name, lat, lon, *diagnostics
# 2. Створіть is_success
# 3. Створіть geo_point = (lat, lon)
# 4. Виведіть результати
""",
        "test_code": """assert 'status_code' in locals() and status_code == 200
assert 'dc_name' in locals() and dc_name == 'KYIV-DC1'
assert 'geo_point' in locals() and geo_point == (50.45, 30.52)
assert 'diagnostics' in locals() and diagnostics == ['PING_OK', '0.012s']
""",
        "solution_code": """server_packet = (200, "KYIV-DC1", 50.45, 30.52, "PING_OK", "0.012s")

status_code, dc_name, lat, lon, *diagnostics = server_packet
is_success = (status_code == 200)
geo_point = (lat, lon)

print(status_code, dc_name, geo_point, diagnostics)
""",
        "solution_explanation": "Розпакування розкладає перші чотири елементи по іменованих змінних, а *diagnostics збирає всі наступні значення в список.",
        "hints": [
            {"level": 1, "content": "Напишіть status_code, dc_name, lat, lon, *diagnostics = server_packet."},
            {"level": 2, "content": "Потім geo_point = (lat, lon) та print(status_code, dc_name, geo_point, diagnostics)."}
        ]
    },
    {
        "id": "py-task-user-registry",
        "title": "Реєстр користувачів та підрахунок сесій за ролями",
        "target_lesson_id": "lesson-python-core-7",
        "brief": """Сервіс авторизації зберігає словник активних користувачів та їхніх ролей:
- users = {
    101: {'name': 'Alex', 'role': 'admin', 'active': True},
    102: {'name': 'Olena', 'role': 'developer', 'active': True},
    103: {'name': 'Igor', 'role': 'developer', 'active': False},
    104: {'name': 'Taras', 'role': 'auditor', 'active': True}
}

Ваше завдання:
1. За допомогою циклу по users.values() підрахуйте кількість активних користувачів (u['active'] is True) для кожної ролі.
2. Збережіть результат у словник active_role_counts, де ключі — назви ролей, а значення — кількість активних користувачів цієї ролі. Використовуйте метод .get(role, 0) + 1.
3. Безпечно витягніть кількість активних менеджерів manager_count = active_role_counts.get('manager', 0).
4. Виведіть active_role_counts та manager_count у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "active_role_counts містить {'admin': 1, 'developer': 1, 'auditor': 1}",
            "manager_count дорівнює 0",
            "Використано .get()",
            "Виведено результати у консоль"
        ],
        "starter_code": """users = {
    101: {"name": "Alex", "role": "admin", "active": True},
    102: {"name": "Olena", "role": "developer", "active": True},
    103: {"name": "Igor", "role": "developer", "active": False},
    104: {"name": "Taras", "role": "auditor", "active": True}
}

active_role_counts = {}

# 1. Цикл по users.values():
# 2. Якщо u['active']: збільшуйте лічильник ролі через .get(role, 0) + 1
# 3. manager_count = active_role_counts.get('manager', 0)
# 4. Виведіть active_role_counts та manager_count
""",
        "test_code": """assert 'active_role_counts' in locals()
assert active_role_counts == {'admin': 1, 'developer': 1, 'auditor': 1}, f"Отримано {active_role_counts}"
assert 'manager_count' in locals() and manager_count == 0
""",
        "solution_code": """users = {
    101: {"name": "Alex", "role": "admin", "active": True},
    102: {"name": "Olena", "role": "developer", "active": True},
    103: {"name": "Igor", "role": "developer", "active": False},
    104: {"name": "Taras", "role": "auditor", "active": True}
}

active_role_counts = {}

for u in users.values():
    if u["active"]:
        role = u["role"]
        active_role_counts[role] = active_role_counts.get(role, 0) + 1

manager_count = active_role_counts.get("manager", 0)
print(active_role_counts, manager_count)
""",
        "solution_explanation": "Користувач 103 неактивний, тому developer = 1. Метод .get('manager', 0) безпечно повертає 0 для відсутньої ролі.",
        "hints": [
            {"level": 1, "content": "У циклі перевірте if u['active']: role = u['role']; active_role_counts[role] = active_role_counts.get(role, 0) + 1."},
            {"level": 2, "content": "Потім manager_count = active_role_counts.get('manager', 0)."}
        ]
    },
    {
        "id": "py-task-unique-visitors",
        "title": "Аналіз перетину аудиторій та прав доступу через множини",
        "target_lesson_id": "lesson-python-core-8",
        "brief": """Два мікросервіси зібрали списки ідентифікаторів користувачів:
- service_a_users = {'usr_1', 'usr_2', 'usr_3', 'usr_4'}
- service_b_users = {'usr_3', 'usr_4', 'usr_5', 'usr_6'}

Ваше завдання:
1. За допомогою операції перетину (&) знайдіть користувачів, зареєстрованих в обох сервісах: shared_users.
2. За допомогою операції різниці (-) знайдіть користувачів, які є виключно в сервісі А: only_service_a.
3. За допомогою операції об'єднання (|) знайдіть загальну кількість унікальних клієнтів: total_unique_users.
4. Виведіть shared_users, only_service_a та len(total_unique_users) у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "shared_users дорівнює {'usr_3', 'usr_4'}",
            "only_service_a дорівнює {'usr_1', 'usr_2'}",
            "len(total_unique_users) дорівнює 6",
            "Виведено результати у консоль"
        ],
        "starter_code": """service_a_users = {"usr_1", "usr_2", "usr_3", "usr_4"}
service_b_users = {"usr_3", "usr_4", "usr_5", "usr_6"}

# 1. shared_users = перетин &
# 2. only_service_a = різниця -
# 3. total_unique_users = об'єднання |
# 4. Виведіть результати
""",
        "test_code": """assert 'shared_users' in locals() and shared_users == {'usr_3', 'usr_4'}
assert 'only_service_a' in locals() and only_service_a == {'usr_1', 'usr_2'}
assert 'total_unique_users' in locals() and len(total_unique_users) == 6
""",
        "solution_code": """service_a_users = {"usr_1", "usr_2", "usr_3", "usr_4"}
service_b_users = {"usr_3", "usr_4", "usr_5", "usr_6"}

shared_users = service_a_users & service_b_users
only_service_a = service_a_users - service_b_users
total_unique_users = service_a_users | service_b_users

print(shared_users, only_service_a, len(total_unique_users))
""",
        "solution_explanation": "Операції множин: & дає спільних, - дає тільки перший набір, | об'єднує всі унікальні ID.",
        "hints": [
            {"level": 1, "content": "Використайте & для перетину, - для різниці, | для об'єднання."},
            {"level": 2, "content": "Код: shared_users = service_a_users & service_b_users, only_service_a = service_a_users - service_b_users, total_unique_users = service_a_users | service_b_users."}
        ]
    },
    {
        "id": "py-task-order-service",
        "title": "Модульний сервіс розрахунку чека замовлення",
        "target_lesson_id": "lesson-python-core-9",
        "brief": """Необхідно спроектувати чисті функції білінгового сервісу:

1. Напишіть функцію calculate_subtotal(items_prices), яка приймає список цін і повертає їх суму sum(items_prices).
2. Напишіть функцію apply_discount(subtotal, discount_percent=0.0), яка обчислює знижку. Якщо discount_percent < 0 або > 50, функція повинна повертати subtotal без знижки.
3. Напишіть функцію calculate_final_total(items_prices, discount_percent=0.0, tax_rate=0.20), яка викликає перші дві функції, нараховує податок tax_rate на суму після знижки та повертає фінальну вартість замовлення.
4. Викличте order_result = calculate_final_total([100, 200, 300], discount_percent=10, tax_rate=0.20) та виведіть order_result у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "calculate_subtotal([100, 200, 300]) повертає 600",
            "apply_discount(600, 10) повертає 540.0",
            "order_result дорівнює 648.0 (540 + 20% податку)",
            "Виведено order_result у консоль"
        ],
        "starter_code": """# 1. def calculate_subtotal(items_prices):
# 2. def apply_discount(subtotal, discount_percent=0.0):
# 3. def calculate_final_total(items_prices, discount_percent=0.0, tax_rate=0.20):
# 4. order_result = calculate_final_total([100, 200, 300], discount_percent=10, tax_rate=0.20)
# 5. Виведіть order_result
""",
        "test_code": """assert 'calculate_subtotal' in locals() and calculate_subtotal([10, 20]) == 30
assert 'apply_discount' in locals() and apply_discount(100, 10) == 90.0
assert apply_discount(100, 60) == 100.0  # обмеження > 50%
assert 'calculate_final_total' in locals()
assert 'order_result' in locals()
assert order_result == 648.0, f"Очікувалося 648.0, отримано {order_result}"
""",
        "solution_code": """def calculate_subtotal(items_prices):
    return sum(items_prices)

def apply_discount(subtotal, discount_percent=0.0):
    if discount_percent < 0 or discount_percent > 50:
        return subtotal
    return subtotal - (subtotal * discount_percent / 100)

def calculate_final_total(items_prices, discount_percent=0.0, tax_rate=0.20):
    sub = calculate_subtotal(items_prices)
    discounted = apply_discount(sub, discount_percent)
    tax = discounted * tax_rate
    return discounted + tax

order_result = calculate_final_total([100, 200, 300], discount_percent=10, tax_rate=0.20)
print(order_result)
""",
        "solution_explanation": "Декомпозиція на чисті функції: subtotal = 600, зі знижкою 10% = 540, податок 20% = 108, підсумок = 648.0.",
        "hints": [
            {"level": 1, "content": "Функція calculate_final_total послідовно викликає calculate_subtotal, потім apply_discount, потім додає податок."},
            {"level": 2, "content": "Податок розраховується як discounted * tax_rate, а фінальна сума = discounted + tax."}
        ]
    },
    {
        "id": "py-task-safe-converter",
        "title": "Безпечний парсер вхідних параметрів API з обробкою винятків",
        "target_lesson_id": "lesson-python-core-10",
        "brief": """Сервер приймає сирий словник параметрів HTTP-запиту:
- raw_params = {'page': '3', 'limit': 'twenty', 'filter': 'active'}

Ваше завдання:
1. Напишіть функцію safe_int_param(params_dict, key, default_val), яка:
   - Читає значення за ключем params_dict[key]. Якщо ключ відсутній — повертає default_val.
   - Намагається перетворити значення на int(val).
   - Якщо виникає ValueError (наприклад, для 'twenty') — перехоплює помилку і повертає default_val.
2. Використайте функцію для отримання:
   - page = safe_int_param(raw_params, 'page', 1)
   - limit = safe_int_param(raw_params, 'limit', 10)
   - offset = safe_int_param(raw_params, 'offset', 0)
3. Виведіть page, limit та offset у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "page дорівнює 3",
            "limit дорівнює 10 (fallback на дефолт при ValueError)",
            "offset дорівнює 0 (fallback на дефолт при відсутності ключа)",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_params = {"page": "3", "limit": "twenty", "filter": "active"}

# 1. def safe_int_param(params_dict, key, default_val):
# 2. page = safe_int_param(raw_params, 'page', 1)
# 3. limit = safe_int_param(raw_params, 'limit', 10)
# 4. offset = safe_int_param(raw_params, 'offset', 0)
# 5. Виведіть результати
""",
        "test_code": """assert 'safe_int_param' in locals()
assert safe_int_param({'a': '5'}, 'a', 0) == 5
assert safe_int_param({'a': 'invalid'}, 'a', 10) == 10
assert safe_int_param({}, 'missing', 99) == 99
assert page == 3 and limit == 10 and offset == 0
""",
        "solution_code": """raw_params = {"page": "3", "limit": "twenty", "filter": "active"}

def safe_int_param(params_dict, key, default_val):
    if key not in params_dict:
        return default_val
    try:
        return int(params_dict[key])
    except ValueError:
        return default_val

page = safe_int_param(raw_params, "page", 1)
limit = safe_int_param(raw_params, "limit", 10)
offset = safe_int_param(raw_params, "offset", 0)

print(page, limit, offset)
""",
        "solution_explanation": "Функція перевіряє наявність ключа та безпечно перехоплює ValueError через try/except.",
        "hints": [
            {"level": 1, "content": "Якщо key not in params_dict: return default_val. Потім try: return int(params_dict[key]) except ValueError: return default_val."},
            {"level": 2, "content": "Отримайте змінні page, limit, offset та виведіть через print(page, limit, offset)."}
        ]
    },
    {
        "id": "py-task-event-dispatcher",
        "title": "Диспетчер системних подій з *args та **kwargs",
        "target_lesson_id": "lesson-python-core-11",
        "brief": """Необхідно створити гнучкий маршрутизатор подій:

1. Напишіть функцію build_event_payload(event_name, *tags, **context), яка приймає назву події, довільну кількість тегів та довільні іменовані метадані.
2. Функція повинна повертати словник:
   {
       'event': event_name,
       'tags': list(tags),
       'context': context
   }
3. Викличте payload = build_event_payload('USER_LOGIN', 'auth', 'security', user_id=402, ip='127.0.0.1').
4. Виведіть payload у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "payload['event'] дорівнює 'USER_LOGIN'",
            "payload['tags'] дорівнює ['auth', 'security']",
            "payload['context'] дорівнює {'user_id': 402, 'ip': '127.0.0.1'}",
            "Виведено payload у консоль"
        ],
        "starter_code": """# 1. def build_event_payload(event_name, *tags, **context):
# 2. Поверніть словник з event, tags (як list), context
# 3. Створіть payload = build_event_payload('USER_LOGIN', 'auth', 'security', user_id=402, ip='127.0.0.1')
# 4. Виведіть payload
""",
        "test_code": """assert 'build_event_payload' in locals()
p = build_event_payload("TEST", "t1", k1="v1")
assert p['event'] == "TEST" and p['tags'] == ["t1"] and p['context'] == {"k1": "v1"}
assert 'payload' in locals()
assert payload['tags'] == ['auth', 'security']
assert payload['context']['user_id'] == 402
""",
        "solution_code": """def build_event_payload(event_name, *tags, **context):
    return {
        "event": event_name,
        "tags": list(tags),
        "context": context
    }

payload = build_event_payload("USER_LOGIN", "auth", "security", user_id=402, ip="127.0.0.1")
print(payload)
""",
        "solution_explanation": "*tags збирає позиційні теги в кортеж (перетворюємо на список), а **context пакує іменовані аргументи в словник.",
        "hints": [
            {"level": 1, "content": "У функції поверніть {'event': event_name, 'tags': list(tags), 'context': context}."},
            {"level": 2, "content": "Створіть payload викликом build_event_payload('USER_LOGIN', 'auth', 'security', user_id=402, ip='127.0.0.1')."}
        ]
    },
    {
        "id": "py-task-retry-decorator",
        "title": "Декоратор повторних спроб (Retry) та генератор",
        "target_lesson_id": "lesson-python-core-12",
        "brief": """У розподілених сервісах мережеві запити можуть тимчасово падати. Необхідно створити декоратор повторних спроб:

1. Імпортуйте functools.
2. Напишіть декоратор retry_once(fn), який за допомогою @functools.wraps(fn) обертає виклик:
   - Пробує виконати fn(*args, **kwargs).
   - Якщо виникає Exception, повторює виклик fn(*args, **kwargs) ще один раз.
   - Якщо й друга спроба падає — прокидає виняток далі.
3. Оголосіть генератор id_stream(n), який через yield видає f'ID_{i}' для i від 1 до n.
4. Продемонструйте роботу, створивши список із id_stream(3).""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "retry_once зберігає метадані функції через @functools.wraps",
            "retry_once повторює виклик при помилці",
            "id_stream(3) повертає ['ID_1', 'ID_2', 'ID_3']",
            "Виведено результати у консоль"
        ],
        "starter_code": """import functools

# 1. def retry_once(fn):
# 2. def id_stream(n): yield ...
# 3. Виведіть list(id_stream(3))
""",
        "test_code": """assert 'retry_once' in locals()
assert 'id_stream' in locals()
attempts = 0
@retry_once
def flaky_call():
    nonlocal attempts
    attempts += 1
    if attempts == 1:
        raise ValueError("Temp error")
    return "SUCCESS"

assert flaky_call() == "SUCCESS"
assert attempts == 2
assert list(id_stream(3)) == ['ID_1', 'ID_2', 'ID_3']
""",
        "solution_code": """import functools

def retry_once(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except Exception:
            return fn(*args, **kwargs)
    return wrapper

def id_stream(n):
    for i in range(1, n + 1):
        yield f"ID_{i}"

result_ids = list(id_stream(3))
print(result_ids)
""",
        "solution_explanation": "Декоратор retry_once перехоплює виняток першої спроби та виконує другу спробу. Генератор id_stream віддає ідентифікатори через yield.",
        "hints": [
            {"level": 1, "content": "У wrapper напишіть try: return fn(*args, **kwargs) except Exception: return fn(*args, **kwargs)."},
            {"level": 2, "content": "У id_stream напишіть for i in range(1, n + 1): yield f'ID_{i}'."}
        ]
    },
    {
        "id": "py-task-bank-account",
        "title": "Клас банківського рахунку з інкапсульованим балансом",
        "target_lesson_id": "lesson-python-core-13",
        "brief": """Необхідно спроектувати клас банківського рахунку BankAccount:

1. Конструктор __init__(self, owner, initial_balance=0.0) зберігає self.owner = owner та захищений атрибут self._balance = float(initial_balance).
2. Метод deposit(self, amount): якщо amount <= 0, генерує ValueError('Сума поповнення має бути більшою за нуль'). Інакше додає amount до self._balance і повертає поточний баланс.
3. Метод withdraw(self, amount): якщо amount > self._balance, генерує ValueError('Недостатньо коштів'). Якщо amount <= 0, генерує ValueError('Сума має бути більшою за нуль'). Інакше списує кошти і повертає залишок.
4. Метод get_balance(self): повертає self._balance.
5. Створіть акаунт acc = BankAccount('Олена', 500.0), внесіть 200, зніміть 100 та виведіть acc.get_balance() у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "Оголошено class BankAccount",
            "Інкапсульовано self._balance",
            "acc.get_balance() дорівнює 600.0 (500 + 200 - 100)",
            "Виведено баланс у консоль"
        ],
        "starter_code": """# 1. Оголосіть class BankAccount:
# 2. Методи __init__, deposit, withdraw, get_balance
# 3. Створіть acc = BankAccount('Олена', 500.0)
# 4. acc.deposit(200), acc.withdraw(100)
# 5. Виведіть acc.get_balance()
""",
        "test_code": """assert 'BankAccount' in locals()
acc = BankAccount("Test", 100.0)
assert acc.get_balance() == 100.0
assert acc.deposit(50.0) == 150.0
assert acc.withdraw(30.0) == 120.0
try:
    acc.withdraw(200.0)
    assert False, "Має бути ValueError"
except ValueError:
    pass
""",
        "solution_code": """class BankAccount:
    def __init__(self, owner, initial_balance=0.0):
        self.owner = owner
        self._balance = float(initial_balance)

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Сума поповнення має бути більшою за нуль")
        self._balance += amount
        return self._balance

    def withdraw(self, amount):
        if amount <= 0:
            raise ValueError("Сума має бути більшою за нуль")
        if amount > self._balance:
            raise ValueError("Недостатньо коштів")
        self._balance -= amount
        return self._balance

    def get_balance(self):
        return self._balance

acc = BankAccount("Олена", 500.0)
acc.deposit(200.0)
acc.withdraw(100.0)
print(acc.get_balance())
""",
        "solution_explanation": "Клас інкапсулює баланс через self._balance і перевіряє бізнес-правила при поповненні та знятті.",
        "hints": [
            {"level": 1, "content": "Зберігайте баланс у self._balance. У withdraw перевіряйте amount > self._balance."},
            {"level": 2, "content": "get_balance повертає self._balance. Створіть acc = BankAccount('Олена', 500.0), deposit(200.0), withdraw(100.0), print(acc.get_balance())."}
        ]
    },
    {
        "id": "task-python-core-14",
        "title": "Ієрархія платіжних систем з абстрактним базовим класом",
        "target_lesson_id": "lesson-python-core-14",
        "brief": """Необхідно спроектувати розширювану платіжну систему за допомогою абстрактних класів:

1. Імпортуйте модуль abc.
2. Оголосіть абстрактний клас BasePaymentGateway(abc.ABC) з конструктором __init__(self, api_key) та абстрактним методом @abc.abstractmethod pay(self, amount).
3. Створіть клас-нащадок StripeGateway(BasePaymentGateway):
   - У конструкторі викликає super().__init__(api_key).
   - Реалізує pay(self, amount), повертаючи рядок f'Stripe paid: {amount} UAH'.
4. Створіть клас-нащадок MonobankGateway(BasePaymentGateway):
   - У конструкторі викликає super().__init__(api_key).
   - Реалізує pay(self, amount), повертаючи рядок f'Mono paid: {amount} UAH'.
5. Створіть екземпляр gateway = MonobankGateway('mono_sec_key') та виведіть gateway.pay(500) у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "BasePaymentGateway успадковує abc.ABC",
            "pay позначено @abc.abstractmethod",
            "StripeGateway та MonobankGateway реалізують pay",
            "gateway.pay(500) повертає 'Mono paid: 500 UAH'",
            "Виведено результат у консоль"
        ],
        "starter_code": """import abc

# 1. class BasePaymentGateway(abc.ABC):
# 2. class StripeGateway(BasePaymentGateway):
# 3. class MonobankGateway(BasePaymentGateway):
# 4. gateway = MonobankGateway('mono_sec_key')
# 5. Виведіть gateway.pay(500)
""",
        "test_code": """assert 'BasePaymentGateway' in locals()
assert 'StripeGateway' in locals()
assert 'MonobankGateway' in locals()
s = StripeGateway("key1")
assert s.pay(100) == "Stripe paid: 100 UAH"
m = MonobankGateway("key2")
assert m.pay(200) == "Mono paid: 200 UAH"
""",
        "solution_code": """import abc

class BasePaymentGateway(abc.ABC):
    def __init__(self, api_key):
        self.api_key = api_key

    @abc.abstractmethod
    def pay(self, amount):
        pass

class StripeGateway(BasePaymentGateway):
    def __init__(self, api_key):
        super().__init__(api_key)

    def pay(self, amount):
        return f"Stripe paid: {amount} UAH"

class MonobankGateway(BasePaymentGateway):
    def __init__(self, api_key):
        super().__init__(api_key)

    def pay(self, amount):
        return f"Mono paid: {amount} UAH"

gateway = MonobankGateway("mono_sec_key")
print(gateway.pay(500))
""",
        "solution_explanation": "Абстрактний клас BasePaymentGateway визначає обов'язковий інтерфейс pay, який поліморфно реалізують StripeGateway та MonobankGateway.",
        "hints": [
            {"level": 1, "content": "Оголосіть BasePaymentGateway(abc.ABC) з @abc.abstractmethod def pay(self, amount): pass."},
            {"level": 2, "content": "У дочірніх класах викличте super().__init__(api_key) та поверніть відповідний рядок у pay."}
        ]
    },
    {
        "id": "task-python-core-15",
        "title": "Датаклас транзакції з властивістю @property та валідацією",
        "target_lesson_id": "lesson-python-core-15",
        "brief": """Необхідно спроектувати надійний DTO для запису транзакцій:

1. Імпортуйте dataclass з бібліотеки dataclasses.
2. Оголосіть клас TransactionDTO з декоратором @dataclass і полями:
   - tx_id: str
   - amount: float
   - currency: str = 'UAH'
   - status: str = 'PENDING'
3. Додайте властивість @property is_completed(self) -> bool, яка повертає True, якщо status == 'SUCCESS', інакше False.
4. Додайте метод cancel(self): встановлює status = 'CANCELLED'.
5. Створіть tx = TransactionDTO('TX_991', 1200.0, 'UAH', 'SUCCESS').
6. Виведіть tx та tx.is_completed у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "Використано декоратор @dataclass",
            "Властивість is_completed повертає True для 'SUCCESS'",
            "tx.is_completed is True",
            "Виведено результати у консоль"
        ],
        "starter_code": """from dataclasses import dataclass

# 1. @dataclass class TransactionDTO:
# 2. @property def is_completed(self) -> bool:
# 3. def cancel(self):
# 4. tx = TransactionDTO('TX_991', 1200.0, 'UAH', 'SUCCESS')
# 5. Виведіть tx та tx.is_completed
""",
        "test_code": """assert 'TransactionDTO' in locals()
t = TransactionDTO("1", 100.0, "UAH", "PENDING")
assert t.is_completed is False
t.status = "SUCCESS"
assert t.is_completed is True
t.cancel()
assert t.status == "CANCELLED"
""",
        "solution_code": """from dataclasses import dataclass

@dataclass
class TransactionDTO:
    tx_id: str
    amount: float
    currency: str = "UAH"
    status: str = "PENDING"

    @property
    def is_completed(self) -> bool:
        return self.status == "SUCCESS"

    def cancel(self):
        self.status = "CANCELLED"

tx = TransactionDTO("TX_991", 1200.0, "UAH", "SUCCESS")
print(tx, tx.is_completed)
""",
        "solution_explanation": "@dataclass автоматично створює __init__ та __repr__, а @property додає обчислюване поле is_completed.",
        "hints": [
            {"level": 1, "content": "Оголосіть поля tx_id, amount, currency='UAH', status='PENDING' під декоратором @dataclass."},
            {"level": 2, "content": "Додайте @property def is_completed(self): return self.status == 'SUCCESS'."}
        ]
    },
    {
        "id": "py-task-log-analyzer",
        "title": "Парсер серверних логів та підрахунок критичних помилок",
        "target_lesson_id": "lesson-python-core-16",
        "brief": """Необхідно проаналізувати сирий список записів серверного журналу:
- raw_logs = [
    '2026-09-25 10:00:01 [INFO] Server started on port 8000',
    '2026-09-25 10:02:15 [ERROR] DatabaseConnectionError: host unreachable',
    '2026-09-25 10:03:00 [WARNING] HighMemoryUsage: 85% reached',
    '2026-09-25 10:05:42 [ERROR] PaymentTimeout: provider not responding'
]

Ваше завдання:
1. За допомогою циклу for або List Comprehension відфільтруйте записи рівня '[ERROR]'.
2. Збережіть список повідомлень про помилки у змінну error_messages (витягніть текст після '[ERROR] ' за допомогою .split('[ERROR] ')[1]).
3. Підрахуйте кількість помилок у змінну total_errors = len(error_messages).
4. Виведіть error_messages та total_errors у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "error_messages містить ['DatabaseConnectionError: host unreachable', 'PaymentTimeout: provider not responding']",
            "total_errors дорівнює 2",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_logs = [
    "2026-09-25 10:00:01 [INFO] Server started on port 8000",
    "2026-09-25 10:02:15 [ERROR] DatabaseConnectionError: host unreachable",
    "2026-09-25 10:03:00 [WARNING] HighMemoryUsage: 85% reached",
    "2026-09-25 10:05:42 [ERROR] PaymentTimeout: provider not responding"
]

# 1. Відфільтруйте логи [ERROR]
# 2. Збережіть текст після '[ERROR] ' у error_messages
# 3. total_errors = len(error_messages)
# 4. Виведіть результати
""",
        "test_code": """assert 'error_messages' in locals()
assert len(error_messages) == 2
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
            {"level": 1, "content": "Використайте [log.split('[ERROR] ')[1] for log in raw_logs if '[ERROR]' in log]."},
            {"level": 2, "content": "total_errors = len(error_messages), print(error_messages, total_errors)."}
        ]
    },
    {
        "id": "py-task-code-refactor",
        "title": "Рефакторинг коду за стандартами PEP 8 та типізацією",
        "target_lesson_id": "lesson-python-core-17",
        "brief": """Необхідно переписати неякісний код колеги відповідно до стандартів чистого коду:

Вимоги:
1. Оголосіть константу MAX_PAGE_SIZE = 100.
2. Оголосіть функцію get_page_slice(total_items: int, page: int = 1, page_size: int = 20) -> tuple[int, int]:
   - Додайте docstring 'Обчислює індекси початку та кінця зрізу для пагінації.'
   - Якщо page_size > MAX_PAGE_SIZE, встановіть page_size = MAX_PAGE_SIZE.
   - start_idx = (page - 1) * page_size
   - end_idx = min(start_idx + page_size, total_items)
   - Поверніть (start_idx, end_idx).
3. Розрахуйте pagination_slice = get_page_slice(150, page=2, page_size=20) та виведіть pagination_slice у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено константу MAX_PAGE_SIZE = 100",
            "Оголошено функцію з повними Type Hints",
            "get_page_slice(150, 2, 20) повертає (20, 40)",
            "Виведено результат у консоль"
        ],
        "starter_code": """# 1. MAX_PAGE_SIZE = 100
# 2. def get_page_slice(total_items: int, page: int = 1, page_size: int = 20) -> tuple[int, int]:
# 3. docstring
# 4. Обчисліть start_idx, end_idx та поверніть кортеж
# 5. pagination_slice = get_page_slice(150, page=2, page_size=20)
# 6. Виведіть pagination_slice
""",
        "test_code": """assert 'MAX_PAGE_SIZE' in locals() and MAX_PAGE_SIZE == 100
assert 'get_page_slice' in locals()
assert get_page_slice(150, 1, 20) == (0, 20)
assert get_page_slice(150, 2, 20) == (20, 40)
assert get_page_slice(50, 1, 200) == (0, 50)  # обмеження MAX_PAGE_SIZE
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
            {"level": 1, "content": "start_idx = (page - 1) * page_size, end_idx = min(start_idx + page_size, total_items)."},
            {"level": 2, "content": "Поверніть (start_idx, end_idx) та викличте get_page_slice(150, page=2, page_size=20)."}
        ]
    },
    {
        "id": "py-task-pattern-matcher",
        "title": "Маршрутизатор вебхуків платіжної системи через match / case",
        "target_lesson_id": "lesson-python-core-18",
        "brief": """Необхідно реалізувати чистий обробник подій платіжного шлюзу за допомогою конструкції match / case:

1. Оголосіть функцію route_webhook(event: dict) -> str.
2. За допомогою match event:
   - case {'type': 'PAYMENT_SUCCESS', 'order_id': oid, 'amount': amt}: поверніть f'Paid {amt} for order {oid}'
   - case {'type': 'REFUND_REQUESTED', 'order_id': oid}: поверніть f'Refund initiated for order {oid}'
   - case {'type': 'DISPUTE_OPENED', 'order_id': oid, 'reason': r}: поверніть f'Dispute on {oid}: {r}'
   - case _: поверніть 'Unsupported event'
3. Перевірте роботу на події:
   ev = {'type': 'PAYMENT_SUCCESS', 'order_id': 'ORD-441', 'amount': 750.0}
   res = route_webhook(ev)
4. Виведіть res у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Використано конструкцію match event",
            "route_webhook повертає точні рядки для кожного випадку",
            "res дорівнює 'Paid 750.0 for order ORD-441'",
            "Виведено res у консоль"
        ],
        "starter_code": """# 1. def route_webhook(event: dict) -> str:
# 2. match event:
# 3. ev = {'type': 'PAYMENT_SUCCESS', 'order_id': 'ORD-441', 'amount': 750.0}
# 4. res = route_webhook(ev)
# 5. Виведіть res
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
        "solution_explanation": "match/case автоматично зіставляє ключі словника event та витягує потрібні значення у змінні oid, amt, r.",
        "hints": [
            {"level": 1, "content": "Опишіть гілки case для кожної події з фігурними дужками словника, а в кінці додайте case _: return 'Unsupported event'."},
            {"level": 2, "content": "Викличте route_webhook(ev) та виведіть результат."}
        ]
    },
    {
        "id": "py-task-fermi-estimator",
        "title": "Оцінка Фермі: розрахунок серверної пам'яті та пропускної здатності",
        "target_lesson_id": "lesson-python-core-19",
        "brief": """Архітектор проекту дав завдання швидко оцінити вимоги до сервера для нового сервісу за методом Фермі:

Дано метрики:
- daily_active_users = 100000 (100 тисяч користувачів на день)
- requests_per_user_per_day = 50 (кожен робить у середньому 50 запитів)
- avg_payload_kb = 2.0 (середній розмір відповіді 2 КБ)

Ваше завдання:
1. Розрахуйте загальну кількість запитів на день: total_daily_requests = daily_active_users * requests_per_user_per_day.
2. Розрахуйте середній RPS (запитів на секунду), поділивши total_daily_requests на 86400 (кількість секунд у добі). Збережіть у змінну average_rps (округліть до 2 знаків).
3. Розрахуйте щоденний обсяг переданого трафіку в гігабайтах: daily_traffic_gb = (total_daily_requests * avg_payload_kb) / (1024 * 1024). Збережіть з округленням round(..., 2).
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

# 1. total_daily_requests
# 2. average_rps (round(total_daily_requests / 86400, 2))
# 3. daily_traffic_gb (round((total_daily_requests * avg_payload_kb) / (1024 * 1024), 2))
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
            {"level": 1, "content": "Поділіть total_daily_requests на 86400 для RPS. Для ГБ помножте на 2.0 та поділіть на 1024 * 1024."},
            {"level": 2, "content": "Округліть обидва значення через round(..., 2)."}
        ]
    }
]

QUIZZES = [
    {
        "id": "quiz-python-core-1",
        "prompt": "Яке значення та тип поверне операція 7 / 2 у Python 3?",
        "options": ["3 (тип int)", "3.5 (тип float)", "3.0 (тип float)", "Помилку TypeError"],
        "correct_index": 1,
        "explanation": "У Python 3 оператор звичайного ділення / завжди повертає число з плаваючою крапкою float (7 / 2 = 3.5)."
    },
    {
        "id": "quiz-python-core-2",
        "prompt": "Що поверне вираз 'Backend'[1:4]?",
        "options": ["'ack'", "'Bac'", "'acke'", "'Back'"],
        "correct_index": 0,
        "explanation": "Зріз [1:4] бере символи з індексами 1, 2, 3 ('ack'). Кінцевий індекс 4 не включається."
    },
    {
        "id": "quiz-python-core-3",
        "prompt": "Чому перевірку на None потрібно робити через 'x is None', а не 'x == None'?",
        "options": [
            "Оператор is перевіряє ідентичність об'єкта в пам'яті (None — це синглтон) і не може бути перевизначений через метод __eq__",
            "Оператор == не підтримує порівняння з None",
            "is працює лише в циклах",
            "Немає жодної різниці"
        ],
        "correct_index": 0,
        "explanation": "None — це унікальний об'єкт-синглтон. Оператор is порівнює адресу пам'яті і гарантує надійність навіть якщо в класі перевизначено __eq__."
    },
    {
        "id": "quiz-python-core-4",
        "prompt": "Коли виконується блок else у циклі for?",
        "options": [
            "Коли цикл завершився природним шляхом без виклику break",
            "Якщо список був порожнім",
            "Після кожної ітерації",
            "Тільки якщо стався виняток"
        ],
        "correct_index": 0,
        "explanation": "Блок else після циклу for/while виконується тільки тоді, коли цикл повністю пройшов усі ітерації без дострокового переривання через break."
    },
    {
        "id": "quiz-python-core-5",
        "prompt": "Яка головна різниця між методами list.sort() та sorted(list)?",
        "options": [
            "list.sort() модифікує список на місці і повертає None, а sorted() створює новий відсортований список",
            "sorted() працює лише з числами",
            "list.sort() повертає новий список",
            "sorted() сортує швидше"
        ],
        "correct_index": 0,
        "explanation": ".sort() змінює оригінальний список in-place (повертаючи None), а функція sorted() повертає новий список, не змінюючи вихідний."
    },
    {
        "id": "quiz-python-core-6",
        "prompt": "Чому кортеж (tuple) можна використовувати як ключ словника, а список (list) — ні?",
        "options": [
            "Кортеж незмінний (immutable) і має стабільний хеш, а список мутабельний і не підлягає хешуванню",
            "Кортеж займає більше пам'яті",
            "Список не підтримує індексацію",
            "Це обмеження знято в Python 3.12"
        ],
        "correct_index": 0,
        "explanation": "Ключем хеш-таблиці може бути лише об'єкт зі стабільним хешем (hashable). Списки мутабельні і не мають фіксованого хешу."
    },
    {
        "id": "quiz-python-core-7",
        "prompt": "Що поверне виклик my_dict.get('missing_key', 42), якщо ключа 'missing_key' немає в словнику?",
        "options": ["42", "None", "KeyError", "False"],
        "correct_index": 0,
        "explanation": "Метод .get(key, default) повертає передане значення за замовчуванням (у цьому випадку 42), якщо ключ відсутній."
    },
    {
        "id": "quiz-python-core-8",
        "prompt": "Яка асимптотична складність перевірки входження елемента 'x in my_set' для множини set?",
        "options": ["O(1) в середньому", "O(N)", "O(log N)", "O(N^2)"],
        "correct_index": 0,
        "explanation": "Завдяки структурі хеш-таблиці пошук у множині set виконується за постійний час O(1)."
    },
    {
        "id": "quiz-python-core-9",
        "prompt": "У чому небезпека оголошення функції з мутабельним значенням за замовчуванням 'def fn(items=[])'?",
        "options": [
            "Список створюється один раз при завантаженні модуля і розділяється між усіма наступними викликами функції",
            "Функція впаде з синтаксичною помилкою",
            "Список автоматично очищується після виклику",
            "Немає жодної небезпеки"
        ],
        "correct_index": 0,
        "explanation": "Дефолтні аргументи обчислюються один раз під час визначення функції. Один і той самий список модифікуватиметься між викликами."
    },
    {
        "id": "quiz-python-core-10",
        "prompt": "Який блок у конструкції try/except/else/finally виконується ЗАВЖДИ?",
        "options": ["finally", "else", "except", "try"],
        "correct_index": 0,
        "explanation": "Блок finally гарантовано виконується завжди — незалежно від того, чи сталася помилка, чи спрацював return."
    },
    {
        "id": "quiz-python-core-11",
        "prompt": "Що містить параметр *args усередині тіла функції?",
        "options": ["Кортеж (tuple) позиційних аргументів", "Словник (dict)", "Список (list)", "Рядок"],
        "correct_index": 0,
        "explanation": "*args збирає всі додаткові позиційні параметри у незмінний кортеж (tuple)."
    },
    {
        "id": "quiz-python-core-12",
        "prompt": "Для чого в декораторах використовують @functools.wraps(fn)?",
        "options": [
            "Щоб зберегти оригінальне ім'я (__name__) та документацію (__doc__) задекорованої функції",
            "Щоб функція виконувалася швидше",
            "Щоб автоматично перехоплювати всі винятки",
            "Це обов'язкова вимога синтаксису Python"
        ],
        "correct_index": 0,
        "explanation": "@functools.wraps копіює метадані вихідної функції (ім'я, docstring, анотації) у функцію-обгортку wrapper."
    },
    {
        "id": "quiz-python-core-13",
        "prompt": "Чим відрізняється атрибут класу від атрибута екземпляра?",
        "options": [
            "Атрибут класу спільний для всіх екземплярів, а атрибут екземпляра унікальний для кожного конкретного об'єкта (self)",
            "Атрибут класу не можна змінювати",
            "Атрибути екземпляра оголошуються поза класом",
            "Немає різниці"
        ],
        "correct_index": 0,
        "explanation": "Атрибут класу оголошується в тілі класу і є спільним для всіх екземплярів. Атрибут self.attr належить конкретному об'єкту."
    },
    {
        "id": "quiz-python-core-14",
        "prompt": "Що станеться, якщо клас успадкує abc.ABC, але не реалізує всі методи з @abc.abstractmethod?",
        "options": [
            "Спроба створити екземпляр класу викличе помилку TypeError",
            "Клас скомпілюється і методи повернуть None",
            "Методи автоматично видаляться",
            "Помилки не буде"
        ],
        "correct_index": 0,
        "explanation": "Python забороняє створювати екземпляри класів з нереалізованими абстрактними методами, викликаючи TypeError."
    },
    {
        "id": "quiz-python-core-15",
        "prompt": "Які методи автоматично генерує декоратор @dataclass?",
        "options": [
            "__init__, __repr__, __eq__ на основі анотацій типів",
            "Лише __str__",
            "Тільки методи для бази даних",
            "Методи серіалізації в JSON"
        ],
        "correct_index": 0,
        "explanation": "@dataclass автоматично створює конструктор __init__, репрезентацію __repr__ та перевірку рівності __eq__."
    },
    {
        "id": "quiz-python-core-16",
        "prompt": "Чому функція print() не підходить для логування в реальному бекенд-додатку?",
        "options": [
            "Немає рівнів важливості (INFO/ERROR), блокує I/O потік, не додає мітки часу та контекст сервісу",
            "print() працює тільки в операційній системі Windows",
            "print() споживає терабайти пам'яті",
            "Він застарів у Python 3.10"
        ],
        "correct_index": 0,
        "explanation": "print() не підтримує рівні логів, форматування, ротацію файлів та передачу контексту запитів."
    },
    {
        "id": "quiz-python-core-17",
        "prompt": "Як правильно записати об'єднання типів (рядок або None) у Python 3.10+?",
        "options": ["str | None", "Optional[str]", "Union[str, None]", "str or None"],
        "correct_index": 0,
        "explanation": "У Python 3.10+ стандартом є оператор пайп: str | None замість застарілого Optional[str]."
    },
    {
        "id": "quiz-python-core-18",
        "prompt": "Що означає 'case _:' у конструкції match / case?",
        "options": [
            "Гілка за замовчуванням (wildcard), яка спрацьовує, якщо жоден попередній патерн не підійшов",
            "Помилка зіставлення",
            "Ігнорування наступних інструкцій",
            "Зіставлення з порожнім рядком"
        ],
        "correct_index": 0,
        "explanation": "case _: у match/case працює як default гілка (wildcard pattern)."
    },
    {
        "id": "quiz-python-core-19",
        "prompt": "Скільки приблизно секунд містить одна доба (для швидких розрахунків за методом Фермі)?",
        "options": ["86 400 (приблизно 10^5)", "3 600", "1 000 000", "500 000"],
        "correct_index": 0,
        "explanation": "24 години * 60 хвилин * 60 секунд = 86 400 секунд (для Fermi Estimation округлюється до 10^5 секунд)."
    }
]

INTERVIEW_QUESTIONS = [
    {
        "id": "iq-python-core-1",
        "question": "У чому різниця між mutability та immutability в Python і як це впливає на передачу аргументів у функцію?",
        "category": "core",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": "Усі змінні в Python є посиланнями на об'єкти в пам'яті. Незмінні типи (int, float, str, tuple) не можна змінити після створення — будь-яка операція повертає новий об'єкт. Змінні типи (list, dict, set) можна модифікувати на місці. При передачі аргументів у функцію передається посилання (pass-by-assignment). Якщо функція модифікує змінний об'єкт (наприклад, викликає list.append()), ці зміни відобразяться і зовні функції.",
        "key_points": [
            "Різниця між мутабельними (list, dict, set) та незмінними типами (int, str, tuple)",
            "Модель передачі аргументів pass-by-object-reference",
            "Небезпека зміни мутабельних аргументів усередині функцій"
        ],
        "red_flags": [
            "Твердження, що Python передає аргументи строго за значенням (pass-by-value)",
            "Нерозуміння, чому кортеж не можна змінити"
        ]
    },
    {
        "id": "iq-python-core-2",
        "question": "Як працює пастка мутабельних аргументів за замовчуванням (def fn(x=[])) і як її вирішити?",
        "category": "core",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": "Значення аргументів за замовчуванням обчислюються один раз під час завантаження та компіляції функції інтерпретатором, а не при кожному її виклику. Якщо дефолтним значенням є мутабельний об'єкт (наприклад, список []), один і той самий екземпляр списку зберігається у внутрішніх атрибутах функції і розділяється між усіма викликами. Правильний шаблон — призначити дефолтне значення None і всередині функції перевіряти if x is None: x = [].",
        "key_points": [
            "Обчислення значень за замовчуванням при визначенні функції",
            "Розділення мутабельного стану між викликами",
            "Використання sentinel-значення None та if x is None: x = []"
        ],
        "red_flags": [
            "Незнання того, коли створюється дефолтний аргумент",
            "Пропозиція залишити список у аргументах і чистити його в кінці функції"
        ]
    },
    {
        "id": "iq-python-core-3",
        "question": "Чим відрізняється генератор з yield від звичайної функції з return, і коли його обов'язково використовувати?",
        "category": "advanced",
        "difficulty": 2,
        "grade": "Strong Junior",
        "model_answer": "Звичайна функція обчислює всі значення і повертає готовий результат (наприклад, весь список), завантажуючи його повністю в RAM. Генератор повертає лінивий ітератор: оператор yield віддає по одному значенню за раз і тимчасово заморожує стан функції. Генератори критично необхідні при читанні великих файлів (гігабайти логів), пагінації мільйонів записів із БД та потоковій обробці даних, де важливе споживання пам'яті O(1).",
        "key_points": [
            "Ліниві обчислення (lazy evaluation)",
            "Збереження стану виконання та відновлення після yield",
            "Економія пам'яті: O(1) проти O(N) у списках"
        ],
        "red_flags": [
            "Твердження, що генератори працюють швидше за списки (вони оптимізують пам'ять, але не завжди CPU)",
            "Нерозуміння протоколу ітератора (__iter__, __next__)"
        ]
    },
    {
        "id": "iq-python-core-4",
        "question": "Як влаштована інкапсуляція в Python, і що насправді роблять _single_underscore та __double_underscore?",
        "category": "oop",
        "difficulty": 2,
        "grade": "Junior",
        "model_answer": "У Python немає справжніх модифікаторів доступу (private/public). Інкапсуляція базується на культурі та домовленостях розробників ('ми всі дорослі люди'). Одне підкреслення (_field) — це конвенція PEP 8, яка попереджає інших розробників, що атрибут є внутрішньою деталлю реалізації. Подвійне підкреслення (__field) вмикає Name Mangling: інтерпретатор автоматично перейменовує атрибут у _ClassName__field для запобігання випадковому конфлікту імен у дочірніх класах при успадкуванні.",
        "key_points": [
            "Конвенція _protected для внутрішніх атрибутів",
            "Механізм Name Mangling для __private",
            "Філософія мови Python щодо доступу до даних"
        ],
        "red_flags": [
            "Твердження, що __private робить атрибут фізично недоступним ззовні",
            "Використання подвійного підкреслення скрізь без розуміння Name Mangling"
        ]
    },
    {
        "id": "iq-python-core-5",
        "question": "Що таке декоратор у Python і як зберегти метадані оригінальної функції?",
        "category": "advanced",
        "difficulty": 2,
        "grade": "Strong Junior",
        "model_answer": "Декоратор — це функція вищого порядку, яка приймає іншу функцію як аргумент, додає поведінку (обгортає) та повертає нову функцію. Синтаксис @decorator є синтаксичним цукром для fn = decorator(fn). Для збереження імені (__name__), рядка документації (__doc__) та анотацій типів оригінальної функції обов'язково використовується @functools.wraps(fn) над внутрішньою функцією-обгорткою.",
        "key_points": [
            "Функції як First-Class Citizens",
            "Синтаксис @ і замикання",
            "Роль @functools.wraps у збереженні метаданих для дебагінгу"
        ],
        "red_flags": [
            "Нездатність пояснити, що робить @ без магії",
            "Забування про functools.wraps"
        ]
    },
    {
        "id": "iq-python-core-6",
        "question": "Чому виклик print() заборонено у продакшн-сервісах і як організувати правильне логування?",
        "category": "architecture",
        "difficulty": 2,
        "grade": "Strong Junior",
        "model_answer": "print() пише неструктурований текст напряму в stdout без рівнів важливості (DEBUG, INFO, ERROR), міток часу, імені мікросервісу та контексту запиту (request_id). Крім того, синхронний print блокує потік введення-виведення під навантаженням. У продакшні використовують модуль logging: налаштовують рівень логування (наприклад, INFO), структурований формат (JSON у мікросервісах) та логують винятки через logger.exception(), що автоматично додає повний стек викликів Traceback.",
        "key_points": [
            "Рівні логування (DEBUG, INFO, WARNING, ERROR, CRITICAL)",
            "Структурований контекст: час, потік, request_id",
            "logger.exception() для автоматичного збереження стеку викликів"
        ],
        "red_flags": [
            "Твердження, що print() достатньо, якщо налаштувати перенаправлення в файл",
            "Незнання рівнів модуля logging"
        ]
    }
]

REINFORCEMENT_TASKS = [
    {
        "id": "rf-python-core-1",
        "title": "Калькулятор тарифних зон кур'єрської доставки",
        "prompt": "Напишіть скрипт розрахунку вартості доставки за зонами: зона 1 — 50 грн, зона 2 — 80 грн, зона 3 — 120 грн. Якщо вага посилки перевищує 5 кг, додається 20 грн за кожен додатковий кілограм.",
        "task_kind": "code",
        "starter_code": "weight_kg = 7.5\nzone = 2\n# Розрахуйте final_delivery_cost\n"
    },
    {
        "id": "rf-python-core-2",
        "title": "Парсер рядка User-Agent веб-запиту",
        "prompt": "Дано рядок браузера raw_ua. За допомогою методів рядків визначте, чи містить запит 'Mobile', та витягніть версію браузера.",
        "task_kind": "code",
        "starter_code": "raw_ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Mobile'\n# Визначте is_mobile\n"
    },
    {
        "id": "rf-python-core-3",
        "title": "Дедуплікатор та агрегатор тегів товарів",
        "prompt": "Дано список списків тегів товарів. Створіть єдину відсортовану множину всіх унікальних тегів у нижньому регістрі.",
        "task_kind": "code",
        "starter_code": "tags_nested = [['Python', 'FastAPI'], ['fastapi', 'Docker'], ['AWS', 'python']]\n# Створіть clean_unique_tags\n"
    },
    {
        "id": "rf-python-core-4",
        "title": "Клас-контейнер кешу з обмеженням розміру (TTL Cache Stub)",
        "prompt": "Створіть клас SimpleCache з методами set(key, val) та get(key, default=None). Якщо кількість ключів перевищує max_size, видаляйте перший доданий ключ.",
        "task_kind": "code",
        "starter_code": "class SimpleCache:\n    def __init__(self, max_size=3):\n        pass\n"
    },
    {
        "id": "rf-python-core-5",
        "title": "Декоратор вимірювання часу виконання функції",
        "prompt": "Створіть декоратор measure_time, який заміряє час виконання функції за допомогою time.perf_counter() та повертає кортеж (result, elapsed_seconds).",
        "task_kind": "code",
        "starter_code": "import time\nimport functools\n\ndef measure_time(fn):\n    pass\n"
    },
    {
        "id": "rf-python-core-6",
        "title": "Оцінка Фермі: розрахунок дискового простору для бази даних",
        "prompt": "Сервіс отримує 2 мільйони замовлень на місяць. Кожен запис у БД займає 1.5 КБ. Розрахуйте необхідний обсяг диска в гігабайтах на рік з урахуванням 30% запасу під індекси.",
        "task_kind": "code",
        "starter_code": "monthly_orders = 2000000\nrow_kb = 1.5\n# Розрахуйте yearly_storage_gb\n"
    }
]
