"""
Lessons 1 to 6 for Python Core:
1. Intro: print, variables, scalar types, basic arithmetic (+, -, *, /, //, %, **), type casting.
2. Strings: indexing, slicing, f-strings, methods (.strip, .lower, .upper, .replace, .split, .join).
3. Boolean logic: comparisons, and/or/not, if/elif/else, truthiness, is None vs ==.
4. Loops: for, while, range, enumerate, break, continue, else in loops.
5. Lists: creation, mutability, methods (.append, .extend, .pop, .remove), min/max/sum, sorting, list comprehensions.
6. Tuples: immutability, creation, indexing, slicing, tuple unpacking, *rest.

Strict pedagogical progression:
- Lessons 1-3: NO def, NO import, NO loops, NO classes.
- Lessons 4-6: NO def, NO classes.
- Every microtask has human-friendly condition: Context -> Дано: -> Завдання:
- Zero emojis.
"""

LESSONS_1_6 = [
    {
        "id": "lesson-python-core-1",
        "node_id": "python-core",
        "title": "Вступ до Python: змінні, базові типи та арифметичні операції",
        "outcome": "Опануєте базовий синтаксис мови, роботу з функцією print(), правила іменування змінних за стандартом PEP 8, роботу зі скалярними типами даних (int, float, str, bool), арифметичні оператори та явне перетворення типів.",
        "sequence": 1,
        "steps": [
            {
                "title": "Що таке Python і як працює функція print()",
                "content": """Python — це високорівнева інтерпретована мова програмування з простим і виразним синтаксисом. Інтерпретатор читає вихідний код послідовно зверху вниз рядок за рядком і виконує кожну інструкцію.

### Навіщо потрібен вивід у консоль
У бекенд-розробці серверні програми часто працюють у фоні без графічного інтерфейсу (наприклад, усередині Docker-контейнерів). Базовий спосіб побачити, що відбувається всередині програми, перевірити проміжні результати або стан сервісу — це вивід інформації в консоль через функцію print().

### Параметри функції print()
Функція print() може приймати будь-яку кількість значень через кому. За замовчуванням вона розділяє їх одним пробілом і завершує вивід переносом рядка.

Для керування виводом існують два ключові параметри:
1. sep (separator) — рядок-розділювач між переданими аргументами. За замовчуванням це пробіл (" ").
2. end — символ, який виводиться в самому кінці. За замовчуванням це перенос рядка ("\\n").

### Коментарі в коді
Символ решітки (#) позначає початок коментаря. Інтерпретатор ігнорує весь текст після # до кінця рядка. Коментарі пояснюють призначення коду іншим інженерам команди.""",
                "code_example": """# Базовий вивід текстових повідомлень і чисел
print("Бекенд-сервіс запущено")
print("Версія API:", 2)

# Використання спеціального розділювача sep
print("Сервер", "Порт", 8080, sep=" -> ")

# Вивід без переходу на новий рядок
print("Перевірка підключення до бази...", end=" ")
print("Успішно!")""",
                "micro_task": {
                    "prompt": """Під час ініціалізації бекенд-сервісу необхідно вивести в термінал системний статус для моніторингу.

Дано параметри:
- Ідентифікатор сервісу: '[API]'
- Порт підключення: 'PORT: 8080'
- Стан готовності: 'STATUS: OK'

Завдання:
1. Викличте функцію print() з цими трьома значеннями через кому.
2. Вкажіть параметр sep=' | ' (пробіл, вертикальна риска, пробіл) для розділення значень.
3. Вкажіть параметр end='\\n' для завершення рядка переносом.""",
                    "starter_code": """# 1. Викличте print() з трьома аргументами
# 2. Додайте sep=' | ' та end='\\n'
""",
                    "test_code": """assert True
""",
                    "solution_code": """print("[API]", "PORT: 8080", "STATUS: OK", sep=" | ", end="\\n")
""",
                    "solution_explanation": "Функція print() виводить передані аргументи, автоматично вставляючи між ними розділювач sep і додаючи символ завершення end.",
                    "acceptance_criteria": [
                        "Викликано print() з '[API]', 'PORT: 8080', 'STATUS: OK'",
                        "Вказано sep=' | '",
                        "Вказано end='\\n'"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Передайте три значення через кому в print('[API]', 'PORT: 8080', 'STATUS: OK', sep=' | ', end='\\n')."
                        },
                        {
                            "level": 2,
                            "content": "Точний код: print('[API]', 'PORT: 8080', 'STATUS: OK', sep=' | ', end='\\n')"
                        }
                    ]
                }
            },
            {
                "title": "Змінні та правила іменування за стандартом PEP 8",
                "content": """Змінна — це іменоване посилання на об'єкт або значення в оперативній пам'яті комп'ютера. Змінні дозволяють зберігати дані, повторно використовувати їх у розрахунках і робити логіку програми зрозумілою.

### Оголошення та присвоєння
У Python змінна створюється автоматично в момент першого присвоєння їй значення за допомогою оператора =. Зліва завжди пишеться назва змінної, справа — значення.

### Стиль іменування snake_case (PEP 8)
Усі інженери на Python дотримуються єдиного стандарту оформлення коду — PEP 8.
Для назв змінних обов'язково використовується стиль snake_case:
- Лише малі літери латинського алфавіту.
- Слова обов'язково розділяються знаком підкреслення (_).
- Назви мають бути змістовними і описувати призначення даних (user_email замість u, items_count замість c).

Правила синтаксису:
- Назва може містити літери, цифри та знак підкреслення.
- Назва НЕ може починатися з цифри (наприклад, 1st_order — синтаксична помилка, order_1 — правильно).
- Не можна використовувати зарезервовані слова мови (def, class, print, if, return).""",
                "code_example": """# Оголошення змінних за стандартом snake_case
service_title = "Billing API"
timeout_seconds = 30
is_active = True

print("Сервіс:", service_title)
print("Таймаут (сек):", timeout_seconds)

# Оновлення значення змінної
timeout_seconds = 60
print("Оновлений таймаут:", timeout_seconds)""",
                "micro_task": {
                    "prompt": """Для підключення бекенд-додатка до бази даних необхідно налаштувати параметри конфігурації.

Дано параметри конфігурації:
- Хост сервера: 'localhost'
- Порт підключення: 5432
- Прапорець активності: True

Завдання:
1. Створіть змінну db_host зі значенням 'localhost'.
2. Створіть змінну db_port зі значенням 5432.
3. Створіть змінну is_connected зі значенням True.
4. Виведіть ці три змінні за допомогою print(), використовуючи розділювач sep=' : '.""",
                    "starter_code": """# 1. Оголосіть db_host
# 2. Оголосіть db_port
# 3. Оголосіть is_connected
# 4. Виведіть їх через print() з розділювачем ' : '
""",
                    "test_code": """assert 'db_host' in locals(), "Створіть змінну db_host"
assert db_host == 'localhost', "db_host має дорівнювати 'localhost'"
assert 'db_port' in locals(), "Створіть змінну db_port"
assert db_port == 5432, "db_port має дорівнювати 5432"
assert 'is_connected' in locals(), "Створіть змінну is_connected"
assert is_connected is True, "is_connected має бути True"
""",
                    "solution_code": """db_host = "localhost"
db_port = 5432
is_connected = True
print(db_host, db_port, is_connected, sep=" : ")
""",
                    "solution_explanation": "Створено три змінні різних типів (str, int, bool) з іменами за стандартом PEP 8 та виведено через print з sep=' : '.",
                    "acceptance_criteria": [
                        "Створено db_host = 'localhost'",
                        "Створено db_port = 5432",
                        "Створено is_connected = True",
                        "Викликано print(..., sep=' : ')"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Оголосіть три рядки: db_host = 'localhost', db_port = 5432, is_connected = True. Потім print(db_host, db_port, is_connected, sep=' : ')."
                        },
                        {
                            "level": 2,
                            "content": "Точний код:\ndb_host = 'localhost'\ndb_port = 5432\nis_connected = True\nprint(db_host, db_port, is_connected, sep=' : ')"
                        }
                    ]
                }
            },
            {
                "title": "Базові типи даних та арифметичні оператори",
                "content": """Кожне значення в Python належить до певного типу. Для надійної роботи розрахунків у бекенді важливо точно розуміти різницю між ними.

### Чотири базові скалярні типи
1. int — цілі числа (42, -10, 0).
2. float — дробові числа з плаваючою крапкою (19.99, -0.5, 3.14). Розділювачем завжди є крапка.
3. str — текстові рядки у лапках ('order_12', "success").
4. bool — булевий тип: True або False (завжди з великої літери).

### Арифметичні оператори у Python
- Додавання (+): 10 + 5 дає 15.
- Віднімання (-): 10 - 5 дає 5.
- Множення (*): 10 * 5 дає 50.
- Звичайне ділення (/): 10 / 4 дає 2.5 (завжди повертає float, навіть 4 / 2 дає 2.0).
- Цілочисельне ділення (//): 10 // 4 дає 2 (відкидає дробову частину).
- Остача від ділення (%): 10 % 4 дає 2 (залишок від ділення).
- Піднесення до степеня (**): 2 ** 3 дає 8.""",
                "code_example": """# Розрахунок вартості замовлення
item_price = 150.0
quantity = 4
discount = 50.0

subtotal = item_price * quantity
total = subtotal - discount

print("Сума товарів:", subtotal)
print("Разом зі знижкою:", total)

# Приклад розрахунку кількості сторінок (пагінація)
total_records = 47
page_size = 10
full_pages = total_records // page_size
remaining = total_records % page_size

print("Повних сторінок:", full_pages)
print("Залишок на останній сторінці:", remaining)""",
                "micro_task": {
                    "prompt": """Для розрахунку замовлення в інтернет-магазині необхідно порахувати підсумковий чек покупця з урахуванням вартості доставки.

Дано:
- Вартість 1 штуки товару: item_price = 250
- Кількість придбаних одиниць: item_count = 3
- Вартість кур'єрської доставки: delivery_fee = 70

Завдання:
1. Створіть змінну subtotal (вартість товарів як item_price помножити на item_count).
2. Створіть змінну final_total (підсумкова вартість як subtotal плюс delivery_fee).
3. Виведіть значення final_total у консоль.""",
                    "starter_code": """item_price = 250
item_count = 3
delivery_fee = 70

# 1. Розрахуйте subtotal
# 2. Розрахуйте final_total
# 3. Виведіть final_total
""",
                    "test_code": """assert 'subtotal' in locals(), "Створіть змінну subtotal"
assert subtotal == 750, f"Очікувалося subtotal == 750, отримано {subtotal}"
assert 'final_total' in locals(), "Створіть змінну final_total"
assert final_total == 820, f"Очікувалося final_total == 820, отримано {final_total}"
""",
                    "solution_code": """item_price = 250
item_count = 3
delivery_fee = 70

subtotal = item_price * item_count
final_total = subtotal + delivery_fee
print(final_total)
""",
                    "solution_explanation": "Множимо ціну товару на кількість, отримуючи 750, після чого додаємо доставку 70, отримуючи 820.",
                    "acceptance_criteria": [
                        "Створено subtotal зі значенням 750",
                        "Створено final_total зі значенням 820",
                        "Виведено final_total у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте формули: subtotal = item_price * item_count, final_total = subtotal + delivery_fee, print(final_total)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nsubtotal = item_price * item_count\nfinal_total = subtotal + delivery_fee\nprint(final_total)"
                        }
                    ]
                }
            },
            {
                "title": "Явне перетворення типів даних (Type Casting)",
                "content": """У реальних бекенд-сервісах дані від клієнта часто надходять у вигляді тексту (наприклад, параметри з URL-адреси або значення з веб-форм). Щоб виконувати з ними математичні розрахунки, текст необхідно явно перетворити на відповідне число.

### Функції перетворення типів
- int(value) — перетворює рядок або число на ціле (наприклад, int("42") дасть 42). Якщо передати float, дробова частина відкидається (int(9.99) дасть 9).
- float(value) — перетворює рядок або ціле число на число з плаваючою крапкою (float("19.5") дасть 19.5, float(5) дасть 5.0).
- str(value) — перетворює будь-яке значення на текст (str(42) дасть "42", str(True) дасть "True").
- bool(value) — перетворює значення на логічне. Порожній рядок "", число 0 та None перетворюються на False, будь-які інші непорожні значення дають True.""",
                "code_example": """# Дані, отримані з текстового запиту API
raw_price = "199.95"
raw_quantity = "3"

# Перетворення рядків на числа для обчислень
price = float(raw_price)
quantity = int(raw_quantity)

order_sum = price * quantity
print("Сума замовлення:", round(order_sum, 2))

# Зворотне перетворення в текст для збереження
status_code = 200
log_entry = "Response code: " + str(status_code)
print(log_entry)""",
                "micro_task": {
                    "prompt": """Під час обробки форми замовлення параметри надійшли на бекенд у вигляді текстових рядків. Необхідно перетворити їх на числові типи та розрахувати загальну суму.

Дано текстові вхідні дані:
- Ціна товару: raw_price = '150.50' (тип str)
- Кількість штук: raw_count = '4' (тип str)

Завдання:
1. Перетворіть raw_price на число з плаваючою крапкою за допомогою float() та збережіть у змінну price.
2. Перетворіть raw_count на ціле число за допомогою int() та збережіть у змінну count.
3. Розрахуйте загальну суму total = price * count.
4. Виведіть значення total у консоль.""",
                    "starter_code": """raw_price = "150.50"
raw_count = "4"

# 1. Перетворіть raw_price на float у змінну price
# 2. Перетворіть raw_count на int у змінну count
# 3. Обчисліть total = price * count
# 4. Виведіть total
""",
                    "test_code": """assert 'price' in locals(), "Створіть змінну price"
assert isinstance(price, float), "price має бути float"
assert price == 150.50, "price має дорівнювати 150.50"
assert 'count' in locals(), "Створіть змінну count"
assert isinstance(count, int), "count має бути int"
assert count == 4, "count має дорівнювати 4"
assert 'total' in locals(), "Створіть змінну total"
assert total == 602.0, f"Очікувалося total == 602.0, отримано {total}"
""",
                    "solution_code": """raw_price = "150.50"
raw_count = "4"

price = float(raw_price)
count = int(raw_count)
total = price * count
print(total)
""",
                    "solution_explanation": "Перетворюємо рядки у float та int для виконання коректного множення, отримуючи 602.0.",
                    "acceptance_criteria": [
                        "Створено змінну price як float(raw_price)",
                        "Створено змінну count як int(raw_count)",
                        "Створено змінну total зі значенням 602.0",
                        "Виведено total у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть price = float(raw_price), count = int(raw_count), потім total = price * count та print(total)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nprice = float(raw_price)\ncount = int(raw_count)\ntotal = price * count\nprint(total)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-2",
        "node_id": "python-core",
        "title": "Робота з текстом: рядки (str), індексація, зрізи та методи",
        "outcome": "Опануєте роботу з текстовими даними, доступ до символів за індексом, витягнення підрядків за допомогою зрізів [start:stop:step], форматування через f-strings та базові методи очищення та трансформації тексту.",
        "sequence": 2,
        "steps": [
            {
                "title": "Рядки, індексація та довжина рядка len()",
                "content": """Рядок (str) у Python — це впорядкована послідовність символів Юнікоду. Рядки в Python є незмінними (immutable): після створення рядка не можна змінити окремий символ на інший.

### Індексація символів
Кожен символ рядка має свій числовий індекс:
- Пряма індексація починається з 0 (перший символ має індекс [0], другий — [1] тощо).
- Зворотна індексація починається з -1 (останній символ рядка має індекс [-1], передостанній — [-2]).

Спроба звернутися за індексом, якого не існує (наприклад, [100] для короткого слова), викликає помилку IndexError.

### Довжина рядка: функція len()
Вбудована функція len(string) повертає загальну кількість символів у рядку, включаючи пробіли та розділові знаки.""",
                "code_example": """api_route = "/api/v1/orders"

# Отримання довжини рядка
route_length = len(api_route)
print("Довжина маршруту:", route_length)

# Отримання символів за індексами
first_char = api_route[0]      # '/'
second_char = api_route[1]     # 'a'
last_char = api_route[-1]      # 's'

print("Перший символ:", first_char)
print("Останній символ:", last_char)""",
                "micro_task": {
                    "prompt": """Сервер згенерував системний ідентифікатор сесії. Необхідно перевірити його довжину та витягти контрольні символи.

Дано рядок ідентифікатора:
- session_token = 'tok_usr_9981'

Завдання:
1. Обчисліть довжину рядка session_token за допомогою len() та збережіть у змінну token_length.
2. Витягніть перший символ рядка за індексом [0] та збережіть у змінну first_char.
3. Витягніть останній символ рядка за індексом [-1] та збережіть у змінну last_char.
4. Виведіть token_length, first_char та last_char через print().""",
                    "starter_code": """session_token = "tok_usr_9981"

# 1. Збережіть довжину у token_length
# 2. Збережіть перший символ у first_char
# 3. Збережіть останній символ у last_char
# 4. Виведіть token_length, first_char, last_char
""",
                    "test_code": """assert 'token_length' in locals(), "Створіть змінну token_length"
assert token_length == 12, f"Очікувалася довжина 12, отримано {token_length}"
assert 'first_char' in locals(), "Створіть змінну first_char"
assert first_char == 't', f"Очікувався символ 't', отримано {first_char}"
assert 'last_char' in locals(), "Створіть змінну last_char"
assert last_char == '1', f"Очікувався символ '1', отримано {last_char}"
""",
                    "solution_code": """session_token = "tok_usr_9981"

token_length = len(session_token)
first_char = session_token[0]
last_char = session_token[-1]
print(token_length, first_char, last_char)
""",
                    "solution_explanation": "len() повертає довжину 12, індекс [0] дає перший символ 't', індекс [-1] дає останній символ '1'.",
                    "acceptance_criteria": [
                        "Створено token_length == 12",
                        "Створено first_char == 't'",
                        "Створено last_char == '1'",
                        "Виведено значення в консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "token_length = len(session_token), first_char = session_token[0], last_char = session_token[-1]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ntoken_length = len(session_token)\nfirst_char = session_token[0]\nlast_char = session_token[-1]\nprint(token_length, first_char, last_char)"
                        }
                    ]
                }
            },
            {
                "title": "Зрізи рядків (Slicing): синтаксис [start:stop:step]",
                "content": """Зріз (slice) дозволяє витягти фрагмент (підрядок) з вихідного рядка. Це одна з найпотужніших та найчастіше використовуваних конструкцій у бекенді для витягу префіксів, суфіксів, кодів валют або дат.

### Синтаксис зрізу
Записується у квадратних дужках: `рядок[start:stop:step]`
- start — початковий індекс зрізу (включається в результат). Якщо не вказано, береться від початку (0).
- stop — кінцевий індекс зрізу (НЕ включається в результат). Зріз зупиняється перед цим індексом.
- step — крок зрізу (за замовчуванням 1). Від'ємний крок -1 розгортає рядок у зворотному напрямку.""",
                "code_example": """transaction_id = "TX_2026_94821"

# Витяг префікса типу транзакції (перші два символи: індекси 0 та 1)
prefix = transaction_id[0:2]     # "TX"
print("Префікс:", prefix)

# Витяг року (індекси від 3 до 7)
year = transaction_id[3:7]       # "2026"
print("Рік транзакції:", year)

# Отримання останніх 5 символів (суфікс)
suffix = transaction_id[-5:]     # "94821"
print("Номер:", suffix)

# Реверс рядка за допомогою кроку -1
reversed_id = transaction_id[::-1]
print("Реверс:", reversed_id)""",
                "micro_task": {
                    "prompt": """У платіжному шлюзі кожен ідентифікатор транзакції починається з префікса сервісу і завершується унікальним номером. Необхідно витягти обидві частини за допомогою зрізів.

Дано рядок транзакції:
- invoice_code = 'INV-98234-UA'

Завдання:
1. За допомогою зрізу [:3] витягніть перші три символи (префікс 'INV') та збережіть у змінну doc_type.
2. За допомогою зрізу [-2:] витягніть останні два символи (код країни 'UA') та збережіть у змінну country_code.
3. Виведіть doc_type та country_code через кому у print().""",
                    "starter_code": """invoice_code = "INV-98234-UA"

# 1. Витягніть перші 3 символи у doc_type
# 2. Витягніть останні 2 символи у country_code
# 3. Виведіть їх через print()
""",
                    "test_code": """assert 'doc_type' in locals(), "Створіть змінну doc_type"
assert doc_type == 'INV', f"Очікувалося 'INV', отримано {doc_type}"
assert 'country_code' in locals(), "Створіть змінну country_code"
assert country_code == 'UA', f"Очікувалося 'UA', отримано {country_code}"
""",
                    "solution_code": """invoice_code = "INV-98234-UA"

doc_type = invoice_code[:3]
country_code = invoice_code[-2:]
print(doc_type, country_code)
""",
                    "solution_explanation": "Зріз [:3] бере символи з індексами 0, 1, 2 ('INV'), а зріз [-2:] бере останні два символи ('UA').",
                    "acceptance_criteria": [
                        "Створено doc_type == 'INV'",
                        "Створено country_code == 'UA'",
                        "Виведено обидві змінні у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте invoice_code[:3] та invoice_code[-2:]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndoc_type = invoice_code[:3]\ncountry_code = invoice_code[-2:]\nprint(doc_type, country_code)"
                        }
                    ]
                }
            },
            {
                "title": "Форматування рядків (f-strings) та методи трансформації",
                "content": """У бекенді постійно потрібно формувати повідомлення для користувачів, SQL-запити, URL-посилання та системні логи. Сучасним стандартом Python є f-strings (форматовані рядкові літерали).

### f-strings у Python
Якщо поставити літеру f перед початком лапок, усередині рядка у фігурних дужках `{вираз}` можна вставляти змінні та математичні операції.

### Базові методи очищення та зміни рядків
Оскільки рядки незмінні, усі методи рядків повертають новий очищений рядок:
- .strip() — видаляє всі пробіли, табуляції та символи переносу рядка з початку та кінця рядка.
- .lower() — переводить усі літери в нижній регістр (для нормалізації email та логінів).
- .upper() — переводить усі літери у верхній регістр.
- .replace(old, new) — замінює всі входження підрядка old на new.
- .split(separator) — розбиває рядок на список частин за вказаним розділювачем.
- separator.join(list) — з'єднує елементи списку назад в один рядок.""",
                "code_example": """# Нормалізація введеного користувачем email
raw_email = "   User.Dev@Company.COM \\n"
clean_email = raw_email.strip().lower()
print("Очищений email:", clean_email)

# Форматування тексту через f-string
user_id = 702
status = "ACTIVE"
log_msg = f"[USER:{user_id}] Поточний статус: {status}"
print(log_msg)

# Заміна символів
phone = "+38-050-123-45-67"
clean_phone = phone.replace("-", "").replace("+", "")
print("Телефон без дефісів:", clean_phone)""",
                "micro_task": {
                    "prompt": """Під час реєстрації клієнт ввів свою електронну пошту з випадковими пробілами по краях та у змішаному регістрі. Необхідно нормалізувати email та сформувати системне повідомлення через f-string.

Дано сирі дані користувача:
- Введений email: raw_input = '  Client.Pro@Example.COM  '
- Ідентифікатор у системі: client_id = 501

Завдання:
1. Очистіть raw_input від пробілів по краях за допомогою .strip() та переведіть у нижній регістр за допомогою .lower(). Збережіть у змінну clean_email.
2. Створіть змінну welcome_msg за допомогою f-string у точному форматі: f'Користувач {client_id} зареєстрований: {clean_email}'.
3. Виведіть welcome_msg у консоль.""",
                    "starter_code": """raw_input = "  Client.Pro@Example.COM  "
client_id = 501

# 1. Очистіть email у змінну clean_email (.strip().lower())
# 2. Створіть welcome_msg через f-string
# 3. Виведіть welcome_msg
""",
                    "test_code": """assert 'clean_email' in locals(), "Створіть змінну clean_email"
assert clean_email == 'client.pro@example.com', f"Очікувалося 'client.pro@example.com', отримано '{clean_email}'"
assert 'welcome_msg' in locals(), "Створіть змінну welcome_msg"
assert welcome_msg == 'Користувач 501 зареєстрований: client.pro@example.com', f"Очікувалося 'Користувач 501 зареєстрований: client.pro@example.com', отримано '{welcome_msg}'"
""",
                    "solution_code": """raw_input = "  Client.Pro@Example.COM  "
client_id = 501

clean_email = raw_input.strip().lower()
welcome_msg = f"Користувач {client_id} зареєстрований: {clean_email}"
print(welcome_msg)
""",
                    "solution_explanation": "Метод .strip() видаляє зайві пробіли, .lower() приводить до єдиного нижнього регістру, а f-string вставляє змінні в готовий рядок.",
                    "acceptance_criteria": [
                        "Створено clean_email зі значенням 'client.pro@example.com'",
                        "Створено welcome_msg через f-string",
                        "Виведено welcome_msg у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Поєднайте виклики: clean_email = raw_input.strip().lower(), потім f'Користувач {client_id} зареєстрований: {clean_email}'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nclean_email = raw_input.strip().lower()\nwelcome_msg = f'Користувач {client_id} зареєстрований: {clean_email}'\nprint(welcome_msg)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-3",
        "node_id": "python-core",
        "title": "Булева логіка, оператори порівняння та розгалуження (if / elif / else)",
        "outcome": "Опануєте оператори порівняння (==, !=, <, >, <=, >=), логічні зв'язки and, or, not, конструкцію розгалуження if / elif / else, концепцію істинності (truthiness) та різницю між == та is None.",
        "sequence": 3,
        "steps": [
            {
                "title": "Оператори порівняння та логічні зв'язки (and, or, not)",
                "content": """Логічні вирази дозволяють програмі приймати рішення та обирати різні сценарії виконання в залежності від вхідних параметрів запиту або стану бази даних.

### Оператори порівняння
- Рівність (==): повертає True, якщо значення рівні (5 == 5 -> True). Не плутайте з оператором присвоєння =.
- Нерівність (!=): повертає True, якщо значення різні (5 != 3 -> True).
- Менше (<) та більше (>): перевірка числового порядку.
- Менше або дорівнює (<=) та більше або дорівнює (>=).

### Логічні зв'язки (Булеві оператори)
- and (І) — повертає True тоді й тільки тоді, коли обидві умови є True.
- or (АБО) — повертає True, якщо хоча б одна з умов є True.
- not (НІ) — інвертує логічне значення: not True дає False, not False дає True.""",
                "code_example": """user_age = 22
has_active_subscription = True
is_account_banned = False

# Складна перевірка прав доступу
can_access_content = (user_age >= 18) and has_active_subscription and (not is_account_banned)
print("Доступ дозволено:", can_access_content)

# Перевірка на спеціальні пільги
order_amount = 1200
is_vip = False
free_delivery = (order_amount >= 1000) or is_vip
print("Безкоштовна доставка:", free_delivery)""",
                "micro_task": {
                    "prompt": """Сервіс авторизації перевіряє право користувача на здійснення платіжної транзакції. Транзакція дозволена, якщо користувач верифікований, його баланс не менший за суму платежу, і аккаунт не заблокований.

Дано вхідні параметри:
- Сума транзакції: payment_amount = 450
- Поточний баланс: user_balance = 500
- Прапорець верифікації: is_verified = True
- Прапорець блокування: is_blocked = False

Завдання:
1. Складіть логічний вираз і збережіть у змінну can_pay: баланс більший або дорівнює payment_amount, AND is_verified дорівнює True, AND NOT is_blocked.
2. Виведіть значення can_pay у консоль.""",
                    "starter_code": """payment_amount = 450
user_balance = 500
is_verified = True
is_blocked = False

# 1. Створіть змінну can_pay
# 2. Виведіть can_pay
""",
                    "test_code": """assert 'can_pay' in locals(), "Створіть змінну can_pay"
assert can_pay is True, f"Очікувалося can_pay == True, отримано {can_pay}"
""",
                    "solution_code": """payment_amount = 450
user_balance = 500
is_verified = True
is_blocked = False

can_pay = (user_balance >= payment_amount) and is_verified and (not is_blocked)
print(can_pay)
""",
                    "solution_explanation": "Оскільки баланс 500 >= 450, користувач верифікований і не заблокований, вираз повертає True.",
                    "acceptance_criteria": [
                        "Створено змінну can_pay зі значенням True",
                        "Використано оператори >=, and, not",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть can_pay = (user_balance >= payment_amount) and is_verified and (not is_blocked)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ncan_pay = (user_balance >= payment_amount) and is_verified and (not is_blocked)\nprint(can_pay)"
                        }
                    ]
                }
            },
            {
                "title": "Умовні конструкції: if, elif, else та відступи",
                "content": """Конструкція if / elif / else направляє потік виконання коду в одну з взаємовиключних гілок у залежності від істинності умови.

### Синтаксис та правило 4 пробілів
У Python блоки коду всередині умов виділяються строго за допомогою відступів:
- Рівно 4 пробіли на кожен рівень вкладеності.
- Табуляція категорично заборонена за стандартом PEP 8.
- Двокрапка (:) в кінці рядка умови сигналізує про початок вкладеного блоку коду.

### Як працює ланцюжок if / elif / else
1. Інтерпретатор перевіряє умову if. Якщо вона True, виконується її блок, а всі наступні elif та else пропускаються.
2. Якщо if хибний (False), інтерпретатор перевіряє по черзі блоки elif зверху вниз.
3. Якщо жодна з умов не виявилася істинною, виконується блок else.""",
                "code_example": """http_status_code = 404

if http_status_code == 200:
    response_type = "Успішний запит"
elif http_status_code == 400:
    response_type = "Помилка валідації запиту"
elif http_status_code == 404:
    response_type = "Ресурс не знайдено"
elif http_status_code >= 500:
    response_type = "Внутрішня помилка сервера"
else:
    response_type = "Невідомий код статусу"

print("Результат обробки:", response_type)""",
                "micro_task": {
                    "prompt": """В інтернет-магазині діє програма лояльності:
- Якщо сума замовлення order_sum від 1000 і більше — знижка discount складає 15.
- Якщо сума від 500 до 999 включно — знижка складає 10.
- Якщо сума менше 500 — знижка складає 0.

Дано суму поточного замовлення:
- order_sum = 750

Завдання:
1. За допомогою конструкції if / elif / else визначте та збережіть розмір знижки у змінну discount (число 0, 10 або 15).
2. Розрахуйте підсумкову суму final_price = order_sum - (order_sum * discount / 100).
3. Виведіть final_price у консоль.""",
                    "starter_code": """order_sum = 750

# 1. Визначте discount через if / elif / else
# 2. Розрахуйте final_price
# 3. Виведіть final_price
""",
                    "test_code": """assert 'discount' in locals(), "Створіть змінну discount"
assert discount == 10, f"Для суми 750 знижка має бути 10, отримано {discount}"
assert 'final_price' in locals(), "Створіть змінну final_price"
assert final_price == 675.0, f"Очікувалося final_price == 675.0, отримано {final_price}"
""",
                    "solution_code": """order_sum = 750

if order_sum >= 1000:
    discount = 15
elif order_sum >= 500:
    discount = 10
else:
    discount = 0

final_price = order_sum - (order_sum * discount / 100)
print(final_price)
""",
                    "solution_explanation": "Сума 750 потрапляє у гілку elif order_sum >= 500 (знижка 10%). Фінальна сума 750 - 75 = 675.0.",
                    "acceptance_criteria": [
                        "Створено discount == 10",
                        "Створено final_price == 675.0",
                        "Використано if / elif / else з 4 пробілами відступу",
                        "Виведено final_price у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть if order_sum >= 1000: discount = 15, elif order_sum >= 500: discount = 10, else: discount = 0."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nif order_sum >= 1000:\n    discount = 15\nelif order_sum >= 500:\n    discount = 10\nelse:\n    discount = 0\nfinal_price = order_sum - (order_sum * discount / 100)\nprint(final_price)"
                        }
                    ]
                }
            },
            {
                "title": "Концепція істинності (Truthiness) та різниця між == та is None",
                "content": """У Python будь-який об'єкт або значення можна використати в умові if. Python автоматично приводить значення до булевого типу (True або False).

### Значення, які оцінюються як Falsy (хибність)
- Число 0, 0.0
- Порожній рядок ""
- Спеціальний об'єкт відсутності значення None
- Порожні колекції: [] (список), {} (словник), set() (множина), () (кортеж)

Усі інші значення (непорожні рядки "hello", будь-які ненульові числа 1, -5 тощо) є Truthy (істина).

### Різниця між == та оператором ідентичності is
- Оператор == порівнює значення двох об'єктів (чи однаковий у них вміст).
- Оператор is перевіряє, чи вказують обидві змінні на один і той самий об'єкт у пам'яті комп'ютера.

Золоте правило бекенду: перевірка на None ЗАВЖДИ здійснюється через `is None` або `is not None`, а не через `== None`.""",
                "code_example": """# Ідіоматична перевірка на заповненість поля
user_bio = ""

if not user_bio:
    print("Користувач не заповнив інформацію про себе")

# Перевірка наявності опціонального значення з бази даних
cached_profile = None

if cached_profile is None:
    print("Кеш порожній, потрібно зробити запит до основної бази даних")""",
                "micro_task": {
                    "prompt": """Під час пошуку клієнта в кеші бекенд повертає об'єкт або None, якщо запис відсутній. Необхідно ідіоматично перевірити наявність результату за допомогою оператора is None.

Дано результат пошуку:
- search_result = None

Завдання:
1. За допомогою перевірки search_result is None визначте статус: якщо об'єкт відсутній (is None), створіть змінну status_text = 'NOT_FOUND', інакше status_text = 'FOUND'.
2. Виведіть status_text у консоль.""",
                    "starter_code": """search_result = None

# 1. Перевірте search_result через is None та створіть status_text
# 2. Виведіть status_text
""",
                    "test_code": """assert 'status_text' in locals(), "Створіть змінну status_text"
assert status_text == 'NOT_FOUND', f"Очікувалося status_text == 'NOT_FOUND', отримано '{status_text}'"
""",
                    "solution_code": """search_result = None

if search_result is None:
    status_text = "NOT_FOUND"
else:
    status_text = "FOUND"

print(status_text)
""",
                    "solution_explanation": "Оскільки search_result дорівнює None, спрацьовує гілка is None і присвоюється 'NOT_FOUND'.",
                    "acceptance_criteria": [
                        "Створено status_text == 'NOT_FOUND'",
                        "Використано оператор is None",
                        "Виведено status_text у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть if search_result is None: status_text = 'NOT_FOUND' else: status_text = 'FOUND'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nif search_result is None:\n    status_text = 'NOT_FOUND'\nelse:\n    status_text = 'FOUND'\nprint(status_text)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-4",
        "node_id": "python-core",
        "title": "Цикли в Python: ітерування, for, while та керування циклом",
        "outcome": "Опануєте автоматизацію повторюваних дій за допомогою циклу for та генератора чисел range(), цикл з умовою while, оператори переривання break та continue, індексацію в циклі через enumerate() та гілку else у циклах.",
        "sequence": 4,
        "steps": [
            {
                "title": "Цикл for та генератор діапазонів range()",
                "content": """Цикл for у Python використовується для послідовного перебору елементів будь-якої послідовності (рядка, списку, діапазону чисел).

### Функція range(start, stop, step)
Для повторення блоку коду задану кількість разів використовується вбудована функція range():
- range(stop) — генерує числа від 0 до stop - 1 (наприклад, range(3) дає 0, 1, 2).
- range(start, stop) — від start до stop - 1 (range(1, 5) дає 1, 2, 3, 4).
- range(start, stop, step) — з кроком step (range(0, 10, 2) дає 0, 2, 4, 6, 8).""",
                "code_example": """# Повторення дій задану кількість разів (наприклад, спроби підключення)
for attempt in range(1, 4):
    print(f"Спроба з'єднання #{attempt}")

# Підрахунок суми чисел від 1 до 5
total_sum = 0
for number in range(1, 6):
    total_sum += number

print("Сума чисел від 1 до 5:", total_sum)""",
                "micro_task": {
                    "prompt": """Для підготовки звіту системи білінгу необхідно підрахувати загальну кількість оброблених транзакцій за перші 10 годин роботи сервера (години від 1 до 10 включно).

Дано початковий стан лічильника:
- total_hours = 10
- transactions_sum = 0

Завдання:
1. За допомогою циклу for hour in range(1, total_hours + 1) додавайте номер поточної години hour до змінної transactions_sum на кожній ітерації (оператором +=).
2. Після завершення циклу виведіть transactions_sum у консоль.""",
                    "starter_code": """total_hours = 10
transactions_sum = 0

# 1. Цикл for hour in range(1, total_hours + 1):
# 2. Додавайте hour до transactions_sum
# 3. Виведіть transactions_sum
""",
                    "test_code": """assert 'transactions_sum' in locals(), "Створіть змінну transactions_sum"
assert transactions_sum == 55, f"Очікувалося transactions_sum == 55, отримано {transactions_sum}"
""",
                    "solution_code": """total_hours = 10
transactions_sum = 0

for hour in range(1, total_hours + 1):
    transactions_sum += hour

print(transactions_sum)
""",
                    "solution_explanation": "Сума чисел від 1 до 10 (1+2+3+4+5+6+7+8+9+10) дорівнює 55.",
                    "acceptance_criteria": [
                        "Створено цикл for з range(1, 11)",
                        "transactions_sum дорівнює 55",
                        "Виведено значення в консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть for hour in range(1, total_hours + 1): transactions_sum += hour."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nfor hour in range(1, total_hours + 1):\n    transactions_sum += hour\nprint(transactions_sum)"
                        }
                    ]
                }
            },
            {
                "title": "Цикл while та умови завершення",
                "content": """Цикл while виконує блок коду доти, доки задана логічна умова залишається істинною (True). Він використовується тоді, коли кількість ітерацій наперед невідома (наприклад, читання даних з сокету, очікування відповіді від стороннього API, зменшення балансу).

### Запобігання нескінченним циклам
Якщо умова циклу while ніколи не стане False, програма зависне у нескінченному циклі. Тому всередині тіла циклу обов'язково повинна змінюватися змінна, яка впливає на умову виходу.""",
                "code_example": """# Зниження заряду батареї IoT-датчика
battery_percent = 25

while battery_percent > 0:
    print(f"Датчик передає метрики. Заряд: {battery_percent}%")
    battery_percent -= 10

print("Датчик перейшов у режим сну.")""",
                "micro_task": {
                    "prompt": """Фоновий процес списує бонуси клієнта частинами по 100 балів за раз, доки поточний баланс бонусів залишається більшим або рівним 100. Необхідно порахувати кількість виконаних списань та залишок бонусів.

Дано вхідні параметри:
- Початковий баланс бонусів: bonus_points = 350
- Лічильник списань: operations_count = 0

Завдання:
1. За допомогою циклу while bonus_points >= 100: віднімайте 100 від bonus_points (оператором -=) та додавайте 1 до operations_count (оператором +=) на кожному кроці.
2. Після завершення циклу виведіть operations_count та bonus_points через print().""",
                    "starter_code": """bonus_points = 350
operations_count = 0

# 1. Цикл while bonus_points >= 100:
# 2. Віднімайте 100 від bonus_points та збільшуйте operations_count на 1
# 3. Виведіть operations_count та bonus_points
""",
                    "test_code": """assert 'operations_count' in locals(), "Створіть змінну operations_count"
assert operations_count == 3, f"Очікувалося 3 операції, отримано {operations_count}"
assert 'bonus_points' in locals(), "bonus_points має існувати"
assert bonus_points == 50, f"Очікувався залишок 50, отримано {bonus_points}"
""",
                    "solution_code": """bonus_points = 350
operations_count = 0

while bonus_points >= 100:
    bonus_points -= 100
    operations_count += 1

print(operations_count, bonus_points)
""",
                    "solution_explanation": "Цикл виконається 3 рази: 350 -> 250 -> 150 -> 50. operations_count = 3, залишок bonus_points = 50.",
                    "acceptance_criteria": [
                        "Створено цикл while з умовою bonus_points >= 100",
                        "operations_count дорівнює 3",
                        "bonus_points дорівнює 50",
                        "Виведено обидві змінні у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі циклу напишіть bonus_points -= 100 та operations_count += 1."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nwhile bonus_points >= 100:\n    bonus_points -= 100\n    operations_count += 1\nprint(operations_count, bonus_points)"
                        }
                    ]
                }
            },
            {
                "title": "Керування циклом: оператори break та continue",
                "content": """Іноді стандартного перебору недостатньо: потрібно перервати цикл достроково (наприклад, при знаходженні помилки) або пропустити поточну ітерацію (наприклад, некоректні дані).

### Оператор break
Оператор break миттєво зупиняє виконання циклу та передає керування наступній інструкції після циклу.

### Оператор continue
Оператор continue пропускає залишок тіла поточної ітерації та негайно переходить до наступного кроку циклу.""",
                "code_example": """# Пропуск від'ємних значень за допомогою continue
numbers = [10, -5, 20, -1, 30]
positive_sum = 0

for num in numbers:
    if num < 0:
        continue  # пропускаємо від'ємні
    positive_sum += num

print("Сума додатних чисел:", positive_sum)

# Дострокове переривання при знаходженні помилки через break
status_codes = [200, 200, 500, 200]
has_critical_error = False

for code in status_codes:
    if code >= 500:
        has_critical_error = True
        break  # далі перевіряти немає сенсу

print("Критична помилка знайдена:", has_critical_error)""",
                "micro_task": {
                    "prompt": """Сервер перевіряє потік сум транзакцій. Якщо сума транзакції перевищує ліміт підозрілості 1000, система має зафіксувати тривогу і миттєво перервати перевірку за допомогою break.

Дано параметри:
- Поріг перевірки: max_limit = 1000
- Список транзакцій: transactions = [150, 420, 1200, 300, 950]
- Прапорець виявлення: alert_triggered = False

Завдання:
1. За допомогою циклу for tx in transactions перевіряйте кожну суму.
2. Якщо tx > max_limit: встановіть alert_triggered = True та викличте break.
3. Після циклу виведіть alert_triggered у консоль.""",
                    "starter_code": """max_limit = 1000
transactions = [150, 420, 1200, 300, 950]
alert_triggered = False

# 1. Цикл for tx in transactions:
# 2. Якщо tx > max_limit, встановіть alert_triggered = True та break
# 3. Виведіть alert_triggered
""",
                    "test_code": """assert 'alert_triggered' in locals(), "Створіть alert_triggered"
assert alert_triggered is True, "alert_triggered має бути True"
""",
                    "solution_code": """max_limit = 1000
transactions = [150, 420, 1200, 300, 950]
alert_triggered = False

for tx in transactions:
    if tx > max_limit:
        alert_triggered = True
        break

print(alert_triggered)
""",
                    "solution_explanation": "Коли цикл доходить до транзакції 1200, умова tx > 1000 стає True, alert_triggered встановлюється в True і break зупиняє цикл.",
                    "acceptance_criteria": [
                        "Створено цикл for з перевіркою tx > max_limit",
                        "Викликано break при спрацюванні умови",
                        "alert_triggered дорівнює True",
                        "Виведено alert_triggered у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Усередині циклу напишіть if tx > max_limit: alert_triggered = True, потім break."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nfor tx in transactions:\n    if tx > max_limit:\n        alert_triggered = True\n        break\nprint(alert_triggered)"
                        }
                    ]
                }
            },
            {
                "title": "Індексація в циклі через enumerate() та блок else у циклах",
                "content": """Часто під час обходу колекції потрібно знати не лише сам елемент, але й його порядковий номер (індекс). Поширена помилка новачків — створювати ручний лічильник i += 1.

### Функція enumerate(iterable, start=0)
Ідіоматичний спосіб у Python — функція enumerate(), яка на кожному кроці повертає кортеж із двох значень: (індекс, елемент).

### Блок else у циклах for / while
У Python цикл може мати блок else. Він виконується лише тоді, коли цикл завершився природним шляхом (без виклику break). Якщо всередині циклу спрацював break, блок else ігнорується.""",
                "code_example": """servers = ["auth-srv", "billing-srv", "gateway-srv"]

# Вивід списку серверів з порядковими номерами, починаючи з 1
for index, server_name in enumerate(servers, start=1):
    print(f"Сервер #{index}: {server_name}")

# Пошук без виклику break (шаблон else в циклі)
target_port = 9000
ports = [8000, 8080, 8081]

for port in ports:
    if port == target_port:
        print("Порт знайдено!")
        break
else:
    print("Шуканий порт не знайдено у списку відкритих.")""",
                "micro_task": {
                    "prompt": """Під час аудиту черги запитів необхідно вивести всі завдання з їх порядковими номерами, починаючи з 1, за допомогою enumerate().

Дано список завдань черги:
- queue_tasks = ['clean_cache', 'send_digest', 'sync_db']

Завдання:
1. За допомогою циклу for idx, task_name in enumerate(queue_tasks, start=1) сформуйте на кожній ітерації рядок f'Завдання {idx}: {task_name}'.
2. Збережіть номер останнього обробленого завдання в змінну last_processed_index = idx.
3. Виведіть last_processed_index у консоль.""",
                    "starter_code": """queue_tasks = ["clean_cache", "send_digest", "sync_db"]

# 1. Цикл for idx, task_name in enumerate(queue_tasks, start=1):
# 2. Збережіть останній індекс у last_processed_index
# 3. Виведіть last_processed_index
""",
                    "test_code": """assert 'last_processed_index' in locals(), "Створіть last_processed_index"
assert last_processed_index == 3, f"Очікувався індекс 3, отримано {last_processed_index}"
""",
                    "solution_code": """queue_tasks = ["clean_cache", "send_digest", "sync_db"]

for idx, task_name in enumerate(queue_tasks, start=1):
    last_processed_index = idx

print(last_processed_index)
""",
                    "solution_explanation": "enumerate(..., start=1) перебирає елементи від 1 до 3. Останній індекс дорівнює 3.",
                    "acceptance_criteria": [
                        "Використано enumerate(queue_tasks, start=1)",
                        "Створено last_processed_index == 3",
                        "Виведено значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть for idx, task_name in enumerate(queue_tasks, start=1): last_processed_index = idx."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nfor idx, task_name in enumerate(queue_tasks, start=1):\n    last_processed_index = idx\nprint(last_processed_index)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-5",
        "node_id": "python-core",
        "title": "Списки (list): динамічні масиви та трансформація даних",
        "outcome": "Опануєте роботу з динамічними списками, мутабельність, додавання та видалення елементів (.append, .extend, .pop, .remove), сортування та вбудовані агрегатні функції (min, max, sum) та спискові включення (List Comprehensions).",
        "sequence": 5,
        "steps": [
            {
                "title": "Створення списків, індексація та мутабельність",
                "content": """Список (list) у Python — це впорядкована колекція елементів, яка підтримує зміну свого вмісту (мутабельність). Списки можуть містити дані будь-яких типів і динамічно збільшувати чи зменшувати свій розмір.

### Оголошення списків
Списки оголошуються у квадратних дужках [], а елементи перераховуються через кому.

### Мутабельність
На відміну від рядків, окремий елемент списку можна змінити за його індексом: `numbers[0] = 99`.""",
                "code_example": """# Створення списку портів
open_ports = [80, 443, 8080]
print("Початкові порти:", open_ports)

# Зміна елемента за індексом
open_ports[2] = 8443
print("Оновлені порти:", open_ports)

# Довжина списку
print("Кількість відкритих портів:", len(open_ports))""",
                "micro_task": {
                    "prompt": """Сервер зберігає список активних кодів відповідей для діагностики. Необхідно оновити останній код у списку за його індексом та зберегти копію першого елемента.

Дано початковий список статусів:
- status_codes = [200, 201, 204, 500]

Завдання:
1. Збережіть значення першого елемента списку (індекс [0]) у змінну first_status.
2. Змініть значення останнього елемента списку (індекс [-1]) на 200 (успішне повторення).
3. Виведіть first_status та оновлений список status_codes у консоль.""",
                    "starter_code": """status_codes = [200, 201, 204, 500]

# 1. Збережіть перший елемент у first_status
# 2. Змініть останній елемент на 200
# 3. Виведіть first_status та status_codes
""",
                    "test_code": """assert 'first_status' in locals(), "Створіть first_status"
assert first_status == 200, "first_status має бути 200"
assert status_codes[-1] == 200, "Останній елемент status_codes має дорівнювати 200"
""",
                    "solution_code": """status_codes = [200, 201, 204, 500]

first_status = status_codes[0]
status_codes[-1] = 200
print(first_status, status_codes)
""",
                    "solution_explanation": "Зберігаємо перший елемент через [0], а останній оновлюємо за індексом [-1] завдяки мутабельності списку.",
                    "acceptance_criteria": [
                        "Створено first_status == 200",
                        "status_codes[-1] змінено на 200",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть first_status = status_codes[0], потім status_codes[-1] = 200."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nfirst_status = status_codes[0]\nstatus_codes[-1] = 200\nprint(first_status, status_codes)"
                        }
                    ]
                }
            },
            {
                "title": "Методи модифікації списків: append, extend, pop, remove",
                "content": """Списки мають багатий набір вбудованих методів для керування елементами:

### Додавання елементів
- .append(item) — додає один елемент у самий кінець списку.
- .extend(iterable) — додає всі елементи з іншої колекції в кінець поточного списку.
- .insert(index, item) — вставляє елемент на вказану позицію.

### Видалення елементів
- .pop(index=-1) — видаляє елемент за вказаним індексом (за замовчуванням останній) і повертає його значення.
- .remove(value) — знаходить і видаляє перше входження значення value зі списку.""",
                "code_example": """# Управління чергою завдань
queue = ["job_1", "job_2"]

# Додавання нового завдання в кінець черги
queue.append("job_3")
print("Після append:", queue)

# Вилучення завдання з черги для обробки
current_job = queue.pop(0)
print("Обробляється завдання:", current_job)
print("Залишок у черзі:", queue)""",
                "micro_task": {
                    "prompt": """Бекенд обробляє чергу користувацьких повідомлень. Необхідно додати нове термінове повідомлення в кінець списку, а перше повідомлення вилучити для відправки за допомогою .pop(0).

Дано початкову чергу повідомлень:
- messages_queue = ['email_welcome', 'sms_code', 'push_alert']

Завдання:
1. За допомогою методу .append() додайте повідомлення 'security_warning' у кінець списку messages_queue.
2. За допомогою методу .pop(0) вилучіть перше повідомлення зі списку та збережіть його у змінну processed_message.
3. Виведіть processed_message та залишок messages_queue у консоль.""",
                    "starter_code": """messages_queue = ["email_welcome", "sms_code", "push_alert"]

# 1. Додайте 'security_warning' через .append()
# 2. Вилучіть перший елемент через .pop(0) у processed_message
# 3. Виведіть processed_message та messages_queue
""",
                    "test_code": """assert 'processed_message' in locals(), "Створіть processed_message"
assert processed_message == 'email_welcome', f"Очікувалося 'email_welcome', отримано '{processed_message}'"
assert messages_queue == ['sms_code', 'push_alert', 'security_warning']
""",
                    "solution_code": """messages_queue = ["email_welcome", "sms_code", "push_alert"]

messages_queue.append("security_warning")
processed_message = messages_queue.pop(0)
print(processed_message, messages_queue)
""",
                    "solution_explanation": ".append додає новий елемент у кінець, а .pop(0) забирає перший елемент зі списку.",
                    "acceptance_criteria": [
                        "Викликано .append('security_warning')",
                        "Створено processed_message == 'email_welcome'",
                        "У messages_queue залишилися ['sms_code', 'push_alert', 'security_warning']"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Викличте messages_queue.append('security_warning'), потім processed_message = messages_queue.pop(0)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nmessages_queue.append('security_warning')\nprocessed_message = messages_queue.pop(0)\nprint(processed_message, messages_queue)"
                        }
                    ]
                }
            },
            {
                "title": "Агрегатні операції: min, max, sum та сортування",
                "content": """Для аналізу числових списків у бекенді (розрахунок метрик замовлень, цін, затримок) Python надає зручні вбудовані функції:
- sum(list) — обчислює суму всіх елементів.
- min(list) — знаходить мінімальний елемент.
- max(list) — знаходить максимальний елемент.

### Сортування списків: sorted() проти .sort()
- sorted(list) — повертає НОВИЙ відсортований список, не змінюючи оригінал.
- list.sort() — сортує список на місці (in-place) та повертає None.""",
                "code_example": """latencies_ms = [120, 45, 310, 85, 60]

print("Мінімальна затримка:", min(latencies_ms))
print("Максимальна затримка:", max(latencies_ms))
print("Середня затримка:", sum(latencies_ms) / len(latencies_ms))

# Сортування за зростанням
sorted_latencies = sorted(latencies_ms)
print("Відсортовані затримки:", sorted_latencies)""",
                "micro_task": {
                    "prompt": """Сервер метрик зібрав дані про затримки запитів до бази даних у мілісекундах. Необхідно знайти мінімальну затримку, максимальну затримку та середнє арифметичне значення.

Дано список вимірів:
- ping_times = [15, 8, 42, 19, 26]

Завдання:
1. За допомогою min() збережіть найменше значення у змінну min_ping.
2. За допомогою max() збережіть найбільше значення у змінну max_ping.
3. Розрахуйте середнє значення average_ping = sum(ping_times) / len(ping_times).
4. Виведіть min_ping, max_ping та average_ping у консоль.""",
                    "starter_code": """ping_times = [15, 8, 42, 19, 26]

# 1. Збережіть мінімум у min_ping
# 2. Збережіть максимум у max_ping
# 3. Обчисліть середнє у average_ping
# 4. Виведіть результати
""",
                    "test_code": """assert 'min_ping' in locals(), "Створіть min_ping"
assert min_ping == 8, f"Очікувалося 8, отримано {min_ping}"
assert 'max_ping' in locals(), "Створіть max_ping"
assert max_ping == 42, f"Очікувалося 42, отримано {max_ping}"
assert 'average_ping' in locals(), "Створіть average_ping"
assert average_ping == 22.0, f"Очікувалося 22.0, отримано {average_ping}"
""",
                    "solution_code": """ping_times = [15, 8, 42, 19, 26]

min_ping = min(ping_times)
max_ping = max(ping_times)
average_ping = sum(ping_times) / len(ping_times)
print(min_ping, max_ping, average_ping)
""",
                    "solution_explanation": "min_ping = 8, max_ping = 42, sum = 110, average = 110 / 5 = 22.0.",
                    "acceptance_criteria": [
                        "Створено min_ping == 8",
                        "Створено max_ping == 42",
                        "Створено average_ping == 22.0",
                        "Виведено результати у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте min(ping_times), max(ping_times) та sum(ping_times) / len(ping_times)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nmin_ping = min(ping_times)\nmax_ping = max(ping_times)\naverage_ping = sum(ping_times) / len(ping_times)\nprint(min_ping, max_ping, average_ping)"
                        }
                    ]
                }
            },
            {
                "title": "Спискові включення (List Comprehensions)",
                "content": """List Comprehension — це візитна картка та ідіоматичний спосіб створення нового списку на основі існуючої колекції в один зрозумілий рядок.

### Синтаксис
`[вираз for елемент in колекція if умова]`
- Виконує трансформацію (мапінг) кожного елемента.
- Опціональна частина `if умова` фільтрує лише потрібні елементи.
- Працює швидше за звичайний цикл з append і робить код значно компактнішим.""",
                "code_example": """prices = [100, 250, 400, 50, 800]

# Фільтрація: лише дорогі товари (ціна > 200)
expensive_prices = [p for p in prices if p > 200]
print("Дорогі товари:", expensive_prices)

# Трансформація: переведення цін у центи (множення на 100)
prices_in_cents = [p * 100 for p in prices]
print("Ціни в центах:", prices_in_cents)""",
                "micro_task": {
                    "prompt": """Каталог містить ціни товарів. Необхідно відфільтрувати список, залишивши лише товари, ціна яких більша за 100, та одночасно застосувати до них фіксовану знижку 20 гривень за допомогою одного List Comprehension.

Дано початковий список цін:
- raw_prices = [50, 120, 80, 250, 300, 95]

Завдання:
1. За допомогою List Comprehension створіть список discounted_prices за формулою: p - 20 для кожного p з raw_prices, якщо p > 100.
2. Виведіть discounted_prices у консоль.""",
                    "starter_code": """raw_prices = [50, 120, 80, 250, 300, 95]

# 1. Створіть discounted_prices через [p - 20 for p in raw_prices if p > 100]
# 2. Виведіть discounted_prices
""",
                    "test_code": """assert 'discounted_prices' in locals(), "Створіть discounted_prices"
assert discounted_prices == [100, 230, 280], f"Очікувалося [100, 230, 280], отримано {discounted_prices}"
""",
                    "solution_code": """raw_prices = [50, 120, 80, 250, 300, 95]

discounted_prices = [p - 20 for p in raw_prices if p > 100]
print(discounted_prices)
""",
                    "solution_explanation": "Лише 120, 250 та 300 більші за 100. Віднімаючи 20, отримуємо [100, 230, 280].",
                    "acceptance_criteria": [
                        "Створено discounted_prices == [100, 230, 280]",
                        "Використано List Comprehension з умовою if",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть discounted_prices = [p - 20 for p in raw_prices if p > 100]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndiscounted_prices = [p - 20 for p in raw_prices if p > 100]\nprint(discounted_prices)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-6",
        "node_id": "python-core",
        "title": "Кортежі (tuple): незмінні послідовності та розпакування",
        "outcome": "Опануєте роботу з незмінними колекціями tuple, зрозумієте їх переваги для безпеки даних і оптимізації пам'яті в бекенді, техніку розпакування (tuple unpacking) та збирання залишку за допомогою зірочки (*rest).",
        "sequence": 6,
        "steps": [
            {
                "title": "Концепція незмінності кортежів та чому вони потрібні в бекенді",
                "content": """Кортеж (tuple) — це незмінна (immutable) послідовність елементів. Синтаксично кортежі позначаються круглими дужками (), а елементи перераховуються через кому.

### Навіщо кортежі в бекенді
1. Захист від випадкових змін: кортежі ідеально підходять для констант конфігурації, гео-координат, пар ключ-значення, де випадкова зміна елемента може зламати систему.
2. Економія пам'яті та швидкість: кортежі займають менше оперативної пам'яті і створюються швидше, ніж списки.
3. Ключі словників: оскільки кортежі незмінні, їх можна використовувати як ключі у словниках та зберігати у множинах (на відміну від списків).""",
                "code_example": """# Географічні координати серверного датацентру (lat, lon)
datacenter_location = (50.4501, 30.5234)
print("Координати:", datacenter_location)
print("Широта:", datacenter_location[0])

# Спроба змінити значення викличе помилку TypeError:
# datacenter_location[0] = 51.0 -> TypeError: 'tuple' object does not support item assignment""",
                "micro_task": {
                    "prompt": """Конфігурація мікросервісу зберігає фіксовані параметри підключення у вигляді кортежу, щоб гарантувати їх незмінність під час роботи програми.

Дано кортеж конфігурації:
- server_config = ('127.0.0.1', 8080, 'production')

Завдання:
1. За допомогою індексу [0] витягніть IP-адресу та збережіть у змінну host_ip.
2. За допомогою індексу [1] витягніть номер порту та збережіть у змінну port_num.
3. За допомогою індексу [2] витягніть назву середовища та збережіть у змінну env_name.
4. Виведіть host_ip, port_num та env_name через кому в print().""",
                    "starter_code": """server_config = ("127.0.0.1", 8080, "production")

# 1. Збережіть перший елемент у host_ip
# 2. Збережіть другий елемент у port_num
# 3. Збережіть третій елемент у env_name
# 4. Виведіть host_ip, port_num, env_name
""",
                    "test_code": """assert 'host_ip' in locals(), "Створіть host_ip"
assert host_ip == '127.0.0.1', "host_ip має бути '127.0.0.1'"
assert 'port_num' in locals(), "Створіть port_num"
assert port_num == 8080, "port_num має бути 8080"
assert 'env_name' in locals(), "Створіть env_name"
assert env_name == 'production', "env_name має бути 'production'"
""",
                    "solution_code": """server_config = ("127.0.0.1", 8080, "production")

host_ip = server_config[0]
port_num = server_config[1]
env_name = server_config[2]
print(host_ip, port_num, env_name)
""",
                    "solution_explanation": "Кортеж підтримує стандартну індексацію від [0] до [2] без можливості перезапису окремих елементів.",
                    "acceptance_criteria": [
                        "Створено host_ip == '127.0.0.1'",
                        "Створено port_num == 8080",
                        "Створено env_name == 'production'",
                        "Виведено всі три змінні у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть host_ip = server_config[0], port_num = server_config[1], env_name = server_config[2]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nhost_ip = server_config[0]\nport_num = server_config[1]\nenv_name = server_config[2]\nprint(host_ip, port_num, env_name)"
                        }
                    ]
                }
            },
            {
                "title": "Розпакування кортежів (Tuple Unpacking) та оператор *rest",
                "content": """Розпакування (unpacking) дозволяє одним коротким рядком розкласти всі елементи кортежу по окремих змінних.

### Базове розпакування
Кількість змінних зліва має точно відповідати кількості елементів у кортежі:
`lat, lon = (50.45, 30.52)`

### Розпакування із залишком за допомогою зірочки (*rest)
Якщо довжина кортежу невідома або потрібні лише перші чи останні елементи, символ зірочки (*) збирає залишок елементів у список:
`first, *others = (1, 2, 3, 4, 5)`""",
                "code_example": """# Базове розпакування запису з бази даних
record = (101, "admin@site.com", True)
user_id, email, is_active = record

print(f"Користувач #{user_id}, пошта: {email}, активний: {is_active}")

# Розпакування залишку за допомогою *
http_entry = (200, "OK", "0.045s", "127.0.0.1", "Mozilla")
status_code, status_msg, *debug_info = http_entry

print("Статус:", status_code, status_msg)
print("Додаткова діагностика:", debug_info)""",
                "micro_task": {
                    "prompt": """Функція читання рядка з бази даних повернула кортеж із 4 полів користувача: ID, логін, країна та тарифний план. Необхідно розпакувати кортеж в окремі змінні за один рядок.

Дано кортеж рядка бази даних:
- user_row = (402, 'alex_dev', 'UA', 'premium')

Завдання:
1. За допомогою техніки розпакування кортежу user_row присвойте значення чотирьом змінним одночасно: uid, username, country, plan.
2. Виведіть uid, username та plan через кому в print().""",
                    "starter_code": """user_row = (402, "alex_dev", "UA", "premium")

# 1. Розпакуйте user_row у змінні uid, username, country, plan
# 2. Виведіть uid, username, plan
""",
                    "test_code": """assert 'uid' in locals(), "Створіть uid"
assert uid == 402, "uid має бути 402"
assert 'username' in locals(), "Створіть username"
assert username == 'alex_dev', "username має бути 'alex_dev'"
assert 'country' in locals(), "Створіть country"
assert country == 'UA', "country має бути 'UA'"
assert 'plan' in locals(), "Створіть plan"
assert plan == 'premium', "plan має бути 'premium'"
""",
                    "solution_code": """user_row = (402, "alex_dev", "UA", "premium")

uid, username, country, plan = user_row
print(uid, username, plan)
""",
                    "solution_explanation": "Розпакування присвоює елементи кортежу послідовно чотирьом змінним зліва від знака =.",
                    "acceptance_criteria": [
                        "Розпаковано user_row у uid, username, country, plan",
                        "uid == 402, username == 'alex_dev', plan == 'premium'",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть uid, username, country, plan = user_row, потім print(uid, username, plan)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nuid, username, country, plan = user_row\nprint(uid, username, plan)"
                        }
                    ]
                }
            },
            {
                "title": "Зрізи кортежів та збереження даних без можливості мутації",
                "content": """Як і рядки та списки, кортежі підтримують операції зрізів `[start:stop:step]`. Зріз кортежу завжди повертає новий кортеж.

### Перетворення між списком і кортежем
- tuple(my_list) — перетворює список на незмінний кортеж (запечатування даних перед передачею в інші модулі).
- list(my_tuple) — перетворює кортеж на змінюваний список для модифікації.""",
                "code_example": """# Зрізи кортежів
versions = ("v1.0", "v1.1", "v2.0", "v2.1", "v3.0")

# Отримання останніх двох версій
latest_two = versions[-2:]
print("Останні версії:", latest_two)

# Безпечне створення списку для модифікації
mutable_versions = list(versions)
mutable_versions.append("v3.1")
final_versions = tuple(mutable_versions)
print("Фінальний кортеж версій:", final_versions)""",
                "micro_task": {
                    "prompt": """Бекенд отримав список дозволених HTTP-методів від клієнта. Щоб уникнути випадкової зміни конфігурації в багатопотоковому середовищі, список необхідно запечатати у незмінний кортеж.

Дано вхідний список методів:
- raw_methods = ['GET', 'POST', 'PUT', 'DELETE']

Завдання:
1. Перетворіть raw_methods на незмінний кортеж за допомогою функції tuple() та збережіть у змінну locked_methods.
2. За допомогою зрізу locked_methods[:2] витягніть перші два методи ('GET', 'POST') та збережіть у змінну read_write_methods.
3. Виведіть locked_methods та read_write_methods у консоль.""",
                    "starter_code": """raw_methods = ["GET", "POST", "PUT", "DELETE"]

# 1. Створіть locked_methods як tuple(raw_methods)
# 2. Витягніть перші 2 методи у read_write_methods
# 3. Виведіть обидва кортежі
""",
                    "test_code": """assert 'locked_methods' in locals(), "Створіть locked_methods"
assert isinstance(locked_methods, tuple), "locked_methods має бути tuple"
assert locked_methods == ('GET', 'POST', 'PUT', 'DELETE')
assert 'read_write_methods' in locals(), "Створіть read_write_methods"
assert read_write_methods == ('GET', 'POST')
""",
                    "solution_code": """raw_methods = ["GET", "POST", "PUT", "DELETE"]

locked_methods = tuple(raw_methods)
read_write_methods = locked_methods[:2]
print(locked_methods, read_write_methods)
""",
                    "solution_explanation": "tuple() перетворює список на незмінний кортеж, а зріз [:2] повертає новий кортеж із першими двома методами.",
                    "acceptance_criteria": [
                        "Створено locked_methods як tuple",
                        "Створено read_write_methods == ('GET', 'POST')",
                        "Виведено значення в консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть locked_methods = tuple(raw_methods), потім read_write_methods = locked_methods[:2]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nlocked_methods = tuple(raw_methods)\nread_write_methods = locked_methods[:2]\nprint(locked_methods, read_write_methods)"
                        }
                    ]
                }
            }
        ]
    }
]
