"""
Tasks definition for Lessons 1 to 5 (18 practical tasks).
Strict rules:
- Lessons 1-3: No def, No class, No import.
- Lessons 4-5: No def, No class.
- No direct solution formulas in brief or starter_code.
- Detailed Level 1 and Level 2 hints.
- Zero emojis.
"""

TASKS_L1_L5 = [
    # --- LESSON 1 ---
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
1. Визначте базову вартість замовлених товарів до знижки та збережіть у subtotal.
2. Визначте грошовий розмір знижки, що надається покупцеві, та збережіть у discount_amount.
3. Визначте вартість товарів після вирахування знижки, яка підлягає оподаткуванню, та збережіть у taxable_amount.
4. Визначте величину податку на додану вартість для оподатковуваної суми та збережіть у tax_amount.
5. Розрахуйте фінальну суму замовлення до сплати покупцем з урахуванням вартості товарів після знижки та нарахованого податку, зберігши результат у final_total.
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

# 1. Визначте subtotal
# 2. Визначте discount_amount
# 3. Визначте taxable_amount
# 4. Визначте tax_amount
# 5. Визначте final_total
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
            {"level": 1, "content": "Згадайте базові арифметичні оператори множення (*), ділення (/) та додавання (+)."},
            {"level": 2, "content": "Формули: subtotal = item_price * quantity; discount_amount = subtotal * (discount_percent / 100); taxable_amount = subtotal - discount_amount; tax_amount = taxable_amount * tax_rate; final_total = taxable_amount + tax_amount."}
        ]
    },
    {
        "id": "py-task-server-uptime",
        "title": "Розрахунок часу безвідмовної роботи сервера",
        "target_lesson_id": "lesson-python-core-1",
        "brief": """Моніторинг інфраструктури повертає час безперервної роботи бекенд-вузла (uptime) у днях, годинах та хвилинах.
Початкові змінні:
- uptime_days = 4
- uptime_hours = 18
- uptime_minutes = 35

Ваше завдання:
1. Обчисліть повну кількість секунд, яку сумарно відпрацював сервер за вказаний період, та збережіть результат у total_seconds.
2. Обчисліть, скільки повних годин минуло за весь цей період, зберігши підсумок у total_full_hours як ціле число.
3. Знайдіть залишок хвилин після виділення повних годин та збережіть у remaining_minutes.
4. Виведіть total_seconds у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 15,
        "acceptance_criteria": [
            "Створено змінну total_seconds зі значенням 412500",
            "Створено змінну total_full_hours зі значенням 114",
            "Створено змінну remaining_minutes зі значенням 35",
            "Значення total_seconds виведено в консоль"
        ],
        "starter_code": """uptime_days = 4
uptime_hours = 18
uptime_minutes = 35

# 1. Розрахуйте total_seconds (врахуйте кількість секунд у добі, годині та хвилині)
# 2. Розрахуйте total_full_hours (використайте операцію цілочисельного ділення або переводу днів у години)
# 3. Розрахуйте remaining_minutes
# 4. Виведіть total_seconds
""",
        "test_code": """assert 'total_seconds' in locals(), "Створіть змінну total_seconds"
assert total_seconds == 412500, f"Очікувалося total_seconds == 412500, отримано {total_seconds}"
assert 'total_full_hours' in locals(), "Створіть змінну total_full_hours"
assert total_full_hours == 114, f"Очікувалося total_full_hours == 114, отримано {total_full_hours}"
assert 'remaining_minutes' in locals(), "Створіть змінну remaining_minutes"
assert remaining_minutes == 35, f"Очікувалося remaining_minutes == 35, отримано {remaining_minutes}"
""",
        "solution_code": """uptime_days = 4
uptime_hours = 18
uptime_minutes = 35

total_seconds = (uptime_days * 24 * 3600) + (uptime_hours * 3600) + (uptime_minutes * 60)
total_full_hours = (uptime_days * 24) + uptime_hours
remaining_minutes = uptime_minutes

print(total_seconds)
""",
        "solution_explanation": "Переведення одиниць часу в секунди: 4 дні це 345600 сек, 18 годин — 64800 сек, 35 хв — 2100 сек. Сума становить 412500 секунд.",
        "hints": [
            {"level": 1, "content": "Зверніть увагу на коефіцієнти переводу: 1 день = 86400 сек, 1 година = 3600 сек, 1 хвилина = 60 сек."},
            {"level": 2, "content": "Формула: total_seconds = (uptime_days * 86400) + (uptime_hours * 3600) + (uptime_minutes * 60); total_full_hours = uptime_days * 24 + uptime_hours."}
        ]
    },

    # --- LESSON 2: Рядки, індексація, зрізи та методи ---
    {
        "id": "py-task-username-validator",
        "title": "Очищення та валідація контактних даних користувача",
        "target_lesson_id": "lesson-python-core-2",
        "brief": """Під час реєстрації користувача сервер отримує сирі текстові дані з форми.
Початкові змінні:
- raw_email = '   Alex.Petrov@Company.COM \\n\\t'
- raw_phone = '+38 (050) 123-45-67'

Ваше завдання:
1. Очистіть raw_email від небажаних пробільних символів на початку та в кінці й уніфікуйте регістр символів до нижнього. Збережіть результат у clean_email.
2. Виділіть ім'я користувача username з clean_email, взявши текстову частину, яка передує символу домену.
3. Очистіть номер телефону raw_phone від усіх службових символів форматування (знака плюса, дужок, дефісів та пробілів), залишивши суто цифровий рядок, та збережіть результат у digits_only_phone.
4. Виведіть clean_email, username та digits_only_phone у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "clean_email містить 'alex.petrov@company.com'",
            "username містить 'alex.petrov'",
            "digits_only_phone містить '380501234567'",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_email = '   Alex.Petrov@Company.COM \\n\\t'
raw_phone = '+38 (050) 123-45-67'

# 1. Очистіть raw_email та збережіть у clean_email
# 2. Витягніть username до символу '@'
# 3. Очистіть raw_phone від символів '+', '(', ')', '-', ' ' та збережіть у digits_only_phone
# 4. Виведіть результати
""",
        "test_code": """assert 'clean_email' in locals(), "Створіть змінну clean_email"
assert clean_email == 'alex.petrov@company.com', f"Очікувалося 'alex.petrov@company.com', отримано '{clean_email}'"
assert 'username' in locals(), "Створіть змінну username"
assert username == 'alex.petrov', f"Очікувалося 'alex.petrov', отримано '{username}'"
assert 'digits_only_phone' in locals(), "Створіть змінну digits_only_phone"
assert digits_only_phone == '380501234567', f"Очікувалося '380501234567', отримано '{digits_only_phone}'"
""",
        "solution_code": """raw_email = '   Alex.Petrov@Company.COM \\n\\t'
raw_phone = '+38 (050) 123-45-67'

clean_email = raw_email.strip().lower()
username = clean_email.split('@')[0]
digits_only_phone = (
    raw_phone.replace('+', '')
    .replace('(', '')
    .replace(')', '')
    .replace('-', '')
    .replace(' ', '')
)

print(clean_email, username, digits_only_phone)
""",
        "solution_explanation": "Методи .strip() та .lower() нормалізують email. Витягнення частини до @ виконується через split('@')[0]. Телефон очищується ланцюжком викликів .replace().",
        "hints": [
            {"level": 1, "content": "Для очищення пробілів і регістра використовуйте strip() і lower(). Для розділення рядка зверніть увагу на метод split()."},
            {"level": 2, "content": "Використайте: clean_email = raw_email.strip().lower(); username = clean_email.split('@')[0]; digits_only_phone = raw_phone.replace('+', '').replace('(', '').replace(')', '').replace('-', '').replace(' ', '')"}
        ]
    },
    {
        "id": "py-task-str-slugify",
        "title": "Генерація URL-ідентифікатора (слагу) для статті блогу",
        "target_lesson_id": "lesson-python-core-2",
        "brief": """При публікації статті блогу бекенд генерує людинозрозумілий URL-фрагмент (slug) із заголовка.
Початкова змінна:
- raw_title = '   AsyncIO Architecture in Python 3.14: Full Guide!   '

Ваше завдання:
1. Приберіть зайві початкові та кінцеві пробіли у raw_title та зведіть текст до нижнього регістру.
2. Видаліть знаки оклику '!' та двокрапки ':'.
3. Замініть усі одинарні пробіли між словами на дефіси '-'.
4. Замініть можливі подвійні дефіси '--' на одинарний дефіс '-'.
5. Збережіть фінальний рядок у змінну clean_slug та виведіть її в консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "Створено clean_slug зі значенням 'asyncio-architecture-in-python-3.14-full-guide'",
            "Виведено clean_slug у консоль"
        ],
        "starter_code": """raw_title = '   AsyncIO Architecture in Python 3.14: Full Guide!   '

# 1. Нормалізуйте заголовок (пробіли, регістр, пунктуація, дефіси)
# 2. Збережіть результат у clean_slug
# 3. Виведіть clean_slug
""",
        "test_code": """assert 'clean_slug' in locals(), "Створіть clean_slug"
assert clean_slug == 'asyncio-architecture-in-python-3.14-full-guide', f"Отримано: {clean_slug}"
""",
        "solution_code": """raw_title = '   AsyncIO Architecture in Python 3.14: Full Guide!   '

clean_slug = (
    raw_title.strip()
    .lower()
    .replace('!', '')
    .replace(':', '')
    .replace(' ', '-')
    .replace('--', '-')
)

print(clean_slug)
""",
        "solution_explanation": "Послідовний ланцюжок методів strip(), lower() та replace() видаляє пунктуацію та формує валідний URL-slug без пробілів.",
        "hints": [
            {"level": 1, "content": "Використовуйте ланцюжок викликів методів strip(), lower() та replace()."},
            {"level": 2, "content": "Спробуйте: raw_title.strip().lower().replace('!', '').replace(':', '').replace(' ', '-').replace('--', '-')"}
        ]
    },
    {
        "id": "py-task-str-card-mask",
        "title": "Маскування номера банківської картки для квитанції",
        "target_lesson_id": "lesson-python-core-2",
        "brief": """Відповідно до стандарту безпеки PCI DSS у платіжних квитанціях заборонено показувати повний номер картки.
Початкова змінна:
- card_number = "4111222233334444"

Ваше завдання:
1. За допомогою зрізів рядків витягніть перші 6 цифр картки (BIN банку).
2. Витягніть останні 4 цифри картки та збережіть їх окремо у змінну last_four.
3. Сформуйте замаскований рядок masked_card, у якому між першими 6 та останніми 4 цифрами знаходиться рівно 6 зірочок '******'.
4. Сформуйте рядок повідомлення receipt_msg у форматі f-string: 'Card: <masked_card> (ending in <last_four>)'.
5. Виведіть receipt_msg у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "last_four дорівнює '4444'",
            "masked_card дорівнює '411122******4444'",
            "receipt_msg дорівнює 'Card: 411122******4444 (ending in 4444)'",
            "Виведено receipt_msg у консоль"
        ],
        "starter_code": """card_number = "4111222233334444"

# 1. Витягніть останні 4 цифри у last_four за допомогою від'ємного зрізу
# 2. Сформуйте masked_card з 6 зірочками посередині
# 3. Сформуйте receipt_msg за допомогою f-рядка
# 4. Виведіть receipt_msg
""",
        "test_code": """assert 'last_four' in locals(), "Створіть last_four"
assert last_four == '4444', f"Очікувалося '4444', отримано '{last_four}'"
assert 'masked_card' in locals(), "Створіть masked_card"
assert masked_card == '411122******4444', f"Очікувалося '411122******4444', отримано '{masked_card}'"
assert 'receipt_msg' in locals(), "Створіть receipt_msg"
assert receipt_msg == 'Card: 411122******4444 (ending in 4444)', f"Отримано: '{receipt_msg}'"
""",
        "solution_code": """card_number = "4111222233334444"

first_six = card_number[:6]
last_four = card_number[-4:]
masked_card = f"{first_six}******{last_four}"
receipt_msg = f"Card: {masked_card} (ending in {last_four})"

print(receipt_msg)
""",
        "solution_explanation": "Зріз [:6] бере перші шість символів, зріз [-4:] бере останні чотири. Поєднання через f-string формує безпечний замаскований номер картки.",
        "hints": [
            {"level": 1, "content": "Зрізи [start:end] дозволяють брати початок рядка, а від'ємний індекс [-4:] повертає кінець рядка."},
            {"level": 2, "content": "Використайте: card_number[:6] + '******' + card_number[-4:]"}
        ]
    },
    {
        "id": "py-task-str-log-parser",
        "title": "Парсинг структурованого запису веб-сервера",
        "target_lesson_id": "lesson-python-core-2",
        "brief": """Сервер фіксує кожен вхідний запит у стандартному форматі логу.
Початкова змінна:
- raw_log = "2026-09-26 | GET | /api/v1/users/profile | 200 | 142ms"

Ваше завдання:
1. Розбийте рядок логу на окремі сегменти за роздільником ' | '.
2. Збережіть HTTP-метод у змінну http_method (наприклад, 'GET').
3. Збережіть шлях ендпоінта у змінну endpoint_path.
4. Збережіть статус-код як рядок у status_code_str.
5. Збережіть тривалість запиту без текстового суфікса 'ms' у змінну duration_ms_str (лише числове значення у вигляді рядка).
6. Виведіть http_method, endpoint_path, status_code_str та duration_ms_str у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "http_method дорівнює 'GET'",
            "endpoint_path дорівнює '/api/v1/users/profile'",
            "status_code_str дорівнює '200'",
            "duration_ms_str дорівнює '142'",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_log = "2026-09-26 | GET | /api/v1/users/profile | 200 | 142ms"

# 1. Розбийте raw_log за роздільником
# 2. Збережіть http_method, endpoint_path, status_code_str
# 3. Витягніть числове значення мілісекунд у duration_ms_str
# 4. Виведіть отримані поля
""",
        "test_code": """assert 'http_method' in locals(), "Створіть http_method"
assert http_method == 'GET', f"Очікувалося 'GET', отримано '{http_method}'"
assert 'endpoint_path' in locals(), "Створіть endpoint_path"
assert endpoint_path == '/api/v1/users/profile', f"Очікувалося '/api/v1/users/profile', отримано '{endpoint_path}'"
assert 'status_code_str' in locals(), "Створіть status_code_str"
assert status_code_str == '200', f"Очікувалося '200', отримано '{status_code_str}'"
assert 'duration_ms_str' in locals(), "Створіть duration_ms_str"
assert duration_ms_str == '142', f"Очікувалося '142', отримано '{duration_ms_str}'"
""",
        "solution_code": """raw_log = "2026-09-26 | GET | /api/v1/users/profile | 200 | 142ms"

parts = raw_log.split(" | ")
http_method = parts[1].strip()
endpoint_path = parts[2].strip()
status_code_str = parts[3].strip()
duration_ms_str = parts[4].replace("ms", "").strip()

print(http_method, endpoint_path, status_code_str, duration_ms_str)
""",
        "solution_explanation": "Метод split(' | ') розбиває лог на частини. Індекси [1], [2], [3] та [4] дають доступ до полів, а replace('ms', '') прибирає одиниці виміру.",
        "hints": [
            {"level": 1, "content": "Скористайтеся методом split(' | ') для отримання списку частин і зверніться до елементів за індексами."},
            {"level": 2, "content": "Частини: parts = raw_log.split(' | '); parts[1] - метод, parts[2] - шлях, parts[3] - статус, parts[4].replace('ms', '') - тривалість."}
        ]
    },

    # --- LESSON 3: Булева логіка, оператори порівняння та розгалуження ---
    {
        "id": "py-task-discount-checker",
        "title": "Розрахунок персональної знижки клієнта за промокодом",
        "target_lesson_id": "lesson-python-core-3",
        "brief": """Сервіс замовлень обчислює знижку та можливість безкоштовної доставки на основі правил лояльності.
Початкові дані:
- order_amount = 1250.0
- is_subscriber = True
- promo_code = "SALE20"

Правила нарахування знижки:
- Якщо promo_code дорівнює "SALE20", надається 20% знижки.
- Інакше, якщо клієнт є підписником (is_subscriber) і сума замовлення order_amount не менша за 1000.0, надається 15% знижки.
- Інакше, якщо сума замовлення не менша за 500.0, надається 5% знижки.
- У всіх інших випадках знижка становить 0%.

Правила доставки:
- Доставка безкоштовна (is_free_shipping = True), якщо фінальна сума до сплати не менша за 1000.0 АБО клієнт є підписником.

Ваше завдання:
1. Визначте відсоток знижки discount_percent згідно з правилами.
2. Розрахуйте підсумкову вартість до сплати final_cost з урахуванням знижки.
3. Визначте булеве значення is_free_shipping.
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

# 1. Визначте discount_percent через розгалуження
# 2. Розрахуйте final_cost
# 3. Визначте is_free_shipping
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
        "solution_explanation": "Перевірка промокоду має найвищий пріоритет, даючи 20% знижки. Сума зменшується на 20%, а статус підписника гарантує безкоштовну доставку.",
        "hints": [
            {"level": 1, "content": "Використовуйте конструкцію if / elif / else. Для доставки об'єднайте умови через логічний оператор or."},
            {"level": 2, "content": "Умова: if promo_code == 'SALE20': discount_percent = 20 ... final_cost = order_amount - (order_amount * discount_percent / 100); is_free_shipping = (final_cost >= 1000.0) or is_subscriber"}
        ]
    },
    {
        "id": "py-task-access-control",
        "title": "Багаторівнева перевірка прав доступу користувача (RBAC)",
        "target_lesson_id": "lesson-python-core-3",
        "brief": """Шлюз авторизації перевіряє право користувача на виконання адміністративної дії.
Початкові змінні:
- user_role = "moderator"
- is_email_verified = True
- is_blocked = False
- required_role = "admin"

Бізнес-правила доступу:
1. Якщо обліковий запис заблоковано (is_blocked є True), доступ заборонено: access_status = "account_blocked", has_access = False.
2. Якщо email не підтверджено (is_email_verified є False), доступ заборонено: access_status = "email_not_verified", has_access = False.
3. Якщо роль користувача не відповідає необхідній (user_role != required_role), доступ заборонено: access_status = "insufficient_role", has_access = False.
4. У разі виконання всіх вимог: access_status = "granted", has_access = True.

Ваше завдання:
1. За допомогою розгалуження визначте значення access_status та has_access.
2. Виведіть access_status та has_access у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "access_status дорівнює 'insufficient_role'",
            "has_access дорівнює False",
            "Виведено результати у консоль"
        ],
        "starter_code": """user_role = "moderator"
is_email_verified = True
is_blocked = False
required_role = "admin"

# 1. Перевірте умови доступу та встановіть access_status і has_access
# 2. Виведіть результати
""",
        "test_code": """assert 'access_status' in locals(), "Створіть access_status"
assert access_status == 'insufficient_role', f"Очікувалося 'insufficient_role', отримано '{access_status}'"
assert 'has_access' in locals(), "Створіть has_access"
assert has_access is False, f"Очікувалося False, отримано {has_access}"
""",
        "solution_code": """user_role = "moderator"
is_email_verified = True
is_blocked = False
required_role = "admin"

if is_blocked:
    access_status = "account_blocked"
    has_access = False
elif not is_email_verified:
    access_status = "email_not_verified"
    has_access = False
elif user_role != required_role:
    access_status = "insufficient_role"
    has_access = False
else:
    access_status = "granted"
    has_access = True

print(access_status, has_access)
""",
        "solution_explanation": "Перевірки виконуються послідовно від найбільш критичних блокувань до відповідності ролі користувача.",
        "hints": [
            {"level": 1, "content": "Почніть з перевірки блокування (if is_blocked:), далі перевірте підтвердження пошти (elif not is_email_verified:)."},
            {"level": 2, "content": "Структура: if is_blocked: ... elif not is_email_verified: ... elif user_role != required_role: ... else: ..."}
        ]
    },
    {
        "id": "py-task-http-classifier",
        "title": "Маршрутизація помилок HTTP та політика повторних спроб",
        "target_lesson_id": "lesson-python-core-3",
        "brief": """Клієнт мікросервісу аналізує отриманий числовий HTTP-код відповіді.
Початкова змінна:
- status_code = 503

Вимоги до класифікації:
1. Визначте категорію category:
   - Від 200 до 299 включно -> "success"
   - Від 400 до 499 включно -> "client_error"
   - Від 500 до 599 включно -> "server_error"
   - Усі інші значення -> "other"
2. Визначте булеву ознаку can_retry (чи має сенс надсилати повторний запит):
   - Повторні спроби дозволені тільки для тимчасових збоїв: якщо статус дорівнює 429, 502, 503 або 504. У цих випадках can_retry = True.
   - Для всіх інших статусів can_retry = False.
3. Виведіть category та can_retry у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "category дорівнює 'server_error'",
            "can_retry дорівнює True",
            "Виведено category та can_retry у консоль"
        ],
        "starter_code": """status_code = 503

# 1. Визначте category для status_code
# 2. Визначте can_retry
# 3. Виведіть результати
""",
        "test_code": """assert 'category' in locals(), "Створіть category"
assert category == 'server_error', f"Очікувалося 'server_error', отримано '{category}'"
assert 'can_retry' in locals(), "Створіть can_retry"
assert can_retry is True, "can_retry має бути True для коду 503"
""",
        "solution_code": """status_code = 503

if 200 <= status_code <= 299:
    category = "success"
elif 400 <= status_code <= 499:
    category = "client_error"
elif 500 <= status_code <= 599:
    category = "server_error"
else:
    category = "other"

can_retry = status_code in (429, 502, 503, 504)

print(category, can_retry)
""",
        "solution_explanation": "Подвійні оператори порівняння 500 <= status_code <= 599 точно класифікують діапазон, а оператор in визначає придатність до повтору.",
        "hints": [
            {"level": 1, "content": "У Python можна писати зручні ланцюжкові порівняння, наприклад: 500 <= status_code <= 599."},
            {"level": 2, "content": "Для can_retry використайте перевірку: status_code in (429, 502, 503, 504) або ланцюжок or."}
        ]
    },
    {
        "id": "py-task-credit-scoring",
        "title": "Скоринг кредитоспроможності позичальника",
        "target_lesson_id": "lesson-python-core-3",
        "brief": """Фінтех-сервіс розраховує погодження кредитної заявки за фінансовими лімітами.
Початкові змінні:
- monthly_income = 48000.0
- requested_amount = 100000.0
- credit_score = 710
- has_defaults = False

Правила оцінки:
1. Якщо позичальник має невиконані зобов'язання (has_defaults є True), заявка автоматично відхиляється:
   is_approved = False, approved_limit = 0.0, tier = "rejected".
2. Якщо credit_score >= 700 та щомісячний дохід становить не менше 30% від суми кредиту:
   is_approved = True, approved_limit = requested_amount, tier = "prime".
3. Якщо credit_score >= 600 та щомісячний дохід становить не менше 20% від суми кредиту:
   is_approved = True, approved_limit = requested_amount * 0.75, tier = "standard".
4. У всіх інших випадках:
   is_approved = False, approved_limit = 0.0, tier = "rejected".

Ваше завдання:
1. Реалізуйте алгоритм перевірки та збережіть is_approved, approved_limit та tier.
2. Виведіть отримані значення у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "is_approved дорівнює True",
            "approved_limit дорівнює 100000.0",
            "tier дорівнює 'prime'",
            "Виведено результати у консоль"
        ],
        "starter_code": """monthly_income = 48000.0
requested_amount = 100000.0
credit_score = 710
has_defaults = False

# 1. Реалізуйте правила скорингу
# 2. Визначте is_approved, approved_limit, tier
# 3. Виведіть результати
""",
        "test_code": """assert 'is_approved' in locals(), "Створіть is_approved"
assert is_approved is True, f"Очікувалося is_approved == True, отримано {is_approved}"
assert 'approved_limit' in locals(), "Створіть approved_limit"
assert approved_limit == 100000.0, f"Очікувалося approved_limit == 100000.0, отримано {approved_limit}"
assert 'tier' in locals(), "Створіть tier"
assert tier == 'prime', f"Очікувалося tier == 'prime', отримано '{tier}'"
""",
        "solution_code": """monthly_income = 48000.0
requested_amount = 100000.0
credit_score = 710
has_defaults = False

if has_defaults:
    is_approved = False
    approved_limit = 0.0
    tier = "rejected"
elif credit_score >= 700 and (monthly_income >= requested_amount * 0.30):
    is_approved = True
    approved_limit = requested_amount
    tier = "prime"
elif credit_score >= 600 and (monthly_income >= requested_amount * 0.20):
    is_approved = True
    approved_limit = requested_amount * 0.75
    tier = "standard"
else:
    is_approved = False
    approved_limit = 0.0
    tier = "rejected"

print(is_approved, approved_limit, tier)
""",
        "solution_explanation": "За відсутності дефолтів та високого балу (710 >= 700) дохід 48000 перевищує 30000 (30% від 100000), тому призначається категорія prime на повну суму.",
        "hints": [
            {"level": 1, "content": "Перевіряйте умови у порядку спадання критеріїв надійності позичальника."},
            {"level": 2, "content": "Умова prime: elif credit_score >= 700 and (monthly_income >= requested_amount * 0.30): approved_limit = requested_amount; tier = 'prime'"}
        ]
    },

    # --- LESSON 4: Цикли в Python ---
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
   - Якщо транзакція перевищує ліміт підозрілості (tx > fraud_limit), зафіксуйте flag_triggered = True і негайно зупиніть подальшу обробку циклу.
   - Усі інші валідні транзакції додавайте до накопичувальної суми valid_total, а кількість врахованих транзакцій фіксуйте у valid_count.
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

# 1. Обробіть транзакції у циклі for
# 2. Використайте continue для tx <= 0
# 3. Використайте break при tx > fraud_limit
# 4. Акумулюйте валідні транзакції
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
        "solution_explanation": "Оператор continue ігнорує непотрібні значення без зупинки циклу, а break перериває роботу при першій підозрілій транзакції (2000.0).",
        "hints": [
            {"level": 1, "content": "continue пропускає поточну ітерацію, break повністю виходить з циклу."},
            {"level": 2, "content": "for tx in transactions: if tx <= 0: continue; if tx > fraud_limit: flag_triggered = True; break; valid_total += tx; valid_count += 1"}
        ]
    },
    {
        "id": "py-task-batch-processor",
        "title": "Пакетна обробка черги повідомлень з лімітом збоїв",
        "target_lesson_id": "lesson-python-core-4",
        "brief": """Воркер черги повідомлень обробляє пачку ідентифікаторів завдань.
Початкові дані:
- job_queue = [101, 102, -1, 104, -1, -1, 107, 108]
- max_consecutive_errors = 2

Особливості обробки:
- Додатні числа представляють успішні завдання.
- Від'ємне число -1 позначає збій обробки конкретного завдання.
- Якщо кількість поспіль зафіксованих помилок досягає max_consecutive_errors, воркер має негайно перервати роботу аварійним виходом.
- Кожна успішна операція скидає лічильник послідовних збоїв до нуля.

Ваше завдання:
1. Обробіть елементи job_queue у циклі for.
2. Підраховуйте кількість успішно виконаних завдань у processed_jobs.
3. Якщо сталася аварійна зупинка через серію помилок, встановіть is_aborted = True, інакше збережіть False.
4. Виведіть processed_jobs та is_aborted у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "processed_jobs дорівнює 3 (завдання 101, 102, 104)",
            "is_aborted дорівнює True",
            "Виведено результати у консоль"
        ],
        "starter_code": """job_queue = [101, 102, -1, 104, -1, -1, 107, 108]
max_consecutive_errors = 2

processed_jobs = 0
consecutive_errors = 0
is_aborted = False

# 1. Обробіть job_queue у циклі
# 2. Відстежуйте consecutive_errors
# 3. Зупиніть цикл, якщо ліміт помилок досягнуто
# 4. Виведіть processed_jobs та is_aborted
""",
        "test_code": """assert 'processed_jobs' in locals(), "Створіть processed_jobs"
assert processed_jobs == 3, f"Очікувалося 3, отримано {processed_jobs}"
assert 'is_aborted' in locals(), "Створіть is_aborted"
assert is_aborted is True, f"Очікувалося is_aborted == True, отримано {is_aborted}"
""",
        "solution_code": """job_queue = [101, 102, -1, 104, -1, -1, 107, 108]
max_consecutive_errors = 2

processed_jobs = 0
consecutive_errors = 0
is_aborted = False

for job in job_queue:
    if job == -1:
        consecutive_errors += 1
        if consecutive_errors >= max_consecutive_errors:
            is_aborted = True
            break
    else:
        consecutive_errors = 0
        processed_jobs += 1

print(processed_jobs, is_aborted)
""",
        "solution_explanation": "Завдання 101, 102 успішні, потім 1 помилка (consecutive=1), завдання 104 скидає лічильник на 0. Далі йдуть дві помилки поспіль (-1, -1), що викликає переривання циклу.",
        "hints": [
            {"level": 1, "content": "При успішному завданні скидайте лічильник помилок consecutive_errors = 0."},
            {"level": 2, "content": "if job == -1: consecutive_errors += 1 ... if consecutive_errors >= max_consecutive_errors: is_aborted = True; break"}
        ]
    },
    {
        "id": "py-task-rate-limit-backoff",
        "title": "Експоненційне очікування при повторних запитах (Backoff)",
        "target_lesson_id": "lesson-python-core-4",
        "brief": """Мережевий клієнт використовує стратегію експоненційного очікування при збоях зв'язку.
Початкові змінні:
- max_attempts = 4
- base_delay_seconds = 2

Правила формування затримок:
- Для кожної спроби від 0 до (max_attempts - 1) час очікування обчислюється як основа, піднесена до степеня номера спроби.
- Необхідно зібрати всі інтервали затримок у список delays_list, а їх суму зберегти у total_backoff_time.

Ваше завдання:
1. За допомогою циклу for та вбудованої функції range() розрахуйте інтервали очікування.
2. Сформуйте список delays_list та сумарний час total_backoff_time.
3. Виведіть delays_list та total_backoff_time у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "delays_list містить [1, 2, 4, 8] (тобто 2**0, 2**1, 2**2, 2**3)",
            "total_backoff_time дорівнює 15",
            "Виведено результати у консоль"
        ],
        "starter_code": """max_attempts = 4
base_delay_seconds = 2

delays_list = []
total_backoff_time = 0

# 1. Цикл for attempt in range(max_attempts):
# 2. Розрахуйте затримку для спроби та збережіть у delays_list
# 3. Підрахуйте total_backoff_time
# 4. Виведіть результати
""",
        "test_code": """assert 'delays_list' in locals(), "Створіть delays_list"
assert delays_list == [1, 2, 4, 8], f"Очікувалося [1, 2, 4, 8], отримано {delays_list}"
assert 'total_backoff_time' in locals(), "Створіть total_backoff_time"
assert total_backoff_time == 15, f"Очікувалося 15, отримано {total_backoff_time}"
""",
        "solution_code": """max_attempts = 4
base_delay_seconds = 2

delays_list = []
total_backoff_time = 0

for attempt in range(max_attempts):
    delay = base_delay_seconds ** attempt
    delays_list.append(delay)
    total_backoff_time += delay

print(delays_list, total_backoff_time)
""",
        "solution_explanation": "Експоненційне зростання 2**0 = 1, 2**1 = 2, 2**2 = 4, 2**3 = 8 дає суму 15 секунд очікування між спробами.",
        "hints": [
            {"level": 1, "content": "Використовуйте оператор піднесення до степеня ** та метод списку .append()."},
            {"level": 2, "content": "for attempt in range(max_attempts): delay = base_delay_seconds ** attempt; delays_list.append(delay); total_backoff_time += delay"}
        ]
    },
    {
        "id": "py-task-inventory-audit",
        "title": "Аудит складських залишків із виявленням дефіциту",
        "target_lesson_id": "lesson-python-core-4",
        "brief": """Система складського обліку зберігає кількість одиниць товарів на полицях.
Початкові дані:
- inventory = [150, 0, 42, 8, 0, 200, 5, 12]
- low_stock_threshold = 10

Ваше завдання:
1. За допомогою циклу та функції enumerate() проаналізуйте позиції складу:
   - Якщо залишок дорівнює нулю, додайте номер полиці (індекс) до списку zero_stock_shelves.
   - Якщо залишок більший за нуль, але менший за ліміт low_stock_threshold, додайте індекс до списку critical_shelves.
2. Виведіть zero_stock_shelves та critical_shelves у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "zero_stock_shelves містить індекси [1, 4]",
            "critical_shelves містить індекси [3, 6]",
            "Виведено результати у консоль"
        ],
        "starter_code": """inventory = [150, 0, 42, 8, 0, 200, 5, 12]
low_stock_threshold = 10

zero_stock_shelves = []
critical_shelves = []

# 1. Обробіть inventory за допомогою enumerate
# 2. Додайте індекси до відповідних списків
# 3. Виведіть результати
""",
        "test_code": """assert 'zero_stock_shelves' in locals(), "Створіть zero_stock_shelves"
assert zero_stock_shelves == [1, 4], f"Очікувалося [1, 4], отримано {zero_stock_shelves}"
assert 'critical_shelves' in locals(), "Створіть critical_shelves"
assert critical_shelves == [3, 6], f"Очікувалося [3, 6], отримано {critical_shelves}"
""",
        "solution_code": """inventory = [150, 0, 42, 8, 0, 200, 5, 12]
low_stock_threshold = 10

zero_stock_shelves = []
critical_shelves = []

for shelf_index, stock in enumerate(inventory):
    if stock == 0:
        zero_stock_shelves.append(shelf_index)
    elif stock < low_stock_threshold:
        critical_shelves.append(shelf_index)

print(zero_stock_shelves, critical_shelves)
""",
        "solution_explanation": "Функція enumerate(inventory) повертає пари (індекс, значення), що дозволяє фіксувати точні позиції полиць із нульовим та критичним залишком.",
        "hints": [
            {"level": 1, "content": "Функція enumerate() повертає індекс та поточний елемент: for idx, val in enumerate(...):"},
            {"level": 2, "content": "for shelf_index, stock in enumerate(inventory): if stock == 0: zero_stock_shelves.append(shelf_index) elif stock < low_stock_threshold: critical_shelves.append(shelf_index)"}
        ]
    },

    # --- LESSON 5: Списки та включення списків (List Comprehensions) ---
    {
        "id": "py-task-cart-summary",
        "title": "Агрегація цін та підрахунок середнього чека",
        "target_lesson_id": "lesson-python-core-5",
        "brief": """Сервіс аналітики обробляє ціни товарів у замовленні клієнта.
Початкові дані:
- prices = [120.0, 450.0, 80.0, 950.0, 320.0]

Ваше завдання:
1. За допомогою вбудованої функції sum() знайдіть загальну вартість усіх товарів у total_cart_sum.
2. За допомогою функції len() знайдіть кількість товарів у total_items_count.
3. Знайдіть середню вартість товару average_item_price та округліть її до 2 знаків після коми.
4. За допомогою спискового включення (List Comprehension) сформуйте список expensive_items_prices, до якого увійдуть тільки ті ціни, що строго перевищують середню вартість average_item_price.
5. Знайдіть мінімальну та максимальну ціну в списку (min_price та max_price).
6. Виведіть total_cart_sum, average_item_price, expensive_items_prices, min_price та max_price у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "total_cart_sum дорівнює 1920.0",
            "total_items_count дорівнює 5",
            "average_item_price дорівнює 384.0",
            "expensive_items_prices містить [450.0, 950.0]",
            "min_price дорівнює 80.0, max_price дорівнює 950.0",
            "Виведено результати у консоль"
        ],
        "starter_code": """prices = [120.0, 450.0, 80.0, 950.0, 320.0]

# 1. Розрахуйте total_cart_sum та total_items_count
# 2. Розрахуйте average_item_price
# 3. Сформуйте expensive_items_prices через List Comprehension
# 4. Знайдіть min_price та max_price
# 5. Виведіть результати
""",
        "test_code": """assert 'total_cart_sum' in locals(), "Створіть total_cart_sum"
assert total_cart_sum == 1920.0, f"Очікувалося 1920.0, отримано {total_cart_sum}"
assert 'average_item_price' in locals(), "Створіть average_item_price"
assert average_item_price == 384.0, f"Очікувалося 384.0, отримано {average_item_price}"
assert 'expensive_items_prices' in locals(), "Створіть expensive_items_prices"
assert expensive_items_prices == [450.0, 950.0], f"Очікувалося [450.0, 950.0], отримано {expensive_items_prices}"
assert 'min_price' in locals(), "Створіть min_price"
assert min_price == 80.0, f"Очікувалося 80.0, отримано {min_price}"
assert 'max_price' in locals(), "Створіть max_price"
assert max_price == 950.0, f"Очікувалося 950.0, отримано {max_price}"
""",
        "solution_code": """prices = [120.0, 450.0, 80.0, 950.0, 320.0]

total_cart_sum = sum(prices)
total_items_count = len(prices)
average_item_price = round(total_cart_sum / total_items_count, 2)
expensive_items_prices = [p for p in prices if p > average_item_price]
min_price = min(prices)
max_price = max(prices)

print(total_cart_sum, average_item_price, expensive_items_prices, min_price, max_price)
""",
        "solution_explanation": "Вбудовані функції sum(), len(), min(), max() ефективно агрегують список, а list comprehension відбирає товари, дорожчі за середній чек (384.0).",
        "hints": [
            {"level": 1, "content": "Використовуйте стандартні функції sum(), len(), min(), max(). Для фільтрації застосуйте [x for x in prices if ...]."},
            {"level": 2, "content": "Синтаксис включення: expensive_items_prices = [p for p in prices if p > average_item_price]"}
        ]
    },
    {
        "id": "py-task-metric-outliers",
        "title": "Фільтрація аномальних показників затримки API (Latency Outliers)",
        "target_lesson_id": "lesson-python-core-5",
        "brief": """Метрики системи зберігають час відповіді ендпоінта у мілісекундах.
Початкові дані:
- raw_latencies = [120, 145, 130, 850, 140, 920, 115, 150]
- outlier_limit = 500

Ваше завдання:
1. За допомогою спискового включення відфільтруйте список, залишивши у valid_latencies тільки значення, що не перевищують ліміт аномалії outlier_limit.
2. Обчисліть середній час нормальних відповідей avg_normal_latency як суму, поділену на кількість значень у valid_latencies, округливши до 1 знака після коми.
3. Знайдіть кількість відкинутих аномальних значень у outliers_count.
4. Виведіть valid_latencies, avg_normal_latency та outliers_count у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "valid_latencies містить [120, 145, 130, 140, 115, 150]",
            "avg_normal_latency дорівнює 133.3",
            "outliers_count дорівнює 2",
            "Виведено результати у консоль"
        ],
        "starter_code": """raw_latencies = [120, 145, 130, 850, 140, 920, 115, 150]
outlier_limit = 500

# 1. Відфільтруйте валідні затримки через List Comprehension
# 2. Розрахуйте avg_normal_latency
# 3. Обчисліть outliers_count
# 4. Виведіть результати
""",
        "test_code": """assert 'valid_latencies' in locals(), "Створіть valid_latencies"
assert valid_latencies == [120, 145, 130, 140, 115, 150], f"Очікувалося [120, 145, 130, 140, 115, 150], отримано {valid_latencies}"
assert 'avg_normal_latency' in locals(), "Створіть avg_normal_latency"
assert avg_normal_latency == 133.3, f"Очікувалося 133.3, отримано {avg_normal_latency}"
assert 'outliers_count' in locals(), "Створіть outliers_count"
assert outliers_count == 2, f"Очікувалося 2, отримано {outliers_count}"
""",
        "solution_code": """raw_latencies = [120, 145, 130, 850, 140, 920, 115, 150]
outlier_limit = 500

valid_latencies = [lat for lat in raw_latencies if lat <= outlier_limit]
avg_normal_latency = round(sum(valid_latencies) / len(valid_latencies), 1)
outliers_count = len(raw_latencies) - len(valid_latencies)

print(valid_latencies, avg_normal_latency, outliers_count)
""",
        "solution_explanation": "List comprehension відсікає аномальні сплески мережі (850, 920), дозволяючи розрахувати релевантний середній час відповіді.",
        "hints": [
            {"level": 1, "content": "Використовуйте [x for x in raw_latencies if x <= outlier_limit]. Кількість викидів — різниця довжин списків."},
            {"level": 2, "content": "valid_latencies = [lat for lat in raw_latencies if lat <= outlier_limit]; outliers_count = len(raw_latencies) - len(valid_latencies)"}
        ]
    },
    {
        "id": "py-task-catalog-pagination",
        "title": "Сортування та пагінація товарів каталогу",
        "target_lesson_id": "lesson-python-core-5",
        "brief": """API каталогу інтернет-магазину повертає відсортовані ціни для запитаної сторінки.
Початкові змінні:
- prices = [450, 120, 890, 230, 150, 700, 310]
- page = 2
- page_size = 3

Правила пагінації:
- Сторінки нумеруються з 1.
- Для сторінки page та розміру page_size індекс початку обчислюється з урахуванням того, скільки елементів уже показано на попередніх сторінках.
- Індекс кінця дорівнює індексу початку плюс розмір сторінки.

Ваше завдання:
1. Створіть новий відсортований за зростанням список цін sorted_prices за допомогою вбудованої функції sorted().
2. За допомогою зрізу списку витягніть елементи для сторінки page у список page_items.
3. Виведіть sorted_prices та page_items у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "sorted_prices містить [120, 150, 230, 310, 450, 700, 890]",
            "page_items містить [310, 450, 700] (2-га сторінка по 3 елементи)",
            "Виведено результати у консоль"
        ],
        "starter_code": """prices = [450, 120, 890, 230, 150, 700, 310]
page = 2
page_size = 3

# 1. Відсортуйте список prices у sorted_prices
# 2. Розрахуйте індекси початку та кінця зрізу для заданої сторінки
# 3. Витягніть елементи сторінки у page_items
# 4. Виведіть результати
""",
        "test_code": """assert 'sorted_prices' in locals(), "Створіть sorted_prices"
assert sorted_prices == [120, 150, 230, 310, 450, 700, 890], f"Очікувалося [120, 150, 230, 310, 450, 700, 890], отримано {sorted_prices}"
assert 'page_items' in locals(), "Створіть page_items"
assert page_items == [310, 450, 700], f"Очікувалося [310, 450, 700], отримано {page_items}"
""",
        "solution_code": """prices = [450, 120, 890, 230, 150, 700, 310]
page = 2
page_size = 3

sorted_prices = sorted(prices)
start_idx = (page - 1) * page_size
end_idx = start_idx + page_size
page_items = sorted_prices[start_idx:end_idx]

print(sorted_prices, page_items)
""",
        "solution_explanation": "Функція sorted() повертає новий відсортований список. Зріз [(page - 1) * page_size : start_idx + page_size] реалізує стандартну пагінацію.",
        "hints": [
            {"level": 1, "content": "Функція sorted(prices) сортує дані. Для пагінації згадайте формулу зрізу: start = (page - 1) * page_size."},
            {"level": 2, "content": "start_idx = (page - 1) * page_size; end_idx = start_idx + page_size; page_items = sorted_prices[start_idx:end_idx]"}
        ]
    },
    {
        "id": "py-task-event-pipeline",
        "title": "Очищення та трансформація логу дій користувача",
        "target_lesson_id": "lesson-python-core-5",
        "brief": """Пайплайн аналітики отримує сирий список назв подій із веб-додатка.
Початкові дані:
- raw_events = ["login", "view", "click", "add_cart", "click", "checkout", "error"]

Ваше завдання:
1. За допомогою спискового включення відфільтруйте список: приберіть технічні події "click" та "error", а всі інші події переведіть у верхній регістр (UPPERCASE). Збережіть отриманий список у clean_events.
2. Додайте в кінець списку clean_events фінальну системну подію "COMPLETED" за допомогою методу .append().
3. Виведіть clean_events у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "clean_events містить ['LOGIN', 'VIEW', 'ADD_CART', 'CHECKOUT', 'COMPLETED']",
            "Виведено clean_events у консоль"
        ],
        "starter_code": """raw_events = ["login", "view", "click", "add_cart", "click", "checkout", "error"]

# 1. Відфільтруйте та переведіть у верхній регістр через List Comprehension
# 2. Додайте 'COMPLETED' у кінець списку
# 3. Виведіть clean_events
""",
        "test_code": """assert 'clean_events' in locals(), "Створіть clean_events"
assert clean_events == ['LOGIN', 'VIEW', 'ADD_CART', 'CHECKOUT', 'COMPLETED'], f"Очікувалося ['LOGIN', 'VIEW', 'ADD_CART', 'CHECKOUT', 'COMPLETED'], отримано {clean_events}"
""",
        "solution_code": """raw_events = ["login", "view", "click", "add_cart", "click", "checkout", "error"]

clean_events = [ev.upper() for ev in raw_events if ev not in ("click", "error")]
clean_events.append("COMPLETED")

print(clean_events)
""",
        "solution_explanation": "Спискове включення одночасно фільтрує список умовою if ev not in ('click', 'error') та трансформує значення методом .upper().",
        "hints": [
            {"level": 1, "content": "Використовуйте [ev.upper() for ev in raw_events if ev not in ...]. Потім викличте .append()."},
            {"level": 2, "content": "clean_events = [ev.upper() for ev in raw_events if ev not in ('click', 'error')]; clean_events.append('COMPLETED')"}
        ]
    }
]

print(f"Loaded {len(TASKS_L1_L5)} tasks for L1..L5.")
