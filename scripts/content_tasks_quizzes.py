"""
Tasks, quizzes, interview questions, and reinforcement tasks for Python Core.
Strict progressive pedagogy:
- task-1: Basic arithmetic and billing breakdown (Variables, arithmetic, print formatting). NO def! NO loops!
- task-2: Email and username sanitizer (Strings, slicing, methods, f-strings). NO def!
- task-3: Order discount & fraud evaluator (Comparisons, if/elif/else). NO def!
- task-4: Transaction scanner & accumulator (Loops for, range, break, continue). NO def!
- task-5: Shopping cart analyzer (Lists, tuples, min, max, sum, sorted). NO def!
- task-6: User permissions and session registry (Dicts, sets, operations). NO def!
- task-7: Modular order calculation service (def, arguments, return, try/except).
- task-8: Performance timer & retry decorator (*args, **kwargs, @functools.wraps, yield).
- task-9: Bank account hierarchy (classes, __init__, @property, encapsulation, inheritance).
- task-10: Traceback analyzer & logging (logging, custom exceptions, stack trace).
- task-11: Clean code refactoring (PEP 8, type hints, docstrings).
Zero emojis.
"""

TASKS = [
    {
        "id": "py-task-calculator",
        "title": "Розрахунок вартості замовлення з податками та знижкою",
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
            "subtotal обчислюється як item_price * quantity.",
            "discount_amount дорівнює subtotal * (discount_percent / 100).",
            "final_total = (subtotal - discount_amount) * (1 + tax_rate)."
        ]
    },
    {
        "id": "py-task-username-validator",
        "title": "Очищення та валідація контактних даних користувача",
        "brief": """Під час реєстрації користувача сервер отримує сирі текстові дані з форми.
Початкові змінні:
- raw_email = '   Alex.Petrov@Company.COM \\n\\t'
- raw_phone = '+38 (050) 123-45-67'

Ваше завдання:
1. Очистіть raw_email від зайвих пробілів з обох кінців за допомогою .strip() та переведіть у нижній регістр за допомогою .lower(). Збережіть результат у clean_email.
2. Витягніть ім'я користувача username з clean_email як частину до символу '@' за допомогою зрізу або методу .split('@')[0].
3. Очистіть номер телефону raw_phone: видаліть символи '+', '(', ')', '-', та пробіли ' ' за допомогою ланцюжка викликів .replace(). Збережіть очищений номер, що містить лише цифри ('380501234567'), у змінну digits_only_phone.
4. Сформуйте підсумковий f-рядок user_card у форматі: f'Користувач {username} | Email: {clean_email} | Тел: {digits_only_phone}'.
5. Виведіть user_card у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено clean_email зі значенням 'alex.petrov@company.com'",
            "Створено username зі значенням 'alex.petrov'",
            "Створено digits_only_phone зі значенням '380501234567'",
            "Створено user_card та виведено його в консоль"
        ],
        "starter_code": """raw_email = '   Alex.Petrov@Company.COM \\n\\t'
raw_phone = '+38 (050) 123-45-67'

# 1. Створіть clean_email
# 2. Створіть username
# 3. Створіть digits_only_phone
# 4. Створіть user_card
# 5. Виведіть user_card
""",
        "test_code": """assert 'clean_email' in locals(), "Створіть clean_email"
assert clean_email == 'alex.petrov@company.com'
assert 'username' in locals(), "Створіть username"
assert username == 'alex.petrov'
assert 'digits_only_phone' in locals(), "Створіть digits_only_phone"
assert digits_only_phone == '380501234567'
assert user_card == 'Користувач alex.petrov | Email: alex.petrov@company.com | Тел: 380501234567'
""",
        "solution_code": """raw_email = '   Alex.Petrov@Company.COM \\n\\t'
raw_phone = '+38 (050) 123-45-67'

clean_email = raw_email.strip().lower()
username = clean_email.split('@')[0]
digits_only_phone = raw_phone.replace('+', '').replace('(', '').replace(')', '').replace('-', '').replace(' ', '')
user_card = f"Користувач {username} | Email: {clean_email} | Тел: {digits_only_phone}"

print(user_card)
""",
        "solution_explanation": "Методи .strip() та .lower() нормалізують email, .split('@')[0] витягує ім'я до домену, а послідовні .replace() видаляють форматування телефону.",
        "hints": [
            "clean_email = raw_email.strip().lower()",
            "username = clean_email.split('@')[0]",
            "Використайте raw_phone.replace('+', '').replace(' ', '') тощо."
        ]
    },
    {
        "id": "py-task-discount-checker",
        "title": "Оцінка статусу замовлення та вартості доставки",
        "brief": """Бекенд інтернет-магазину повинен оцінити вартість доставки та статус замовлення.
Початкові змінні:
- order_amount = 1450.0
- is_premium_member = False
- destination_city = 'Львів'

Правила бізнес-логіки:
1. Оголосіть змінну shipping_cost = 0.0.
2. Якщо destination_city == 'Київ', доставка завжди безкоштовна (shipping_cost = 0.0).
3. Якщо місто інше:
   - Якщо is_premium_member is True АБО order_amount >= 1500.0, доставка безкоштовна (shipping_cost = 0.0).
   - Інакше вартість доставки shipping_cost = 80.0.
4. Оголосіть змінну total_to_pay як суму order_amount + shipping_cost.
5. Оголосіть змінну status_label:
   - Якщо is_premium_member is True: status_label = 'PREMIUM'
   - Інакше якщо order_amount >= 1000.0: status_label = 'GOLD'
   - Інакше: status_label = 'STANDARD'
6. Виведіть total_to_pay та status_label через розділювач ' | '.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено змінну shipping_cost зі значенням 80.0",
            "Створено змінну total_to_pay зі значенням 1530.0",
            "Створено змінну status_label зі значенням 'GOLD'",
            "Виведено результат у консоль"
        ],
        "starter_code": """order_amount = 1450.0
is_premium_member = False
destination_city = 'Львів'

# Напишіть умови для визначення shipping_cost, total_to_pay та status_label:
# Виведіть total_to_pay та status_label через ' | '
""",
        "test_code": """assert 'shipping_cost' in locals(), "Створіть shipping_cost"
assert shipping_cost == 80.0, f"Очікувалося 80.0, отримано {shipping_cost}"
assert 'total_to_pay' in locals(), "Створіть total_to_pay"
assert total_to_pay == 1530.0, f"Очікувалося 1530.0, отримано {total_to_pay}"
assert 'status_label' in locals(), "Створіть status_label"
assert status_label == 'GOLD', f"Очікувалося 'GOLD', отримано '{status_label}'"
""",
        "solution_code": """order_amount = 1450.0
is_premium_member = False
destination_city = 'Львів'

if destination_city == 'Київ':
    shipping_cost = 0.0
elif is_premium_member or order_amount >= 1500.0:
    shipping_cost = 0.0
else:
    shipping_cost = 80.0

total_to_pay = order_amount + shipping_cost

if is_premium_member:
    status_label = 'PREMIUM'
elif order_amount >= 1000.0:
    status_label = 'GOLD'
else:
    status_label = 'STANDARD'

print(total_to_pay, status_label, sep=" | ")
""",
        "solution_explanation": "Місто Львів та сума менша за 1500 грн за відсутності преміум-підписки дають вартість доставки 80.0 грн. Сума 1450 >= 1000 визначає статус 'GOLD'.",
        "hints": [
            "Використайте вкладену або elif умову для destination_city.",
            "Для статусу перевірте if is_premium_member: ... elif order_amount >= 1000.0: ...",
            "Завершіть викликом print(total_to_pay, status_label, sep=' | ')."
        ]
    },
    {
        "id": "py-task-transaction-scanner",
        "title": "Сканування та фільтрація пакету транзакцій у циклі",
        "brief": """Бекенд обробляє пакет числових транзакцій:
raw_transactions = [120, -5, 450, 0, 800, -100, 250, 9999]

Правила обробки за допомогою циклу for:
1. Оголосіть змінні-акумулятори:
   - valid_transactions_count = 0 (кількість валідних транзакцій)
   - total_processed_amount = 0 (сума валідних платежів)
2. Для кожного значення у списку raw_transactions:
   - Якщо значення 9999 — це сигнал аварійної зупинки: негайно перервіть цикл за допомогою break.
   - Якщо значення менше або дорівнює нулю (val <= 0) — це некоректний запис: пропустіть його за допомогою continue.
   - Якщо запис валідний: додайте 1 до valid_transactions_count і додайте значення платежу до total_processed_amount.
3. Після завершення циклу виведіть valid_transactions_count та total_processed_amount через розділювач ' -> '.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Використано цикл for з break та continue",
            "valid_transactions_count дорівнює 4",
            "total_processed_amount дорівнює 1620 (120 + 450 + 800 + 250)",
            "Виведено результат у консоль"
        ],
        "starter_code": """raw_transactions = [120, -5, 450, 0, 800, -100, 250, 9999]

valid_transactions_count = 0
total_processed_amount = 0

# Напишіть цикл for з обробкою break та continue:
# Виведіть valid_transactions_count та total_processed_amount через ' -> '
""",
        "test_code": """assert 'valid_transactions_count' in locals()
assert valid_transactions_count == 4, f"Очікувалося 4 валідні транзакції, отримано {valid_transactions_count}"
assert 'total_processed_amount' in locals()
assert total_processed_amount == 1620, f"Очікувалася сума 1620, отримано {total_processed_amount}"
""",
        "solution_code": """raw_transactions = [120, -5, 450, 0, 800, -100, 250, 9999]

valid_transactions_count = 0
total_processed_amount = 0

for tx in raw_transactions:
    if tx == 9999:
        break
    if tx <= 0:
        continue
    valid_transactions_count += 1
    total_processed_amount += tx

print(valid_transactions_count, total_processed_amount, sep=" -> ")
""",
        "solution_explanation": "Цикл відфільтровує -5, 0, -100 через continue, додає 120, 450, 800, 250, і зупиняється на 9999 через break.",
        "hints": [
            "У циклі спочатку перевірте if tx == 9999: break.",
            "Потім перевірте if tx <= 0: continue.",
            "Потім збільшуйте лічильник та додавайте суму."
        ]
    },
    {
        "id": "py-task-cart-summary",
        "title": "Аналіз цін кошика товарів за допомогою списків",
        "brief": """Дано список цін товарів у замовленні клієнта:
product_prices = [450, 120, 890, 75, 1200, 310]

Ваше завдання:
1. Знайдіть мінімальну ціну min_val за допомогою min().
2. Знайдіть максимальну ціну max_val за допомогою max().
3. Обчисліть середню ціну avg_val як sum(product_prices) / len(product_prices).
4. Отримайте новий відсортований за спаданням список top_prices_desc за допомогою sorted(product_prices, reverse=True).
5. Витягніть дві найдорожчі ціни у змінну top_two за допомогою зрізу [:2] від top_prices_desc.
6. Створіть змінну is_budget_exceeded = (sum(product_prices) > 3000).
7. Виведіть avg_val та is_budget_exceeded через кому.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено min_val зі значенням 75",
            "Створено max_val зі значенням 1200",
            "Створено top_prices_desc та top_two зі значеннями [1200, 890]",
            "Створено is_budget_exceeded зі значенням True (3045 > 3000)",
            "Виведено результат у консоль"
        ],
        "starter_code": """product_prices = [450, 120, 890, 75, 1200, 310]

# 1. Обчисліть min_val, max_val, avg_val
# 2. Створіть top_prices_desc та top_two
# 3. Створіть is_budget_exceeded
# 4. Виведіть avg_val, is_budget_exceeded
""",
        "test_code": """assert 'min_val' in locals() and min_val == 75
assert 'max_val' in locals() and max_val == 1200
assert 'top_two' in locals() and top_two == [1200, 890]
assert 'is_budget_exceeded' in locals() and is_budget_exceeded is True
""",
        "solution_code": """product_prices = [450, 120, 890, 75, 1200, 310]

min_val = min(product_prices)
max_val = max(product_prices)
avg_val = sum(product_prices) / len(product_prices)

top_prices_desc = sorted(product_prices, reverse=True)
top_two = top_prices_desc[:2]
is_budget_exceeded = sum(product_prices) > 3000

print(avg_val, is_budget_exceeded, sep=", ")
""",
        "solution_explanation": "Вбудовані функції списків min, max, sum, sorted дозволяють швидко розрахувати аналітику кошика без сторонніх бібліотек.",
        "hints": [
            "Використайте sorted(product_prices, reverse=True) для сортування за спаданням.",
            "Для перших двох візьміть зріз [:2].",
            "is_budget_exceeded = sum(product_prices) > 3000."
        ]
    },
    {
        "id": "py-task-user-registry",
        "title": "Реєстр прав доступу користувачів на словниках та множинах",
        "brief": """У системі авторизації ролі та права описані наступними даними:
role_permissions = {
    'admin': {'read', 'write', 'delete', 'audit'},
    'editor': {'read', 'write'},
    'viewer': {'read'}
}
current_user_roles = ['viewer', 'editor']

Ваше завдання:
1. Оголосіть порожню множину all_user_permissions = set().
2. За допомогою циклу for role in current_user_roles:
   - Безпечно отримайте множину прав для поточної ролі з role_permissions за допомогою .get(role, set()).
   - Об'єднайте отримані права з all_user_permissions (all_user_permissions = all_user_permissions | perms).
3. Перевірте, чи має користувач право 'delete': can_delete = 'delete' in all_user_permissions.
4. Перевірте, чи має користувач право 'write': can_write = 'write' in all_user_permissions.
5. Виведіть can_delete та can_write через кому.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено all_user_permissions рівне {'read', 'write'}",
            "can_delete дорівнює False",
            "can_write дорівнює True",
            "Виведено результат у консоль"
        ],
        "starter_code": """role_permissions = {
    'admin': {'read', 'write', 'delete', 'audit'},
    'editor': {'read', 'write'},
    'viewer': {'read'}
}
current_user_roles = ['viewer', 'editor']

all_user_permissions = set()

# 1. Напишіть цикл for для агрегації прав у all_user_permissions
# 2. Створіть can_delete та can_write
# 3. Виведіть can_delete, can_write
""",
        "test_code": """assert 'all_user_permissions' in locals()
assert all_user_permissions == {'read', 'write'}
assert can_delete is False
assert can_write is True
""",
        "solution_code": """role_permissions = {
    'admin': {'read', 'write', 'delete', 'audit'},
    'editor': {'read', 'write'},
    'viewer': {'read'}
}
current_user_roles = ['viewer', 'editor']

all_user_permissions = set()

for role in current_user_roles:
    perms = role_permissions.get(role, set())
    all_user_permissions = all_user_permissions | perms

can_delete = 'delete' in all_user_permissions
can_write = 'write' in all_user_permissions

print(can_delete, can_write, sep=", ")
""",
        "solution_explanation": "Цикл об'єднує права для ролей 'viewer' ({'read'}) та 'editor' ({'read', 'write'}), утворюючи підсумковий набір {'read', 'write'}.",
        "hints": [
            "У циклі використовуйте role_permissions.get(role, set()).",
            "Об'єднання множин виконується оператором |: all_user_permissions |= perms.",
            "Перевірка прав: 'delete' in all_user_permissions."
        ]
    },
    {
        "id": "py-task-order-service",
        "title": "Модульний калькулятор замовлення з обробкою винятків",
        "brief": """Створіть надійну модульну функцію для розрахунку вартості позиції замовлення.

Вимоги до функції calculate_item_total(price, quantity, discount_pct=0.0):
1. Валідація: якщо price < 0 або quantity < 0:
   - Викиньте виняток raise ValueError("Ціна та кількість не можуть бути від'ємними").
2. Розрахуйте суму зі знижкою:
   - subtotal = price * quantity
   - total = subtotal * (1 - discount_pct / 100)
3. Поверніть округлену до 2 знаків вартість round(total, 2).

Напишіть допоміжну функцію safe_order_total(price, quantity, discount_pct=0.0):
- У блоці try викликає calculate_item_total.
- У блоці except ValueError повертає 0.0.

Протестуйте:
res_valid = safe_order_total(100.0, 2, 10.0)  # має бути 180.0
res_invalid = safe_order_total(-50.0, 1)      # має бути 0.0
Виведіть res_valid та res_invalid через кому.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Оголошено calculate_item_total з валідацією ValueError",
            "Оголошено safe_order_total з перехопленням ValueError",
            "res_valid дорівнює 180.0",
            "res_invalid дорівнює 0.0",
            "Виведено результат у консоль"
        ],
        "starter_code": """# Оголосіть calculate_item_total(price, quantity, discount_pct=0.0)
# Оголосіть safe_order_total(price, quantity, discount_pct=0.0)
# Отримайте res_valid та res_invalid
# Виведіть їх через кому
""",
        "test_code": """assert 'calculate_item_total' in locals()
assert 'safe_order_total' in locals()
try:
    calculate_item_total(-10, 1)
    assert False, "Мав бути викликаний ValueError"
except ValueError:
    pass
assert safe_order_total(100.0, 2, 10.0) == 180.0
assert safe_order_total(-10.0, 2) == 0.0
assert res_valid == 180.0 and res_invalid == 0.0
""",
        "solution_code": """def calculate_item_total(price, quantity, discount_pct=0.0):
    if price < 0 or quantity < 0:
        raise ValueError("Ціна та кількість не можуть бути від'ємними")
    subtotal = price * quantity
    total = subtotal * (1 - discount_pct / 100)
    return round(total, 2)

def safe_order_total(price, quantity, discount_pct=0.0):
    try:
        return calculate_item_total(price, quantity, discount_pct)
    except ValueError:
        return 0.0

res_valid = safe_order_total(100.0, 2, 10.0)
res_invalid = safe_order_total(-50.0, 1)

print(res_valid, res_invalid, sep=", ")
""",
        "solution_explanation": "Функція валідує вхідні параметри, викидаючи ValueError при некоректних даних, а зовнішня функція безпечно перехоплює помилку.",
        "hints": [
            "У calculate_item_total: if price < 0 or quantity < 0: raise ValueError(...).",
            "У safe_order_total: try: return calculate_item_total(...) except ValueError: return 0.0.",
            "Виведіть print(res_valid, res_invalid, sep=', ')."
        ]
    },
    {
        "id": "py-task-retry-decorator",
        "title": "Декоратор повторних спроб (Retry) та генератор пакетів",
        "brief": """Створіть інженерний декоратор retry_on_failure(max_retries=3):
1. Декоратор приймає max_retries зі значенням за замовчуванням 3.
2. Внутрішній wrapper за допомогою functools.wraps викликає декоровану функцію.
3. Якщо виникає виняток Exception, робиться повторна спроба до max_retries разів.
4. Якщо всі спроби вичерпано, виняток викидається далі.

Також створіть генератор chunk_generator(items, chunk_size=2):
- За допомогою зрізів items[i:i + chunk_size] повертає частини списку по черзі через yield.

Протестуйте обидва компоненти:
- Розбийте список [1, 2, 3, 4, 5] на пакети розміром 2 у змінну chunks = list(chunk_generator([1, 2, 3, 4, 5], 2)).
- Виведіть len(chunks) у консоль (має бути 3).""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "Створено декоратор retry_on_failure з functools.wraps",
            "Створено генератор chunk_generator з yield",
            "chunks містить [[1, 2], [3, 4], [5]]",
            "Виведено 3 у консоль"
        ],
        "starter_code": """import functools

# 1. Оголосіть декоратор retry_on_failure(max_retries=3)
# 2. Оголосіть генератор chunk_generator(items, chunk_size=2)
# 3. Створіть chunks = list(chunk_generator([1, 2, 3, 4, 5], 2))
# 4. Виведіть len(chunks)
""",
        "test_code": """assert 'retry_on_failure' in locals()
assert 'chunk_generator' in locals()
import inspect
assert inspect.isgeneratorfunction(chunk_generator)
assert chunks == [[1, 2], [3, 4], [5]]
assert len(chunks) == 3
""",
        "solution_code": """import functools

def retry_on_failure(max_retries=3):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            last_err = None
            for _ in range(max_retries):
                try:
                    return func(*args, **kwargs)
                except Exception as err:
                    last_err = err
            raise last_err
        return wrapper
    return decorator

def chunk_generator(items, chunk_size=2):
    for i in range(0, len(items), chunk_size):
        yield items[i:i + chunk_size]

chunks = list(chunk_generator([1, 2, 3, 4, 5], 2))
print(len(chunks))
""",
        "solution_explanation": "Декоратор з параметром створює трирівневу структуру із замиканням max_retries, а генератор розбиває список на шматки з кроком chunk_size.",
        "hints": [
            "retry_on_failure повертає функцію decorator(func), яка повертає wrapper(*args, **kwargs).",
            "chunk_generator використовує range(0, len(items), chunk_size) та yield items[i:i + chunk_size].",
            "Виведіть print(len(chunks))."
        ]
    },
    {
        "id": "py-task-bank-account",
        "title": "Модель банківського рахунку з валідацією та інкапсуляцією",
        "brief": """Створіть об'єктно-орієнтовану модель банківського рахунку:

Клас BankAccount:
1. Конструктор __init__(self, owner: str, initial_balance: float = 0.0):
   - self.owner = owner
   - self._balance = float(initial_balance)
2. Властивість @property balance: повертає self._balance.
3. Метод deposit(self, amount: float):
   - Якщо amount <= 0: викиньте ValueError("Сума поповнення має бути більшою за нуль").
   - Додає amount до self._balance.
   - Повертає self._balance.
4. Метод withdraw(self, amount: float):
   - Якщо amount <= 0: викиньте ValueError("Сума зняття має бути більшою за нуль").
   - Якщо amount > self._balance: викиньте ValueError("Недостатньо коштів на рахунку").
   - Віднімає amount від self._balance.
   - Повертає self._balance.
5. Метод __str__(self):
   - Повертає f"Рахунок ({self.owner}): {self._balance:.2f} грн".

Протестуйте:
acc = BankAccount('Олена', 1000.0)
acc.deposit(500.0)
acc.withdraw(200.0)
Виведіть str(acc) у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "Створено клас BankAccount з @property balance",
            "Реалізовано deposit та withdraw з валідацією",
            "Реалізовано __str__",
            "Фінальний баланс дорівнює 1300.0",
            "Виведено 'Рахунок (Олена): 1300.00 грн' у консоль"
        ],
        "starter_code": """# Оголосіть клас BankAccount
# Створіть acc = BankAccount('Олена', 1000.0)
# Виконайте deposit(500.0) та withdraw(200.0)
# Виведіть str(acc)
""",
        "test_code": """assert 'BankAccount' in locals()
t_acc = BankAccount('Тест', 100.0)
assert t_acc.balance == 100.0
t_acc.deposit(50.0)
assert t_acc.balance == 150.0
t_acc.withdraw(30.0)
assert t_acc.balance == 120.0
try:
    t_acc.withdraw(500.0)
    assert False, "Мав бути ValueError для перевищення балансу"
except ValueError:
    pass
assert str(acc) == 'Рахунок (Олена): 1300.00 грн'
""",
        "solution_code": """class BankAccount:
    def __init__(self, owner: str, initial_balance: float = 0.0):
        self.owner = owner
        self._balance = float(initial_balance)

    @property
    def balance(self) -> float:
        return self._balance

    def deposit(self, amount: float) -> float:
        if amount <= 0:
            raise ValueError("Сума поповнення має бути більшою за нуль")
        self._balance += amount
        return self._balance

    def withdraw(self, amount: float) -> float:
        if amount <= 0:
            raise ValueError("Сума зняття має бути більшою за нуль")
        if amount > self._balance:
            raise ValueError("Недостатньо коштів на рахунку")
        self._balance -= amount
        return self._balance

    def __str__(self) -> str:
        return f"Рахунок ({self.owner}): {self._balance:.2f} грн"

acc = BankAccount("Олена", 1000.0)
acc.deposit(500.0)
acc.withdraw(200.0)
print(str(acc))
""",
        "solution_explanation": "Клас захищає баланс _balance за допомогою методів deposit/withdraw з валідацією та надає властивість balance лише для читання.",
        "hints": [
            "Приватний баланс зберігайте у self._balance.",
            "У withdraw обов'язково перевірте if amount > self._balance: raise ValueError(...).",
            "Виведіть print(str(acc))."
        ]
    },
    {
        "id": "py-task-log-analyzer",
        "title": "Парсинг та структурований аналіз логів сервера",
        "brief": """Напишіть функцію parse_server_log_line(log_line: str) -> dict | None:
Рядок логу має формат: '2026-09-25 12:00:00 [LEVEL] message'
Наприклад: '2026-09-25 12:00:00 [ERROR] Connection timed out'

Вимоги:
1. За допомогою .split(' ', 3) розділіть рядок максимум на 4 частини: дату, час, рівень та повідомлення.
2. Якщо частин менше 4: поверніть None.
3. Рівень очистіть від дужок '[' та ']': level = parts[2].replace('[', '').replace(']', '').
4. Поверніть словник:
   {
       'date': parts[0],
       'time': parts[1],
       'level': level,
       'message': parts[3].strip()
   }

Протестуйте функцію:
entry = parse_server_log_line('2026-09-25 14:30:15 [WARNING] Memory usage high')
Виведіть f"{entry['level']}: {entry['message']}" у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено функцію parse_server_log_line",
            "Повертає None для некоректних рядків",
            "Повертає коректний словник з полями date, time, level, message",
            "Виведено 'WARNING: Memory usage high' у консоль"
        ],
        "starter_code": """# Оголосіть parse_server_log_line(log_line: str) -> dict | None
# Отримайте entry
# Виведіть f"{entry['level']}: {entry['message']}"
""",
        "test_code": """assert 'parse_server_log_line' in locals()
assert parse_server_log_line('bad log') is None
res = parse_server_log_line('2026-09-25 10:00:00 [INFO] Server started')
assert res == {'date': '2026-09-25', 'time': '10:00:00', 'level': 'INFO', 'message': 'Server started'}
assert entry['level'] == 'WARNING' and entry['message'] == 'Memory usage high'
""",
        "solution_code": """def parse_server_log_line(log_line: str) -> dict | None:
    parts = log_line.split(" ", 3)
    if len(parts) < 4:
        return None
    level = parts[2].replace("[", "").replace("]", "")
    return {
        "date": parts[0],
        "time": parts[1],
        "level": level,
        "message": parts[3].strip()
    }

entry = parse_server_log_line("2026-09-25 14:30:15 [WARNING] Memory usage high")
print(f"{entry['level']}: {entry['message']}")
""",
        "solution_explanation": "Метод split(' ', 3) розділяє рядок строго на 4 сегменти, дозволяючи зберегти повідомлення цілим, навіть якщо воно містить пробіли.",
        "hints": [
            "Використайте log_line.split(' ', 3) для обмеження кількості розбиттів.",
            "Рівень очищається через parts[2].replace('[', '').replace(']', '').",
            "Завершіть викликом print(f\"{entry['level']}: {entry['message']}\")."
        ]
    },
    {
        "id": "py-task-code-refactor",
        "title": "Рефакторинг коду за стандартами PEP 8 та типізацією",
        "brief": """Проведіть рефакторинг застарілої функції розрахунку податку на нерухомість.

Початковий неефективний код:
def calc(a,b=None):
    if b==None:b=0.015
    return round(a*b,2)

Вимоги до рефакторингу нової функції calculate_property_tax:
1. Зрозуміла назва: calculate_property_tax(property_value: float, tax_rate: float = 0.015) -> float.
2. Повні анотації типів.
3. Змістовний Docstring у форматі Google style з описом Args та Returns.
4. Валідація: якщо property_value < 0: викиньте ValueError("Вартість нерухомості не може бути від'ємною").
5. Дотримання відступів та пробілів навколо операторів згідно з PEP 8.

Протестуйте:
tax = calculate_property_tax(2000000.0)
Виведіть tax у консоль (має бути 30000.0).""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Оголошено calculate_property_tax з type hints",
            "Додано Docstring",
            "Реалізовано перевірку на від'ємну вартість",
            "tax дорівнює 30000.0",
            "Виведено 30000.0 у консоль"
        ],
        "starter_code": """# Оголосіть функцію calculate_property_tax згідно з PEP 8
# Розрахуйте tax = calculate_property_tax(2000000.0)
# Виведіть tax
""",
        "test_code": """assert 'calculate_property_tax' in locals()
assert calculate_property_tax.__doc__ is not None and len(calculate_property_tax.__doc__.strip()) > 10
try:
    calculate_property_tax(-500)
    assert False, "Мав бути ValueError"
except ValueError:
    pass
assert tax == 30000.0
""",
        "solution_code": """def calculate_property_tax(property_value: float, tax_rate: float = 0.015) -> float:
    \"\"\"Розраховує податок на нерухомість на основі вартості та ставки.

    Args:
        property_value: Ринкова вартість об'єкта нерухомості в гривнях.
        tax_rate: Ставка податку (за замовчуванням 1.5% або 0.015).

    Returns:
        Сума податку, округлена до двох знаків після крапки.
    \"\"\"
    if property_value < 0:
        raise ValueError("Вартість нерухомості не може бути від'ємною")
    return round(property_value * tax_rate, 2)

tax = calculate_property_tax(2000000.0)
print(tax)
""",
        "solution_explanation": "Код оформлено за стандартами PEP 8: змістовні імена, повні анотації типів, чіткий docstring та захисна валідація параметрів.",
        "hints": [
            "Заголовок: def calculate_property_tax(property_value: float, tax_rate: float = 0.015) -> float:.",
            "Додайте опис у потрійних лапках під заголовком функції.",
            "Перевірте if property_value < 0: raise ValueError(...)."
        ]
    },
    {
        "id": "py-task-data-pipeline",
        "title": "Конвеєр очищення та агрегації телеметрії датчиків",
        "brief": """Побудуйте чистий конвеєр обробки числових показників датчиків без побічних ефектів.

Напишіть функцію process_sensor_readings(raw_readings: list[str], min_valid: float = 0.0, max_valid: float = 100.0) -> dict:
1. Очистіть вхідні рядки: відкиньте пробіли через .strip() та спробуйте перетворити на float. Рядки, які неможливо перетворити (виникає ValueError), ігноруйте.
2. Відфільтруйте значення: залиште лише ті, які знаходяться в діапазоні min_valid <= val <= max_valid.
3. Якщо після фільтрації не залишилося жодного валідного значення, поверніть {'count': 0, 'average': 0.0}.
4. Інакше розрахуйте середнє значення average як sum(valid_values) / len(valid_values), округлене до 2 знаків.
5. Поверніть словник {'count': len(valid_values), 'average': round(average, 2)}.

Протестуйте:
stats = process_sensor_readings([' 22.5 ', 'abc', '105.0', '27.5', '-5.0', '25.0'])
Виведіть stats у консоль (має бути {'count': 3, 'average': 25.0}).""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено функцію process_sensor_readings",
            "Коректно ігнорує 'abc' та вихід за межі 0..100",
            "Повертає {'count': 3, 'average': 25.0}",
            "Виведено результат у консоль"
        ],
        "starter_code": """# Оголосіть process_sensor_readings(raw_readings, min_valid=0.0, max_valid=100.0) -> dict
# Отримайте stats
# Виведіть stats
""",
        "test_code": """assert 'process_sensor_readings' in locals()
assert process_sensor_readings(['bad', '999']) == {'count': 0, 'average': 0.0}
res = process_sensor_readings([' 10.0 ', '20.0', '30.0'])
assert res == {'count': 3, 'average': 20.0}
assert stats == {'count': 3, 'average': 25.0}
""",
        "solution_code": """def process_sensor_readings(raw_readings: list[str], min_valid: float = 0.0, max_valid: float = 100.0) -> dict:
    valid_values = []
    for raw in raw_readings:
        try:
            val = float(raw.strip())
            if min_valid <= val <= max_valid:
                valid_values.append(val)
        except ValueError:
            continue
    if not valid_values:
        return {"count": 0, "average": 0.0}
    avg = sum(valid_values) / len(valid_values)
    return {"count": len(valid_values), "average": round(avg, 2)}

stats = process_sensor_readings([' 22.5 ', 'abc', '105.0', '27.5', '-5.0', '25.0'])
print(stats)
""",
        "solution_explanation": "Конвеєр послідовно очищає, перетворює типи, валідує допустимі межі та агрегує статистику в чистій детермінованій функції.",
        "hints": [
            "У циклі for raw in raw_readings використовуйте try/except ValueError.",
            "Перевіряйте min_valid <= val <= max_valid перед додаванням у список.",
            "Повертайте словник з ключами 'count' та 'average'."
        ]
    },
    {
        "id": "py-task-pattern-matcher",
        "title": "Диспетчер подій вебхуків через match / case",
        "brief": """Створіть диспетчер подій вебхуків dispatch_webhook_event(event: dict) -> str за допомогою структурного співставлення match / case:

Правила маршрутизації:
1. Якщо event містить {'type': 'payment.success', 'amount': amount}:
   - Поверніть f"Оплату {amount} грн успішно підтверджено".
2. Якщо event містить {'type': 'payment.failed', 'reason': reason}:
   - Поверніть f"Збій оплати: {reason}".
3. Якщо event містить {'type': 'user.signup', 'username': username}:
   - Поверніть f"Створено профіль користувача {username}".
4. Для всіх інших випадків (case _):
   - Поверніть "Подію не розпізнано".

Протестуйте:
msg = dispatch_webhook_event({'type': 'payment.success', 'amount': 1500})
Виведіть msg у консоль.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено dispatch_webhook_event з match / case",
            "Обробляє 'payment.success', 'payment.failed', 'user.signup' та wildcard",
            "msg дорівнює 'Оплату 1500 грн успішно підтверджено'",
            "Виведено результат у консоль"
        ],
        "starter_code": """# Оголосіть dispatch_webhook_event(event: dict) -> str
# Отримайте msg = dispatch_webhook_event({'type': 'payment.success', 'amount': 1500})
# Виведіть msg
""",
        "test_code": """assert 'dispatch_webhook_event' in locals()
assert dispatch_webhook_event({'type': 'payment.failed', 'reason': 'No funds'}) == 'Збій оплати: No funds'
assert dispatch_webhook_event({'type': 'user.signup', 'username': 'daniil'}) == 'Створено профіль користувача daniil'
assert dispatch_webhook_event({'unknown': 123}) == 'Подію не розпізнано'
assert msg == 'Оплату 1500 грн успішно підтверджено'
""",
        "solution_code": """def dispatch_webhook_event(event: dict) -> str:
    match event:
        case {"type": "payment.success", "amount": amount}:
            return f"Оплату {amount} грн успішно підтверджено"
        case {"type": "payment.failed", "reason": reason}:
            return f"Збій оплати: {reason}"
        case {"type": "user.signup", "username": username}:
            return f"Створено профіль користувача {username}"
        case _:
            return "Подію не розпізнано"

msg = dispatch_webhook_event({"type": "payment.success", "amount": 1500})
print(msg)
""",
        "solution_explanation": "Конструкція match/case розпаковує словники за шаблонами ключів та автоматично прив'язує значення змінних amount, reason та username.",
        "hints": [
            "Синтаксис: case {'type': 'payment.success', 'amount': amount}: return ...",
            "Не забудьте case _: return 'Подію не розпізнано'.",
            "Виведіть print(msg)."
        ]
    },
    {
        "id": "py-task-fermi-estimator",
        "title": "Оцінка обсягу оперативної пам'яті для кешу сесій",
        "brief": """Напишіть функцію estimate_cache_memory_mb(active_users: int, session_payload_bytes: int = 512, overhead_factor: float = 1.25) -> float:
За формулою інженерної оцінки Фермі розрахуйте необхідний обсяг оперативної пам'яті в мегабайтах (MB):
1. Розрахуйте загальну кількість байт: total_bytes = active_users * session_payload_bytes * overhead_factor.
2. Переведіть байти в мегабайти (1 MB = 1024 * 1024 байт).
3. Поверніть значення, округлене до 2 знаків після крапки.

Протестуйте:
needed_ram = estimate_cache_memory_mb(100000)
Виведіть needed_ram у консоль (має бути 61.04 MB).""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "Оголошено estimate_cache_memory_mb з аргументами за замовчуванням",
            "needed_ram дорівнює 61.04",
            "Виведено 61.04 у консоль"
        ],
        "starter_code": """# Оголосіть estimate_cache_memory_mb(active_users, session_payload_bytes=512, overhead_factor=1.25) -> float
# Отримайте needed_ram = estimate_cache_memory_mb(100000)
# Виведіть needed_ram
""",
        "test_code": """assert 'estimate_cache_memory_mb' in locals()
assert estimate_cache_memory_mb(1000) == 0.61
assert needed_ram == 61.04
""",
        "solution_code": """def estimate_cache_memory_mb(active_users: int, session_payload_bytes: int = 512, overhead_factor: float = 1.25) -> float:
    total_bytes = active_users * session_payload_bytes * overhead_factor
    total_mb = total_bytes / (1024 * 1024)
    return round(total_mb, 2)

needed_ram = estimate_cache_memory_mb(100000)
print(needed_ram)
""",
        "solution_explanation": "Формула враховує корисне навантаження сесії та 25% накладних витрат структур даних Redis, перетворюючи байти у мегабайти.",
        "hints": [
            "total_bytes = active_users * session_payload_bytes * overhead_factor.",
            "total_mb = total_bytes / (1024 * 1024).",
            "Виведіть print(needed_ram)."
        ]
    },
    {
        "id": "py-task-defensive-validator",
        "title": "Захисний парсер конфігурації сервісу",
        "brief": """Напишіть захисну функцію get_service_setting(config: dict, setting_name: str, default_value, allowed_types: tuple) -> object:
Вимоги захисного програмування:
1. Якщо config is None або не є словником: поверніть default_value.
2. Якщо setting_name відсутній у config: поверніть default_value.
3. Отримайте значення value = config[setting_name].
4. Якщо value is None або не є екземпляром жодного з типів у allowed_types (перевірка isinstance(value, allowed_types)):
   - Поверніть default_value.
5. Якщо всі перевірки пройдено — поверніть value.

Протестуйте:
cfg = {'port': 8000, 'host': '127.0.0.1', 'debug': 'invalid_bool'}
res_port = get_service_setting(cfg, 'port', 3000, (int,))
res_debug = get_service_setting(cfg, 'debug', False, (bool,))
res_timeout = get_service_setting(cfg, 'timeout', 30, (int, float))

Виведіть res_port, res_debug, res_timeout через кому (має бути 8000, False, 30).""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Створено захисну функцію get_service_setting",
            "Валідує наявність ключа та відповідність типів через isinstance",
            "res_port дорівнює 8000, res_debug дорівнює False, res_timeout дорівнює 30",
            "Виведено '8000, False, 30' у консоль"
        ],
        "starter_code": """# Оголосіть get_service_setting(config, setting_name, default_value, allowed_types)
# Отримайте res_port, res_debug, res_timeout
# Виведіть їх через кому
""",
        "test_code": """assert 'get_service_setting' in locals()
assert get_service_setting(None, 'a', 10, (int,)) == 10
assert get_service_setting({'a': 'str'}, 'a', 10, (int,)) == 10
assert res_port == 8000 and res_debug is False and res_timeout == 30
""",
        "solution_code": """def get_service_setting(config: dict, setting_name: str, default_value, allowed_types: tuple) -> object:
    if not isinstance(config, dict):
        return default_value
    if setting_name not in config:
        return default_value
    value = config[setting_name]
    if not isinstance(value, allowed_types):
        return default_value
    return value

cfg = {'port': 8000, 'host': '127.0.0.1', 'debug': 'invalid_bool'}
res_port = get_service_setting(cfg, 'port', 3000, (int,))
res_debug = get_service_setting(cfg, 'debug', False, (bool,))
res_timeout = get_service_setting(cfg, 'timeout', 30, (int, float))

print(res_port, res_debug, res_timeout, sep=", ")
""",
        "solution_explanation": "Захисна функція перевіряє структуру даних, наявність ключа та тип значення, гарантуючи стійкість сервісу до некоректних конфігурацій.",
        "hints": [
            "Перевірте if not isinstance(config, dict): return default_value.",
            "Перевірте if setting_name not in config: return default_value.",
            "Перевірте if not isinstance(value, allowed_types): return default_value."
        ]
    }
]

QUIZZES = [
    {
        "id": "q-py-types-division",
        "prompt": "Який тип даних та значення поверне вираз 8 / 2 у Python 3?",
        "options": [
            "int зі значенням 4",
            "float зі значенням 4.0",
            "str зі значенням '4'",
            "Буде помилка типу TypeError"
        ],
        "correct_index": 1,
        "explanation": "Оператор звичайного ділення / у Python 3 завжди повертає число з плаваючою крапкою float, навіть якщо ділення виконується націло. Для отримання цілого числа використовується цілочисельне ділення //."
    },
    {
        "id": "q-py-bool-casting",
        "prompt": "Що поверне вираз bool('False') у Python?",
        "options": [
            "False, тому що текст містить слово False",
            "True, тому що рядок не є порожнім",
            "None, оскільки рядок не може бути конвертований у bool",
            "Виникне помилка ValueError"
        ],
        "correct_index": 1,
        "explanation": "Будь-який непорожній рядок у Python оцінюється як True (Truthy). Лише порожній рядок '' перетворюється на False."
    },
    {
        "id": "q-py-slicing-safety",
        "prompt": "Що станеться при виконанні зрізу 'python'[:100]?",
        "options": [
            "Виникне помилка IndexError: string index out of range",
            "Повернеться рядок 'python' без жодної помилки",
            "Повернеться None",
            "Рядок буде доповнено пробілами до 100 символів"
        ],
        "correct_index": 1,
        "explanation": "Зрізи у Python є безпечними до виходу за межі довжини: якщо кінцевий індекс перевищує довжину, зріз повертає всі доступні символи до кінця рядка."
    },
    {
        "id": "q-py-dict-get-behavior",
        "prompt": "Чому для читання даних з конфігураційного словника рекомендовано використовувати dict.get(key, default) замість dict[key]?",
        "options": [
            "dict.get працює вдвічі швидше",
            "dict[key] автоматично видаляє ключ після прочитання",
            "dict.get не викликає аварійне падіння з KeyError при відсутності ключа, а повертає резервне значення",
            "dict.get конвертує всі значення в тип str"
        ],
        "correct_index": 2,
        "explanation": "Метод .get() повертає значення за замовчуванням (None або передане значення), якщо ключ відсутній, запобігаючи неперехопленим виняткам KeyError."
    },
    {
        "id": "q-py-list-vs-tuple",
        "prompt": "Яка головна відмінність між списком (list) та кортежем (tuple)?",
        "options": [
            "Список може зберігати лише числа, а кортеж — будь-які типи",
            "Список є змінюваним (mutable), а кортеж — незмінним (immutable)",
            "Кортеж не підтримує індексацію за номерами",
            "Списки не можна передавати у функції"
        ],
        "correct_index": 1,
        "explanation": "Списки можна модифікувати на місці (.append, .pop, зміна елементів за індексом), а кортеж після створення не можна змінити, що забезпечує захист даних та дозволяє використовувати його як ключ словника."
    },
    {
        "id": "q-py-for-break-else",
        "prompt": "Коли виконується блок else у циклі for ... else?",
        "options": [
            "Кожного разу після кожної ітерації",
            "Лише тоді, коли цикл було достроково перервано інструкцією break",
            "Лише тоді, коли цикл завершився природно (без виклику break)",
            "Якщо список був порожнім на початку"
        ],
        "correct_index": 2,
        "explanation": "Блок else у циклах виконується лише тоді, коли всі ітерації циклу завершилися успішно без виклику інструкції break."
    },
    {
        "id": "q-py-mutable-default-trap",
        "prompt": "Чому не можна оголошувати функцію як def add_item(item, items=[]):?",
        "options": [
            "Синтаксис Python забороняє списки як аргументи",
            "Список створюється один раз при завантаженні функції і зберігатиме стан між різними викликами",
            "Ця функція працюватиме лише один раз",
            "Список items автоматично очищатиметься операційною системою"
        ],
        "correct_index": 1,
        "explanation": "Значення за замовчуванням обчислюються один раз під час визначення функції. Якщо об'єкт змінний (список або словник), він зберігає всі зміни між викликами."
    },
    {
        "id": "q-py-is-vs-eq",
        "prompt": "Чим відрізняється оператор == від оператора is?",
        "options": [
            "is порівнює швидкість виконання, а == — значення",
            "== порівнює значення (еквівалентність), а is перевіряє ідентичність об'єктів (одну й ту саму адресу в пам'яті)",
            "Вони повністю ідентичні і взаємозамінні",
            "is використовується лише для рядків"
        ],
        "correct_index": 1,
        "explanation": "== перевіряє рівність значень двох об'єктів, тоді як is порівнює їхні адреси в пам'яті (ідентичність)."
    },
    {
        "id": "q-py-set-complexity",
        "prompt": "Яка середня алгоритмічна складність перевірки наявності елемента item in my_set у множині set?",
        "options": [
            "O(n) — пропорційно кількості елементів",
            "O(1) — константний час завдяки хеш-таблиці",
            "O(log n) — логарифмічний час",
            "O(n^2) — квадратичний час"
        ],
        "correct_index": 1,
        "explanation": "Множини set побудовані на основі хеш-таблиць, тому перевірка наявності елемента виконується за середній час O(1)."
    },
    {
        "id": "q-py-yield-memory",
        "prompt": "Чому використання генераторів з yield є критично важливим при читанні великих файлів логів?",
        "options": [
            "Генератори автоматично стискають файл на диску",
            "Генератор видає дані по одному рядку, споживаючи фіксований мінімальний обсяг RAM O(1)",
            "Генератори працюють швидше за будь-який C-код",
            "Генератори перетворюють текст у бінарний формат"
        ],
        "correct_index": 1,
        "explanation": "Генератор працює ліниво і завантажує в пам'ять лише один поточний елемент, запобігаючи переповненню пам'яті (Out of Memory)."
    },
    {
        "id": "q-py-wraps-purpose",
        "prompt": "Яке призначення декоратора @functools.wraps(func) при написанні власних декораторів?",
        "options": [
            "Прискорює роботу функції в 2 рази",
            "Зберігає оригінальне ім'я (__name__) та документацію (__doc__) задекорованої функції",
            "Автоматично перехоплює всі помилки",
            "Перетворює синхронну функцію на асинхронну"
        ],
        "correct_index": 1,
        "explanation": "Без @functools.wraps задекорована функція втрачає своє початкове ім'я та документацію, отримуючи ім'я внутрішнього wrapper, що ускладнює дебагінг та генерацію документації."
    },
    {
        "id": "q-py-pep8-indentation",
        "prompt": "Скільки пробілів на один рівень вкладеності вимагає стандарт PEP 8 у Python?",
        "options": [
            "2 пробіли або 1 табуляція",
            "Рівно 4 пробіли (табуляція не рекомендується)",
            "8 пробілів",
            "Будь-яка кількість, аби вона була однаковою у файлі"
        ],
        "correct_index": 1,
        "explanation": "Офіційний стандарт PEP 8 суворо вимагає рівно 4 пробіли на кожен рівень відступу. Використання табуляції категорично не рекомендується."
    },
    {
        "id": "q-py-match-case",
        "prompt": "Який символ використовується у конструкції match / case як варіант за замовчуванням (wildcard/default)?",
        "options": [
            "case default:",
            "case _:",
            "case *:",
            "case else:"
        ],
        "correct_index": 1,
        "explanation": "Символ підкреслення _ у конструкції match / case слугує шаблоном відповідності за замовчуванням (wildcard)."
    },
    {
        "id": "q-py-dataclass-decorator",
        "prompt": "Яку головну перевагу надає декоратор @dataclass для класів у Python?",
        "options": [
            "Автоматично генерує конструктор __init__, метод __repr__ та методи порівняння на основі анотацій типів",
            "Пришвидшує виконання коду в 10 разів",
            "Забороняє додавати нові методи до класу",
            "Робить клас асинхронним"
        ],
        "correct_index": 0,
        "explanation": "Декоратор @dataclass позбавляє від рутинного написання бойлерплейту __init__ та __repr__."
    },
    {
        "id": "q-py-type-union-syntax",
        "prompt": "Як у сучасному Python (версії 3.10+) рекомендується записувати тип змінної, яка може бути цілим числом або None?",
        "options": [
            "int or None",
            "int | None",
            "Union(int, None)",
            "int?"
        ],
        "correct_index": 1,
        "explanation": "Починаючи з Python 3.10, оператор вертикальної риски | використовується для об'єднання типів (Union Types): int | None замість застарілого Optional[int]."
    }
]

INTERVIEW_QUESTIONS = [
    {
        "id": "iq-python-mutable-vs-immutable",
        "question": "У чому різниця між змінними (mutable) та незмінними (immutable) типами даних у Python? Наведіть приклади.",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """У Python усі типи даних поділяються на дві категорії за можливістю модифікації в пам'яті:

1. Незмінні (Immutable) типи:
- Приклади: int, float, str, bool, tuple, frozenset.
- Особливість: після створення об'єкта його стан неможливо змінити. Будь-яка операція (наприклад, конкатенація рядків або арифметична дія) створює абсолютно новий об'єкт у купі пам'яті та перенаправляє змінну на нову адресу.
- Перевага: безпека в багатопотоковому середовищі та можливість використання як ключів словника (завдяки незмінному хешу).

2. Змінні (Mutable) типи:
- Приклади: list, dict, set.
- Особливість: вміст об'єкта можна змінювати на місці (in-place) за допомогою методів append(), pop(), присвоєння за ключем без створення нового об'єкта в пам'яті.
- Підводний камінь: якщо дві змінні вказують на один і той самий список (b = a), зміна через b змінить і дані в a. Також змінювані об'єкти не можна використовувати як значення аргументів за замовчуванням у функціях."""
    },
    {
        "id": "iq-python-is-vs-equal",
        "question": "Поясніть різницю між операторами '==' та 'is'. Чому перевіряти на None потрібно виключно через 'is'?",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """Різниця між '==' та 'is':

1. Оператор '==' перевіряє рівність значень (Value Equality):
Він викликає магічний метод __eq__ лівого об'єкта та перевіряє, чи еквівалентний вміст двох об'єктів. Наприклад, два різні списки [1, 2] == [1, 2] повернуть True.

2. Оператор 'is' перевіряє ідентичність об'єктів (Reference Identity):
Він порівнює адреси двох об'єктів в оперативній пам'яті (id(a) == id(b)). Він повертає True лише тоді, коли обидві змінні посилаються на один і той самий екземпляр у пам'яті.

Чому перевірка на None виконується через 'is':
None у Python є синглтоном — в пам'яті інтерпретатора CPython існує строго один екземпляр NoneType.
Перевірка 'if x is None' виконується за одну процесорну інструкцію порівняння покажчиків і не може бути випадково зламана перевизначенням методу __eq__ у кастомному класі. Це офіційна вимога стандарту PEP 8."""
    },
    {
        "id": "iq-python-scope-legb",
        "question": "Як працює правило LEGB для областей видимості у Python?",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """Правило LEGB визначає пріоритет пошуку змінної інтерпретатором Python:

1. L (Local) — локальна область видимості поточної функції. Змінні, створені всередині функції або передані як аргументи, шукаються в першу чергу.
2. E (Enclosing) — область видимості огортаючої (зовнішньої) функції для вкладених функцій або замикань (closures).
3. G (Global) — область видимості поточного модуля найвищого рівня (змінні, оголошені поза всіма функціями файлу).
4. B (Built-in) — вбудовані назви та функції мови Python (len, range, print, Exception тощо).

Якщо змінну не знайдено в жодній із цих чотирьох областей, Python викидає виняток NameError."""
    },
    {
        "id": "iq-python-default-mutable-trap",
        "question": "Чому небезпечно використовувати змінювані об'єкти (list, dict) як аргументи функції за замовчуванням, і як це правильно виправити?",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """Проблема виникає через те, що у Python вираз значення за замовчуванням обчислюється РІВНО ОДИН РАЗ — у момент завантаження та визначення функції інтерпретатором, а не при кожному її виклику.

Якщо оголосити:
def append_event(event, event_list=[]):
    event_list.append(event)
    return event_list

Той самий список в пам'яті буде повторно використовуватися у всіх наступних викликах функції. Дані першого користувача потраплять до другого.

Правильне вирішення (Sentinel pattern):
def append_event(event, event_list=None):
    if event_list is None:
        event_list = []
    event_list.append(event)
    return event_list

Значення за замовчуванням встановлюється в незмінний None, а новий екземпляр списку створюється всередині тіла функції для кожного окремого виклику."""
    },
    {
        "id": "iq-python-generators-yield",
        "question": "Що таке генератор у Python, чим yield відрізняється від return і яка від цього вигода у бекенді?",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """Генератор — це спеціальна функція, яка повертає ітератор і генерує послідовність значень «ліниво» (на вимогу).

Відмінність yield від return:
- return завершує роботу функції повністю, очищаючи її локальний стек і повертаючи фінальне значення.
- yield повертає поточне значення тому, хто викликав ітератор, і «заморожує» стан функції (всі локальні змінні та поточну позицію коду). При наступному запиті через next() виконання продовжується з точки зупинки.

Вигода для бекенду:
1. Константне використання пам'яті O(1): при обробці файлів логів на десятки гігабайт генератор завантажує в пам'ять лише один рядок за раз.
2. Стримінг даних: дозволяє передавати перші шматки відповіді (HTTP streaming chunks) клієнту негайно, не чекаючи завершення всієї обробки."""
    },
    {
        "id": "iq-python-decorators-pattern",
        "question": "Як працюють декоратори у Python і навіщо потрібен functools.wraps?",
        "difficulty": 1,
        "grade": "Junior",
        "model_answer": """Декоратор — це патерн проектування, реалізований як функція вищого порядку, яка приймає іншу функцію як аргумент, додає додаткову поведінку (логування, кешування, аутентифікацію) і повертає оновлену функцію.

Синтаксис @my_decorator перед функцією еквівалентний запису func = my_decorator(func).

Навіщо потрібен @functools.wraps:
Коли функція огортається внутрішньою функцією wrapper, вона втрачає свої оригінальні метадані: func.__name__ стає 'wrapper', а рядок документації func.__doc__ втрачається.
Декоратор @functools.wraps(func) копіює оригінальні метадані (назву, модуль, docstring, анотації типів) у функцію wrapper, що критично важливо для налагодження та автогенерації API-документації у FastAPI."""
    }
]

REINFORCEMENT_TASKS = [
    {
        "id": "rf-py-bill-splitter",
        "title": "Розрахунок частки рахунку відвідувача",
        "prompt": "Напишіть функцію split_bill(total_amount: float, people_count: int) -> float, яка розраховує частку одного відвідувача рахунку (округлено до 2 знаків). Якщо people_count <= 0, викиньте ValueError.",
        "test_code": """assert split_bill(100.0, 2) == 50.0
assert split_bill(100.0, 3) == 33.33
try:
    split_bill(100.0, 0)
    assert False
except ValueError:
    pass
""",
        "solution_code": """def split_bill(total_amount: float, people_count: int) -> float:
    if people_count <= 0:
        raise ValueError("Кількість людей має бути додатною")
    return round(total_amount / people_count, 2)
"""
    },
    {
        "id": "rf-py-email-masker",
        "title": "Маскування адреси електронної пошти",
        "prompt": "Напишіть функцію mask_email(email: str) -> str. Якщо email = 'alex.dev@gmail.com', функція повинна повертати першу літеру, три зірочки, останню літеру імені перед @ та домен: 'a***v@gmail.com'. Якщо ім'я коротше 2 символів, поверніть email без змін.",
        "test_code": """assert mask_email('alex.dev@gmail.com') == 'a***v@gmail.com'
assert mask_email('daniil@test.org') == 'd***l@test.org'
assert mask_email('a@b.com') == 'a@b.com'
""",
        "solution_code": """def mask_email(email: str) -> str:
    if "@" not in email:
        return email
    user_part, domain = email.split("@", 1)
    if len(user_part) < 2:
        return email
    return f"{user_part[0]}***{user_part[-1]}@{domain}"
"""
    },
    {
        "id": "rf-py-palindrome-checker",
        "title": "Перевірка рядка на паліндром",
        "prompt": "Напишіть функцію is_palindrome(text: str) -> bool, яка перевіряє, чи читається рядок однаково зліва направо та справа наліво. Ігноруйте пробіли та регістр: переведіть text у нижній регістр і видаліть пробіли перед порівнянням із реверсом [::-1].",
        "test_code": """assert is_palindrome('Радар') is True
assert is_palindrome('A man a plan a canal Panama'.replace(' ', '')) is True
assert is_palindrome('python') is False
""",
        "solution_code": """def is_palindrome(text: str) -> bool:
    clean = text.lower().replace(" ", "")
    return clean == clean[::-1]
"""
    },
    {
        "id": "rf-py-cart-tax-calculator",
        "title": "Розрахунок проміжної та фінальної суми кошика з податком",
        "prompt": "Напишіть функцію calculate_cart_totals(prices: list[float], tax_rate: float = 0.2) -> tuple[float, float]: повертає кортеж із двох округлених до 2 знаків чисел: (subtotal, total_with_tax).",
        "test_code": """sub, tot = calculate_cart_totals([100.0, 200.0])
assert sub == 300.0 and tot == 360.0
""",
        "solution_code": """def calculate_cart_totals(prices: list[float], tax_rate: float = 0.2) -> tuple[float, float]:
    subtotal = sum(prices)
    total_with_tax = subtotal * (1 + tax_rate)
    return round(subtotal, 2), round(total_with_tax, 2)
"""
    },
    {
        "id": "rf-py-query-string-parser",
        "title": "Парсинг параметрів query-рядка у словник",
        "prompt": "Напишіть функцію parse_query(query_str: str) -> dict[str, str]: розбирає рядок 'page=2&limit=50&sort=asc' у словник {'page': '2', 'limit': '50', 'sort': 'asc'}. Якщо query_str порожній, повертає {}.",
        "test_code": """assert parse_query('') == {}
assert parse_query('page=1&sort=desc') == {'page': '1', 'sort': 'desc'}
""",
        "solution_code": """def parse_query(query_str: str) -> dict[str, str]:
    if not query_str:
        return {}
    res = {}
    pairs = query_str.split("&")
    for pair in pairs:
        if "=" in pair:
            k, v = pair.split("=", 1)
            res[k] = v
    return res
"""
    },
    {
        "id": "rf-py-safe-get-nested",
        "title": "Безпечне читання з вкладеного словника",
        "prompt": "Напишіть функцію get_nested(data: dict, *keys, default=None): послідовно спускається по ключах у вкладеному словнику data. Якщо хоча б один ключ відсутній або значення не є словником, повертає default.",
        "test_code": """d = {'user': {'profile': {'name': 'Oleh'}}}
assert get_nested(d, 'user', 'profile', 'name') == 'Oleh'
assert get_nested(d, 'user', 'settings', 'theme', default='dark') == 'dark'
""",
        "solution_code": """def get_nested(data: dict, *keys, default=None):
    current = data
    for k in keys:
        if not isinstance(current, dict) or k not in current:
            return default
        current = current[k]
    return current
"""
    }
]
