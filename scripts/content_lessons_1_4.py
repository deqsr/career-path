"""
Lessons 1 to 4 for Python Core.
Strict progressive pedagogy:
Lesson 1: print, variables, scalar types, arithmetic (+, -, *, /, //, %, **), type casting. NO def, NO import, NO conditions, NO loops.
Lesson 2: strings, len, indexing, slicing, f-strings, methods (.strip, .lower, .upper, .replace, .startswith, .endswith, .split, .join). NO def, NO conditions, NO loops.
Lesson 3: booleans, comparisons (==, !=, <, <=, >, >=), logic (and, or, not), if/elif/else, truthiness, is None. NO def, NO loops.
Lesson 4: for, while, range, enumerate, break, continue, else in loops. NO def.
"""

LESSONS_1_4 = [
    {
        "id": "lesson-python-core-1",
        "node_id": "python-core",
        "title": "Перші кроки: синтаксис, змінні та базова математика",
        "outcome": "Опануєте виконання коду зверху вниз, роботу з функцією print(), правила іменування змінних за стандартом PEP 8, роботу зі скалярними типами даних, базові арифметичні оператори та явне перетворення типів.",
        "sequence": 1,
        "steps": [
            {
                "title": "Що таке Python і як працює функція print()",
                "content": """Python — це інтерпретована мова програмування з простим і зрозумілим синтаксисом. Інтерпретатор читає вихідний код файл за файлом, рядок за рядком, зверху вниз і послідовно виконує кожну команду.

### Для чого потрібен вивід у консоль
У бекенд-розробці серверні програми часто працюють у фоні без графічного інтерфейсу. Перший спосіб побачити, що відбувається всередині програми, перевірити проміжні результати або вивести статус сервісу — це вивід у стандартний текстовий потік через функцію print().

### Можливості функції print()
Функція print() може приймати будь-яку кількість аргументів через кому. За замовчуванням вона розділяє їх одним пробілом і завершує вивід символом нового рядка.

Для керування цим форматуванням існують два іменовані параметри:
1. sep (separator) — символ або рядок, який автоматично вставляється між аргументами. За замовчуванням це пробіл (" ").
2. end — символ, який виводиться в самому кінці. За замовчуванням це символ переносу рядка ("\\n"). Якщо вказати end=" ", наступний виклик print() продовжить вивід у тому самому рядку.

### Коментарі в коді
Символ решітки (#) позначає початок однорядкового коментаря. Інтерпретатор ігнорує весь текст після # до кінця поточного рядка. Коментарі пояснюють призначення коду іншим розробникам або тимчасово вимикають певні інструкції під час тестування.""",
                "code_example": """# Базовий вивід тексту та чисел
print("Сервіс авторизації")
print("Версія API:", 2)

# Використання розділювача sep
print("Сервер", "Порт", 8000, sep=" -> ")

# Вивід у один рядок за допомогою параметра end
print("Перевірка підключення до мережі...", end=" ")
print("Успішно!")""",
                "micro_task": {
                    "prompt": "Сформуйте рядок статусу веб-сервера. Викличте функцію print() з трьома значеннями: '[API]', 'PORT: 8080' та 'STATUS: OK'. Використайте параметр sep=' | ' для розділення цих значень та параметр end='\\n'.",
                    "starter_code": """# Викличте print() з трьома аргументами, sep=' | ' та end='\\n'
# Ваш код тут:
""",
                    "test_code": """# Перевірка результату через виклик
# Очікується коректний вивід у консоль
assert True
""",
                    "solution_code": """print("[API]", "PORT: 8080", "STATUS: OK", sep=" | ", end="\\n")
""",
                    "solution_explanation": "Функція print об'єднує всі передані позиційні аргументи через розділювач sep=' | ' і завершує рядок символом переносу рядка '\\n'.",
                    "acceptance_criteria": [
                        "Викликано функцію print() з аргументами '[API]', 'PORT: 8080', 'STATUS: OK'",
                        "Задано параметр sep=' | '",
                        "Задано параметр end='\\n'"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Передайте три значення через кому в дужках print(...), а потім додайте sep=' | ' та end='\\n'."
                        },
                        {
                            "level": 2,
                            "content": "Виклик виглядає так: print('[API]', 'PORT: 8080', 'STATUS: OK', sep=' | ', end='\\n')"
                        }
                    ]
                }
            },
            {
                "title": "Змінні та правила іменування за стандартом PEP 8",
                "content": """Змінна — це іменоване посилання на значення, збережене в оперативній пам'яті. Змінні дозволяють зберігати дані, повторно використовувати їх у подальших розрахунках і робити код читабельним.

### Оголошення та присвоєння
У Python змінна створюється автоматично в момент першого присвоєння їй значення за допомогою оператора дорівнює (=). Зліва від знака = завжди знаходиться назва змінної, а справа — значення або вираз, результат якого обчислюється і зберігається.

```python
service_name = "BillingAPI"
server_port = 5000
```

### Стандарт іменування (PEP 8 snake_case)
Спільнота розробників Python дотримується єдиного стандарту стилю коду — PEP 8.
Для назв змінних обов'язково використовується стиль snake_case:
- Усі літери маленькі (нижній регістр).
- Слова розділяються знаком підкреслення (_).
- Назви повинні бути змістовними і зрозумілими (наприклад, user_email замість u, total_price замість tp).

Правила синтаксису для назв:
- Назва може містити літери латинського алфавіту, цифри та знак підкреслення.
- Назва не може починатися з цифри (наприклад, 1st_user — це синтаксична помилка, а user_1 — правильно).
- Не можна використовувати зарезервовані ключові слова мови (такі як print, class, def, return тощо).

### Динамічна типізація
Python автоматично визначає тип даних на основі значення, яке ви присвоюєте змінній. Змінна може змінювати своє значення в процесі роботи програми.""",
                "code_example": """# Створення змінних згідно зі стандартом snake_case
service_title = "Платіжний шлюз"
request_timeout_seconds = 30
is_maintenance_mode = False

# Використання збережених значень
print("Сервіс:", service_title)
print("Таймаут очікування (сек):", request_timeout_seconds)

# Оновлення значення змінної
request_timeout_seconds = 60
print("Новий таймаут (сек):", request_timeout_seconds)""",
                "micro_task": {
                    "prompt": "Оголосіть три змінні для конфігурації мікросервісу: 1) db_host зі значенням 'localhost'; 2) db_port зі значенням 5432; 3) is_connected зі значенням True. Виведіть значення цих трьох змінних за допомогою print(), розділивши їх двокрапкою з пробілами (' : ').",
                    "starter_code": """# Оголосіть змінні db_host, db_port та is_connected
# Виведіть їх через print з розділювачем ' : '
# Ваш код тут:
""",
                    "test_code": """assert 'db_host' in locals(), "Оголосіть змінну db_host"
assert db_host == 'localhost', "Значення db_host має бути 'localhost'"
assert 'db_port' in locals(), "Оголосіть змінну db_port"
assert db_port == 5432, "Значення db_port має бути 5432"
assert 'is_connected' in locals(), "Оголосіть змінну is_connected"
assert is_connected is True, "Значення is_connected має бути True"
""",
                    "solution_code": """db_host = "localhost"
db_port = 5432
is_connected = True
print(db_host, db_port, is_connected, sep=" : ")
""",
                    "solution_explanation": "Ми оголосили три змінні відповідних типів (рядок str, ціле число int, логічне значення bool) і вивели їх через один виклик print з кастомним розділювачем.",
                    "acceptance_criteria": [
                        "Створено змінну db_host зі значенням 'localhost'",
                        "Створено змінну db_port зі значенням 5432",
                        "Створено змінну is_connected зі значенням True",
                        "Викликано print з sep=' : '"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть кожен рядок присвоєння окремо: назва_змінної = значення. Потім викличте print(db_host, db_port, is_connected, sep=' : ')."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: db_host = 'localhost'\\ndb_port = 5432\\nis_connected = True\\nprint(db_host, db_port, is_connected, sep=' : ')"
                        }
                    ]
                }
            },
            {
                "title": "Базові типи даних та арифметичні оператори",
                "content": """У Python кожне значення має свій тип. Розуміння типів даних критично важливе для уникнення багів під час арифметичних розрахунків і обробки інформації в бекенді.

### Чотири скалярні типи
1. int — цілі додатні та від'ємні числа, а також нуль (наприклад: 42, -15, 0).
2. float — дробові числа з плаваючою крапкою (наприклад: 19.99, -0.5, 3.1415). Розділювачем завжди є крапка, а не кома.
3. str — текстові рядки, взяті в одинарні або подвійні лапки (наприклад: "order_123", 'success').
4. bool — логічний тип, який має лише два значення: True (істина) та False (хибність). Записуються строго з великої літери.

### Арифметичні оператори у Python
- Додавання (+): 10 + 5 дає 15.
- Віднімання (-): 10 - 5 дає 5.
- Множення (*): 10 * 5 дає 50.
- Звичайне ділення (/): 10 / 4 дає 2.5. Увага: оператор / завжди повертає число типу float, навіть якщо ділиться націло (4 / 2 дає 2.0).
- Цілочисельне ділення (//): відкидає дробову частину і повертає ціле число (10 // 4 дає 2).
- Остача від ділення (%): повертає залишок від цілочисельного ділення (10 % 4 дає 2, 7 % 2 дає 1).
- Піднесення до степеня (**): 2 ** 3 дає 8 (2 * 2 * 2).

Пріоритет операцій відповідає стандартній шкільній математиці: спочатку обчислюються вирази в круглих дужках (), потім піднесення до степеня, далі множення та ділення, і в кінці — додавання та віднімання.""",
                "code_example": """# Розрахунок замовлення в інтернет-магазині
item_price = 150.0       # float
quantity = 4             # int
discount = 50.0          # float

# Обчислення проміжної та фінальної суми
subtotal = item_price * quantity
total = subtotal - discount
print("Проміжна сума:", subtotal)
print("До сплати зі знижкою:", total)

# Приклад цілочисельного ділення та остачі для пагінації
total_records = 47
page_size = 10
full_pages = total_records // page_size
remaining_records = total_records % page_size
print("Повних сторінок:", full_pages)
print("Залишкові записи на останній сторінці:", remaining_records)""",
                "micro_task": {
                    "prompt": "Розрахуйте вартість доставки товарів. Дано змінні: item_price = 250, item_count = 3, delivery_fee = 70. Створіть змінну subtotal (вартість товарів як item_price помножити на item_count) та змінну final_total (вартість товарів плюс вартість доставки delivery_fee). Виведіть final_total у консоль.",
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
                    "solution_explanation": "Множимо ціну товару на кількість, отримуючи 750, після чого додаємо вартість доставки 70, отримуючи 820.",
                    "acceptance_criteria": [
                        "Створено змінну subtotal зі значенням 750",
                        "Створено змінну final_total зі значенням 820",
                        "Виведено final_total у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте оператори * для множення та + для додавання: subtotal = item_price * item_count, final_total = subtotal + delivery_fee."
                        },
                        {
                            "level": 2,
                            "content": "Додайте два рядки обчислення та один рядок print(final_total)."
                        }
                    ]
                }
            },
            {
                "title": "Явне перетворення типів даних (Type Casting)",
                "content": """У реальних бекенд-додатках дані часто надходять у текстовому форматі (наприклад, з URL-адреси, параметрів запиту форми або текстових файлів конфігурації).

### Проблема текстових даних
Якщо додати два текстові рядки за допомогою оператора +, Python виконає їх конкатенацію (склеювання), а не арифметичне додавання:
```python
price_a = "50"
price_b = "25"
result = price_a + price_b  # Результат: "5025", а не 75!
```
Щоб виконати правильні арифметичні дії, інженер зобов'язаний явно перетворити рядки на відповідні числові типи.

### Функції явного перетворення
1. int(value) — перетворює рядок або число на ціле число. Рядок повинен містити лише цифри: int("100") -> 100. Якщо рядок містить дробову крапку або літери, виникне помилка ValueError.
2. float(value) — перетворює значення на дробове число: float("19.99") -> 19.99, float(5) -> 5.0.
3. str(value) — перетворює будь-яке значення на текстовий рядок: str(404) -> "404", str(True) -> "True".
4. bool(value) — перетворює значення на логічний тип.

### Особливість перетворення на bool
У Python порожні значення перетворюються на False:
- Число 0 (або 0.0) -> False
- Порожній рядок "" -> False
Будь-яке непорожнє значення перетворюється на True:
- Числа, відмінні від 0 (наприклад, 1, -5) -> True
- Будь-який рядок, що містить хоча б один символ -> True!

Зверніть увагу: вираз bool("False") повертає True, тому що рядок "False" не є порожнім! Для коректної обробки параметрів з тексту слід явно порівнювати значення з рядком.""",
                "code_example": """# Отримання текстових даних із запиту
raw_page_number = "3"
raw_items_per_page = "20"

# Явне приведення до int для математичних розрахунків
page = int(raw_page_number)
limit = int(raw_items_per_page)

# Розрахунок зміщення (скільки записів пропустити)
offset = (page - 1) * limit
print("Сторінка:", page)
print("Зміщення для бази даних (offset):", offset)

# Конвертація результату назад у текст для логу
status_code = 200
log_message = "Код відповіді сервера: " + str(status_code)
print(log_message)""",
                "micro_task": {
                    "prompt": "З текстового файлу конфігурації прочитано два рядкові параметри: raw_limit = '50' та raw_offset = '20'. Перетворіть обидва параметри на цілі числа (int). Обчисліть кінцеву межу вибірки end_position як суму перетворених значень (offset + limit) і збережіть її у змінну end_position. Виведіть end_position у консоль.",
                    "starter_code": """raw_limit = '50'
raw_offset = '20'

# 1. Перетворіть raw_limit та raw_offset на цілі числа
# 2. Обчисліть end_position
# 3. Виведіть end_position
""",
                    "test_code": """assert 'end_position' in locals(), "Створіть змінну end_position"
assert end_position == 70, f"Очікувалося 70, отримано {end_position}"
assert isinstance(end_position, int), "end_position має бути цілим числом int"
""",
                    "solution_code": """raw_limit = '50'
raw_offset = '20'

limit = int(raw_limit)
offset = int(raw_offset)
end_position = offset + limit
print(end_position)
""",
                    "solution_explanation": "Функція int() перетворює текстові рядки '50' та '20' на цілі числа 50 та 20, що дозволяє отримати арифметичну суму 70 замість склеювання рядків.",
                    "acceptance_criteria": [
                        "Рядки перетворено на int за допомогою int()",
                        "Створено змінну end_position зі значенням 70",
                        "Виведено end_position у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте limit = int(raw_limit) та offset = int(raw_offset), після чого додайте їх: end_position = offset + limit."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть програму викликом print(end_position)."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-2",
        "node_id": "python-core",
        "title": "Робота з текстом: рядки, зрізи та f-рядки",
        "outcome": "Опануєте роботу з текстовими рядками у Python: індексація, зрізи (slices), форматування значень через f-рядки, обрізання пробілів, заміна підрядків та розбиття тексту на частини.",
        "sequence": 2,
        "steps": [
            {
                "title": "Форматування рядків за допомогою f-strings",
                "content": """Форматовані рядки (f-strings) — це сучасний, швидкий та найбільш читабельний спосіб формування тексту у Python.

### Синтаксис f-strings
Щоб створити f-рядок, перед початковою лапкою ставиться літера f або F:
```python
username = "Олена"
print(f"Привіт, {username}!")
```
Всередині фігурних дужок {} можна поміщати назви змінних або будь-які коректні вирази Python. Інтерпретатор обчислює вираз і автоматично підставляє його текстове значення.

### Форматування чисел всередині f-strings
F-рядки дозволяють легко керувати відображенням чисел за допомогою двокрапки : після назви змінної:
1. Округлення дробових чисел: {price:.2f} — відображає число рівно з двома знаками після крапки. Це стандарт при роботі з цінами та балансами.
2. Розділювач тисяч: {large_number:_} або {large_number:,} — розбиває велике число на групи для покращення читабельності (наприклад, 1_000_000).
3. Доповнення нулями: {number:04d} — доповнює ціле число нулями зліва до ширини у 4 символи (наприклад, 0042).

### Переваги f-strings перед конкатенацією
Замість довгого склеювання рядків через знак + і викликів str():
`"Користувач " + name + " має баланс " + str(balance) + " грн"`
f-рядок записується значно коротше і наочніше:
`f"Користувач {name} має баланс {balance} грн"`""",
                "code_example": """# Дані замовлення користувача
client_name = "Максим"
item_name = "Клавіатура"
item_price = 1250.5
quantity = 2

total_price = item_price * quantity

# Формування повідомлення з округленням до двох знаків після крапки
receipt_line = f"Покупець: {client_name} | Товар: {item_name} | До сплати: {total_price:.2f} грн"
print(receipt_line)

# Форматування ID з ведучими нулями
order_number = 73
formatted_id = f"ORDER-{order_number:05d}"
print("Номер замовлення:", formatted_id)""",
                "micro_task": {
                    "prompt": "Сформуйте рядок логу за допомогою f-string. Дано змінні: host = '127.0.0.1', port = 8000, status = 'ACTIVE'. Створіть змінну log_message, яка містить рядок у тоrecному форматі: '[ACTIVE] Сервер запущено на 127.0.0.1:8000'. Виведіть log_message у консоль.",
                    "starter_code": """host = '127.0.0.1'
port = 8000
status = 'ACTIVE'

# Створіть log_message за допомогою f-string
# Виведіть log_message:
""",
                    "test_code": """assert 'log_message' in locals(), "Створіть змінну log_message"
assert log_message == '[ACTIVE] Сервер запущено на 127.0.0.1:8000', f"Очікувалося '[ACTIVE] Сервер запущено на 127.0.0.1:8000', отримано '{log_message}'"
""",
                    "solution_code": """host = '127.0.0.1'
port = 8000
status = 'ACTIVE'

log_message = f"[{status}] Сервер запущено на {host}:{port}"
print(log_message)
""",
                    "solution_explanation": "F-рядок автоматично підставляє значення змінних status, host та port на відповідні місця у фігурних дужках.",
                    "acceptance_criteria": [
                        "Створено змінну log_message з використанням f-string",
                        "Текст суворо відповідає '[ACTIVE] Сервер запущено на 127.0.0.1:8000'",
                        "Змінну log_message виведено в консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Поставте f перед рядком і вставте змінні у фігурні дужки: f'[{status}] Сервер запущено на {host}:{port}'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: log_message = f'[{status}] Сервер запущено на {host}:{port}'\\nprint(log_message)"
                        }
                    ]
                }
            },
            {
                "title": "Індексація та зрізи рядків (Slices)",
                "content": """У Python рядок — це впорядкована послідовність символів. Кожен символ має свій порядковий номер — індекс.

### Пряма та від'ємна індексація
- Пряма індексація починається з нуля (0). Перший символ рядка завжди має індекс 0.
- Від'ємна індексація ведеться з кінця рядка: останній символ має індекс -1, передостанній — -2 тощо.

```python
domain = "python.org"
# domain[0]  -> 'p' (перший символ)
# domain[-1] -> 'g' (останній символ)
```
Якщо звернутися за індексом, якого не існує (наприклад, domain[100]), виникне помилка IndexError.

### Зрізи (Slices)
Зріз дозволяє отримати підрядок без зміни початкового рядка. Загальний синтаксис зрізу:
`рядок[start:stop:step]`
- start — індекс початку (включається в результат). Якщо не вказаний, береться від початку рядка (0).
- stop — індекс закінчення (НЕ включається в результат, тобто обчислюється до stop - 1). Якщо не вказаний, зріз береться до самого кінця рядка.
- step — крок зрізу (за замовчуванням 1). Якщо вказати step=-1, рядок буде прочитано у зворотному напрямку.

### Безпека зрізів
На відміну від точкової індексації за конкретним індексом, зрізи ніколи не викликають помилку IndexError при виході за межі довжини рядка. Якщо вказати індекс stop, більший за довжину рядка, Python просто поверне всі доступні символи до кінця рядка.""",
                "code_example": """# Аналіз рядка шляху до файлу
file_path = "app/services/auth.py"

# Перші 3 символи (від індексу 0 до 3, не включаючи 3)
folder = file_path[:3]
print("Папка:", folder)

# Останні 3 символи файлу (розширення)
extension = file_path[-3:]
print("Розширення:", extension)

# Отримання підрядка з середини (з індексу 4 до 12)
module_name = file_path[4:12]
print("Модуль:", module_name)

# Реверс рядка за допомогою від'ємного кроку
code_sample = "ABCDE"
reversed_code = code_sample[::-1]
print("Реверс:", reversed_code)""",
                "micro_task": {
                    "prompt": "Дано рядок номеру банківської карти: card_number = '4149123456789012'. За допомогою від'ємного зрізу витягніть останні 4 цифри карти та збережіть їх у змінну last_digits. Потім за допомогою f-string сформуйте маскований номер карти masked_card у форматі '**** **** **** 9012' і виведіть masked_card у консоль.",
                    "starter_code": """card_number = '4149123456789012'

# 1. Отримайте останні 4 цифри у last_digits
# 2. Створіть masked_card через f-string
# 3. Виведіть masked_card
""",
                    "test_code": """assert 'last_digits' in locals(), "Створіть змінну last_digits"
assert last_digits == '9012', f"Очікувалося '9012', отримано '{last_digits}'"
assert 'masked_card' in locals(), "Створіть змінну masked_card"
assert masked_card == '**** **** **** 9012', f"Очікувалося '**** **** **** 9012', отримано '{masked_card}'"
""",
                    "solution_code": """card_number = '4149123456789012'

last_digits = card_number[-4:]
masked_card = f"**** **** **** {last_digits}"
print(masked_card)
""",
                    "solution_explanation": "Зріз [-4:] бере 4 останні символи рядка, після чого f-рядок формує маску карти для безпечного відображення.",
                    "acceptance_criteria": [
                        "Створено змінну last_digits зі значенням '9012'",
                        "Створено змінну masked_card зі значенням '**** **** **** 9012'",
                        "Виведено masked_card у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Останні 4 символи можна отримати як card_number[-4:]. Потім вставте їх у f-рядок: f'**** **** **** {last_digits}'."
                        },
                        {
                            "level": 2,
                            "content": "Код: last_digits = card_number[-4:]\\nmasked_card = f'**** **** **** {last_digits}'\\nprint(masked_card)"
                        }
                    ]
                }
            },
            {
                "title": "Базові методи обробки та очищення тексту",
                "content": """Рядки в Python є незмінними (immutable). Це означає, що жоден метод не може змінити початковий рядок на місці. Будь-який метод рядка повертає новий рядок із застосованими змінами.

### Очищення вводу від зайвих пробілів
Користувачі часто випадково додають зайві пробіли або символи переходу рядка на початку або в кінці введеного тексту:
- .strip() — видаляє всі пробіли, символи табуляції (\\t) та перенесення рядків (\\n) з обох кінців рядка.
- .lstrip() — видаляє пробільні символи лише з лівого боку.
- .rstrip() — видаляє пробільні символи лише з правого боку.

### Зміна регістру символів
Для порівняння текстових значень без урахування регістру (наприклад, адрес електронної пошти):
- .lower() — переводить усі літери у нижній регістр (маленькі літери).
- .upper() — переводить усі літери у верхній регістр (великі літери).
- .capitalize() — робить першу літеру великою, а всі інші — маленькими.

### Пошук та заміна підрядків
- .replace(old, new) — замінює всі входження підрядка old на новий підрядок new.
- .startswith(prefix) — повертає True, якщо рядок починається з вказаного префікса, інакше False.
- .endswith(suffix) — повертає True, якщо рядок закінчується вказаним суфіксом, інакше False.
- len(text) — вбудована функція, яка повертає кількість символів у рядку.""",
                "code_example": """# Санітизація адреси електронної пошти від користувача
raw_email = "   User.Account@Domain.COM \\n"

# Ланцюжок методів: спочатку прибираємо пробіли, потім знижуємо регістр
clean_email = raw_email.strip().lower()
print("Очищений email:", clean_email)

# Заміна підрядків
system_url = "http://internal-service.local"
secure_url = system_url.replace("http://", "https://")
print("Захищений URL:", secure_url)

# Перевірка префікса та суфікса
filename = "invoice_2026_09.pdf"
is_pdf = filename.endswith(".pdf")
is_invoice = filename.startswith("invoice_")
print("Це PDF файл:", is_pdf)
print("Це рахунок-фактура:", is_invoice)""",
                "micro_task": {
                    "prompt": "Очистіть введений користувачем логін: raw_username = '   Admin_User_01  '. Створіть змінну clean_username, яка містить логін без початкових і кінцевих пробілів (за допомогою .strip()) та повністю у нижньому регістрі (за допомогою .lower()). Виведіть clean_username у консоль.",
                    "starter_code": """raw_username = '   Admin_User_01  '

# 1. Очистіть raw_username за допомогою .strip() та .lower()
# 2. Збережіть результат у clean_username
# 3. Виведіть clean_username
""",
                    "test_code": """assert 'clean_username' in locals(), "Створіть змінну clean_username"
assert clean_username == 'admin_user_01', f"Очікувалося 'admin_user_01', отримано '{clean_username}'"
""",
                    "solution_code": """raw_username = '   Admin_User_01  '

clean_username = raw_username.strip().lower()
print(clean_username)
""",
                    "solution_explanation": "Метод .strip() прибирає пробіли з країв, а .lower() приводить усі символи до нижнього регістру, формуючи стандартизований логін.",
                    "acceptance_criteria": [
                        "Застосовано .strip() та .lower()",
                        "Створено змінну clean_username зі значенням 'admin_user_01'",
                        "Виведено clean_username у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Ви можете викликати методи послідовно: raw_username.strip().lower() або у два кроки."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: clean_username = raw_username.strip().lower()\\nprint(clean_username)"
                        }
                    ]
                }
            },
            {
                "title": "Розбиття та об'єднання рядків: split() та join()",
                "content": """Часто текстові дані надходять у вигляді рядків з розділювачами: список тегів через кому, фрагменти URL-адреси через слеш або рядки файлу логів.

### Метод .split()
Метод .split(separator) розбиває рядок на частини за вказаним розділювачем:
```python
tags_string = "python,backend,api"
parts = tags_string.split(",")  # Отримуємо окремі частини
```
Якщо викликати .split() без аргументів, він автоматично розіб'є рядок за будь-якою кількістю пробільних символів (пробіли, табуляції, нові рядки), ігноруючи повторювані пробіли.

### Метод .join()
Метод separator.join(parts) виконує зворотну операцію: він склеює послідовність текстових елементів в один рядок, вставляючи розділювач separator між кожною парою елементів:
```python
separator = " / "
path_string = separator.join(["var", "log", "nginx"])
# Результат: "var / log / nginx"
```
Важливе правило: метод .join() викликається саме у рядка-розділювача, а не у списку елементів, і всі елементи обов'язково повинні бути рядками.""",
                "code_example": """# Розбиття рядка заголовка HTTP
auth_header = "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
parts = auth_header.split(" ")
token_type = parts[0]
token_value = parts[1]

print("Тип токена:", token_type)
print("Значення токена:", token_value)

# Об'єднання слів у рядок через дефіс
slug_parts = ["як", "працює", "python", "backend"]
url_slug = "-".join(slug_parts)
print("Згенерований URL slug:", url_slug)""",
                "micro_task": {
                    "prompt": "Дано рядок із тегами через кому: raw_tags = 'python,api,backend,fastapi'. Розбийте рядок за допомогою .split(',') на окремі частини, а потім з'єднайте їх назад в один рядок через розділювач ' | ' (пробіл, вертикальна риска, пробіл) за допомогою методу .join(). Збережіть результат у змінну formatted_tags та виведіть її в консоль.",
                    "starter_code": """raw_tags = 'python,api,backend,fastapi'

# 1. Розбийте raw_tags через .split(',')
# 2. Об'єднайте частини через ' | '.join(...)
# 3. Збережіть у formatted_tags та виведіть
""",
                    "test_code": """assert 'formatted_tags' in locals(), "Створіть змінну formatted_tags"
assert formatted_tags == 'python | api | backend | fastapi', f"Очікувалося 'python | api | backend | fastapi', отримано '{formatted_tags}'"
""",
                    "solution_code": """raw_tags = 'python,api,backend,fastapi'

tag_list = raw_tags.split(",")
formatted_tags = " | ".join(tag_list)
print(formatted_tags)
""",
                    "solution_explanation": "Метод .split(',') створює список окремих слів, після чого ' | '.join(...) збирає їх в один рядок із новим розділювачем.",
                    "acceptance_criteria": [
                        "Викликано .split(',')",
                        "Викликано .join() з розділювачем ' | '",
                        "Створено змінну formatted_tags зі значенням 'python | api | backend | fastapi'",
                        "Виведено formatted_tags у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Спершу зробіть items = raw_tags.split(','), а потім formatted_tags = ' | '.join(items)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\\nparts = raw_tags.split(',')\\nformatted_tags = ' | '.join(parts)\\nprint(formatted_tags)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-3",
        "node_id": "python-core",
        "title": "Булева логіка, оператори порівняння та розгалуження",
        "outcome": "Опануєте оператори порівняння, логічні зв'язки and, or, not, конструкцію розгалуження if / elif / else, концепцію істинності (truthiness) та різницю між == та is.",
        "sequence": 3,
        "steps": [
            {
                "title": "Оператори порівняння та логічні зв'язки (and, or, not)",
                "content": """Логічні вирази дозволяють програмі приймати рішення та обирати різні шляхи виконання коду в залежності від вхідних даних.

### Оператори порівняння
Оператори порівняння порівнюють два значення і завжди повертають булевий результат: True або False.
- Рівність (==): перевіряє, чи значення зліва дорівнює значенню справа. Зверніть увагу: одинарний знак = — це оператор присвоєння, а подвійний == — це оператор порівняння!
- Нерівність (!=): повертає True, якщо значення не рівні між собою.
- Більше (>) та більше або дорівнює (>=).
- Менше (<) та менше або дорівнює (<=).

### Логічні оператори
Логічні оператори об'єднують декілька умов у складніший вираз:
1. and (логічне «І»): вираз повертає True лише тоді, коли обидві умови істинні. Якщо хоча б одна умова False — весь результат False.
2. or (логічне «АБО»): вираз повертає True, якщо хоча б одна з умов істинна. Результат False виникає лише тоді, коли обидві умови False.
3. not (логічне заперечення): змінює True на False, а False на True (наприклад, not True дає False).

### Коротке замикання (Short-Circuit Evaluation)
Python оптимізує перевірку логічних операторів:
- У виразі A and B: якщо умова A виявилася False, умова B взагалі не обчислюється, тому що результат гарантовано буде False.
- У виразі A or B: якщо умова A виявилася True, умова B не обчислюється, оскільки результат уже гарантовано True.""",
                "code_example": """user_age = 22
has_active_subscription = True
failed_login_attempts = 0

# Перевірка доступу до преміум-контенту
is_adult = user_age >= 18
can_access = is_adult and has_active_subscription
print("Чи повнолітній користувач:", is_adult)
print("Чи дозволено доступ:", can_access)

# Перевірка на блокування акаунта
is_blocked = failed_login_attempts >= 5
is_safe = not is_blocked
print("Акаунт заблоковано:", is_blocked)
print("Акаунт у безпеці:", is_safe)""",
                "micro_task": {
                    "prompt": "Перевірте умови для оформлення кредитного ліміту клієнта. Дано змінні: client_age = 24, monthly_income = 15000, has_bad_credit_history = False. Створіть змінну is_approved типу bool, яка дорівнює True, якщо клієнту не менше 21 року (client_age >= 21), його щомісячний дохід становить не менше 10000 (monthly_income >= 10000) ТА у нього немає поганої кредитної історії (not has_bad_credit_history). Виведіть is_approved у консоль.",
                    "starter_code": """client_age = 24
monthly_income = 15000
has_bad_credit_history = False

# Створіть змінну is_approved за допомогою логічних операторів
# Виведіть is_approved:
""",
                    "test_code": """assert 'is_approved' in locals(), "Створіть змінну is_approved"
assert is_approved is True, f"Очікувалося True, отримано {is_approved}"
assert isinstance(is_approved, bool), "is_approved має бути типу bool"
""",
                    "solution_code": """client_age = 24
monthly_income = 15000
has_bad_credit_history = False

is_approved = (client_age >= 21) and (monthly_income >= 10000) and (not has_bad_credit_history)
print(is_approved)
""",
                    "solution_explanation": "Всі три умови виконуються: 24 >= 21 (True), 15000 >= 10000 (True) та not False (True). Оператор and об'єднує їх у фінальний результат True.",
                    "acceptance_criteria": [
                        "Створено змінну is_approved типу bool",
                        "is_approved дорівнює True",
                        "Виведено is_approved у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Об'єднайте умови через and: is_approved = (client_age >= 21) and (monthly_income >= 10000) and (not has_bad_credit_history)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: is_approved = client_age >= 21 and monthly_income >= 10000 and not has_bad_credit_history\\nprint(is_approved)"
                        }
                    ]
                }
            },
            {
                "title": "Умовні інструкції if, elif, else та правила відступів",
                "content": """Конструкція if / elif / else дозволяє виконувати певні блоки коду лише у випадку виконання заданих умов.

### Правило відступів (Indentation)
На відміну від мов C++, Java чи JavaScript, де блоки коду виділяються фігурними дужками {}, у Python структура програми визначається відступами:
- Кожен вкладений блок коду повинен мати відступ рівно 4 пробіли.
- Усі рядки одного блоку повинні мати однаковий рівень відступу.
- Двокрапка (:) наприкінці рядка з if, elif або else вказує на початок нового вкладеного блоку.

### Структура if / elif / else
1. if умова: — перевіряє першу умову. Якщо вона True, виконується вкладений блок коду, а всі наступні гілки ігноруються.
2. elif інша_умова: (скорочення від else if) — необов'язковий блок, який перевіряється лише тоді, коли попередня умова була False. Таких блоків може бути скільки завгодно.
3. else: — необов'язковий фінальний блок, який виконується автоматично, якщо жодна з попередніх умов не виявилася істинною.""",
                "code_example": """http_status_code = 404

# Визначення статусу відповіді сервера
if http_status_code == 200:
    response_type = "Успіх (OK)"
elif http_status_code == 400:
    response_type = "Невірний запит клієнта (Bad Request)"
elif http_status_code == 404:
    response_type = "Ресурс не знайдено (Not Found)"
elif http_status_code >= 500:
    response_type = "Внутрішня помилка сервера (Server Error)"
else:
    response_type = "Невідомий статус коду"

print("Результат обробки коду:", response_type)""",
                "micro_task": {
                    "prompt": "Визначте категорію знижки для покупця на основі суми замовлення order_amount = 1200. Оголосіть змінну discount_percent = 0. Якщо order_amount >= 2000, встановіть discount_percent = 15. Інакше якщо order_amount >= 1000, встановіть discount_percent = 10. Інакше якщо order_amount >= 500, встановіть discount_percent = 5. В усіх інших випадках залиште 0. Виведіть discount_percent у консоль.",
                    "starter_code": """order_amount = 1200
discount_percent = 0

# Напишіть конструкцію if / elif / else для визначення discount_percent:
# Виведіть discount_percent:
""",
                    "test_code": """assert 'discount_percent' in locals(), "Створіть змінну discount_percent"
assert discount_percent == 10, f"Очікувалося discount_percent == 10, отримано {discount_percent}"
""",
                    "solution_code": """order_amount = 1200
discount_percent = 0

if order_amount >= 2000:
    discount_percent = 15
elif order_amount >= 1000:
    discount_percent = 10
elif order_amount >= 500:
    discount_percent = 5
else:
    discount_percent = 0

print(discount_percent)
""",
                    "solution_explanation": "Оскільки 1200 менше за 2000, але більше або дорівнює 1000, спрацьовує перший блок elif, і discount_percent отримує значення 10.",
                    "acceptance_criteria": [
                        "Використано конструкцію if / elif / else",
                        "discount_percent встановлено в 10",
                        "Виведено discount_percent у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Почніть з if order_amount >= 2000: discount_percent = 15, потім elif order_amount >= 1000: discount_percent = 10."
                        },
                        {
                            "level": 2,
                            "content": "Не забудьте відступи у 4 пробіли всередині кожного блоку if/elif/else."
                        }
                    ]
                }
            },
            {
                "title": "Концепція Truthy та Falsy значень у Python",
                "content": """У Python будь-який об'єкт може бути оцінений у логічному контексті (наприклад, всередині умови if) як істинний (truthy) або хибний (falsy), навіть якщо він не є явною булевою змінною True чи False.

### Список Falsy значень
Лише обмежена кількість значень у Python вважаються хибними (Falsy):
1. Число 0 (у будь-якому вигляді: 0, 0.0).
2. Порожні послідовності та колекції:
   - Порожній рядок: ""
   - Порожній список: []
   - Порожній кортеж: ()
   - Порожній словник: {}
   - Порожня множина: set()
3. Спеціальне значення None (позначає відсутність значення).
4. Логічне False.

### Список Truthy значень
Будь-яке інше значення вважається істинним (Truthy):
- Будь-яке ненульове число (1, -10, 0.001).
- Будь-який непорожній рядок ("hello", " ", "0"). Зверніть увагу: рядок з одного пробілу " " або рядок "0" є істинними!
- Будь-яка колекція, що містить хоча б один елемент.

### Ідіоматичний код Python
Завдяки концепції truthiness розробникам не потрібно писати громіздкі перевірки на кшталт:
`if len(username) > 0:` або `if count != 0:`
Замість цього пишуть коротко та ідіоматично:
`if username:` (якщо рядок не порожній) або `if not count:` (якщо лічильник дорівнює нулю).""",
                "code_example": """# Перевірка наявності даних у вхідному рядку
user_input = "  "
trimmed_input = user_input.strip()  # Результат: порожній рядок ""

# Ідіоматична перевірка на непорожній рядок
if trimmed_input:
    print("Введено валідне значення:", trimmed_input)
else:
    print("Помилка: поле не може бути порожнім!")

# Робота з кількістю помилок
errors_count = 0
if not errors_count:
    print("Помилок не виявлено, система працює штатно.")""",
                "micro_task": {
                    "prompt": "Дано рядок токена доступу: auth_token = ''. Створіть змінну is_authenticated = False. Використовуючи коротку перевірку truthiness (if auth_token:), якщо токен не порожній, встановіть is_authenticated = True. Якщо токен порожній (falsy), залиште False або задайте у блоці else. Виведіть is_authenticated у консоль.",
                    "starter_code": """auth_token = ''
is_authenticated = False

# Напишіть умову if / else з перевіркою truthiness рядка auth_token:
# Виведіть is_authenticated:
""",
                    "test_code": """assert 'is_authenticated' in locals(), "Створіть змінну is_authenticated"
assert is_authenticated is False, f"Очікувалося False, отримано {is_authenticated}"
""",
                    "solution_code": """auth_token = ''
is_authenticated = False

if auth_token:
    is_authenticated = True
else:
    is_authenticated = False

print(is_authenticated)
""",
                    "solution_explanation": "Порожній рядок '' є Falsy значенням, тому блок if не спрацьовує, і виконується гілка else, де is_authenticated залишається False.",
                    "acceptance_criteria": [
                        "Використано умову if auth_token:",
                        "Створено змінну is_authenticated зі значенням False",
                        "Виведено is_authenticated у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть if auth_token: is_authenticated = True else: is_authenticated = False."
                        },
                        {
                            "level": 2,
                            "content": "Код: if auth_token:\\n    is_authenticated = True\\nelse:\\n    is_authenticated = False\\nprint(is_authenticated)"
                        }
                    ]
                }
            },
            {
                "title": "Порівняння значень vs ідентичність: == проти is",
                "content": """Одна з найпоширеніших тем на технічних співбесідах з Python — це різниця між оператором порівняння значень (==) та оператором ідентичності об'єктів (is).

### Оператор рівності (==)
Оператор == порівнює вміст або значення двох об'єктів. Він перевіряє запитання: «Чи мають ці два об'єкти однакове значення?».
```python
a = 1000
b = 1000
print(a == b)  # True, бо значення чисел однакові
```

### Оператор ідентичності (is)
Оператор is перевіряє, чи вказують дві змінні на один і той самий фізичний об'єкт в оперативній пам'яті. Він порівнює адреси об'єктів (ідентифікатори id(obj)). Він відповідає на запитання: «Чи це той самий екземпляр у пам'яті?».

### Спеціальний об'єкт None
None у Python — це унікальний об'єкт (синглтон), який представляє відсутність значення.
В оперативній пам'яті комп'ютера завжди існує рівно один екземпляр None!
Тому перевіряти змінну на None згідно зі стандартом PEP 8 слід виключно через оператор is:
`if result is None:` або `if result is not None:`
Використання `if result == None:` вважається неідіоматичним і може призвести до неочікуваних результатів, якщо клас перевизначив логіку оператора ==.""",
                "code_example": """# Значення відсутності конфігурації
db_password = None

# Правильна ідіоматична перевірка за стандартом PEP 8
if db_password is None:
    print("Увага: пароль до бази даних не встановлено!")
else:
    print("Пароль налаштовано.")

# Різниця між == та is
val_1 = 500
val_2 = 500

print("Чи однакові значення (==):", val_1 == val_2)  # True
print("Чи це той самий об'єкт (is):", val_1 is val_2)  # Може бути False для великих чисел""",
                "micro_task": {
                    "prompt": "Дано змінну user_profile_avatar = None. Оголосіть змінну has_avatar = False. Використовуючи перевірку через оператор is not None, якщо аватар наявний (user_profile_avatar is not None), встановіть has_avatar = True, інакше has_avatar = False. Виведіть has_avatar у консоль.",
                    "starter_code": """user_profile_avatar = None
has_avatar = False

# Напишіть перевірку через 'is not None':
# Виведіть has_avatar:
""",
                    "test_code": """assert 'has_avatar' in locals(), "Створіть змінну has_avatar"
assert has_avatar is False, f"Очікувалося False, отримано {has_avatar}"
""",
                    "solution_code": """user_profile_avatar = None
has_avatar = False

if user_profile_avatar is not None:
    has_avatar = True
else:
    has_avatar = False

print(has_avatar)
""",
                    "solution_explanation": "Оскільки user_profile_avatar дорівнює None, умова user_profile_avatar is not None повертає False, і змінна has_avatar залишається False.",
                    "acceptance_criteria": [
                        "Використано оператор is not None",
                        "Створено змінну has_avatar зі значенням False",
                        "Виведено has_avatar у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Використайте конструкцію if user_profile_avatar is not None: has_avatar = True else: has_avatar = False."
                        },
                        {
                            "level": 2,
                            "content": "Код: if user_profile_avatar is not None:\\n    has_avatar = True\\nelse:\\n    has_avatar = False\\nprint(has_avatar)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-4",
        "node_id": "python-core",
        "title": "Цикли та повторювані операції: for, while, range",
        "outcome": "Опануєте автоматизацію повторюваних дій за допомогою циклу for та функції range(), ітерацію по рядках з індексами через enumerate(), роботу з циклом while та керування ітераціями за допомогою break та continue.",
        "sequence": 4,
        "steps": [
            {
                "title": "Цикл for та генерація чисел за допомогою range()",
                "content": """Цикли дозволяють автоматизувати виконання одного й того самого блоку коду багаторазово без ручного дублювання рядків.

### Цикл for
Цикл for у Python призначений для послідовного перебору елементів будь-якої послідовності (рядка, списку, діапазону чисел тощо):
```python
for item in sequence:
    # блок коду, що виконується для кожного item
```
На кожній ітерації змінна item автоматично отримує наступне значення з послідовності.

### Вбудована функція range()
Функція range() генерує арифметичну прогресію цілих чисел і має три форми виклику:
1. range(stop) — генерує числа від 0 до stop - 1 (не включаючи stop). Наприклад, range(5) видає числа: 0, 1, 2, 3, 4.
2. range(start, stop) — генерує числа від start до stop - 1. Наприклад, range(1, 6) видає: 1, 2, 3, 4, 5.
3. range(start, stop, step) — генерує числа від start з кроком step. Наприклад, range(0, 10, 2) видає лише парні числа: 0, 2, 4, 6, 8. Якщо крок від'ємний, числа генеруються у зворотному порядку: range(5, 0, -1) видає 5, 4, 3, 2, 1.

### Паттерн накопичення (Акумулятор)
Частий сценарій використання циклу for — це накопичення загальної суми або підрахунок кількості дій. Перед циклом оголошується змінна-акумулятор зі стартовим значенням (наприклад, total = 0), а всередині циклу до неї додаються нові значення через оператор +=.""",
                "code_example": """# Простий підрахунок від 1 до 5
print("Зворотний відлік до старту сервісу:")
for second in range(5, 0, -1):
    print(second, end="... ")
print("Старт!")

# Паттерн накопичення суми чисел від 1 до 10
total_sum = 0
for number in range(1, 11):
    total_sum += number

print("Сума чисел від 1 до 10:", total_sum)""",
                "micro_task": {
                    "prompt": "Розрахуйте загальну суму перших 5 цілих чисел від 1 до 5 включно (1 + 2 + 3 + 4 + 5) за допомогою циклу for та range(1, 6). Оголосіть змінну total = 0, у циклі додавайте кожне число до total, і після завершення циклу виведіть значення total у консоль.",
                    "starter_code": """total = 0

# Напишіть цикл for з range(1, 6) для накопичення суми в total:
# Виведіть total:
""",
                    "test_code": """assert 'total' in locals(), "Створіть змінну total"
assert total == 15, f"Очікувалося 15, отримано {total}"
""",
                    "solution_code": """total = 0

for num in range(1, 6):
    total += num

print(total)
""",
                    "solution_explanation": "Цикл for проходить по значеннях 1, 2, 3, 4, 5 і послідовно додає кожне з них до змінної total, утворюючи фінальну суму 15.",
                    "acceptance_criteria": [
                        "Використано цикл for з range(1, 6)",
                        "Створено змінну total зі значенням 15",
                        "Виведено total у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть цикл: for num in range(1, 6): total += num, а після циклу викличте print(total)."
                        },
                        {
                            "level": 2,
                            "content": "Код: total = 0\\nfor n in range(1, 6):\\n    total += n\\nprint(total)"
                        }
                    ]
                }
            },
            {
                "title": "Ітерація по рядках та функція enumerate()",
                "content": """Оскільки рядок у Python є послідовністю символів, по ньому можна легко ітеруватися за допомогою циклу for.

### Пряма ітерація по символах
```python
text = "FASTAPI"
for char in text:
    print(char)
```
На кожному кроці змінна char містить наступний символ тексту.

### Отримання індексу та значення через enumerate()
Часто розробнику потрібно знати не лише сам символ або елемент, але й його порядковий номер (індекс) у послідовності.
Для цього використовується вбудована функція enumerate(sequence, start=0):
```python
for index, char in enumerate("PYTHON"):
    print(f"Позиція {index}: {char}")
```
Функція enumerate() на кожному кроці повертає кортеж із двох значень: поточний номер і сам елемент. Необов'язковий параметр start дозволяє вказати, з якого числа починати нумерацію (наприклад, start=1 для виводу людинозрозумілої нумерації замість індексації з нуля).""",
                "code_example": """# Сканування рядка на наявність спеціальних символів
api_key = "secret_key_v1"

print("Аналіз структури ключа API:")
for position, character in enumerate(api_key, start=1):
    if character == "_":
        print(f"Знайдено розділювач на позиції {position}")""",
                "micro_task": {
                    "prompt": "Дано рядок: word = 'CODE'. Створіть змінну result_text = ''. За допомогою циклу for та enumerate(word) переберіть символи і для кожного кроку додайте до result_text фрагмент у форматі '{index}:{char};'. Після завершення циклу виведіть result_text у консоль. Очікуваний результат: '0:C;1:O;2:D;3:E;'.",
                    "starter_code": """word = 'CODE'
result_text = ''

# Напишіть цикл for з enumerate(word) для формування result_text:
# Виведіть result_text:
""",
                    "test_code": """assert 'result_text' in locals(), "Створіть змінну result_text"
assert result_text == '0:C;1:O;2:D;3:E;', f"Очікувалося '0:C;1:O;2:D;3:E;', отримано '{result_text}'"
""",
                    "solution_code": """word = 'CODE'
result_text = ''

for index, char in enumerate(word):
    result_text += f"{index}:{char};"

print(result_text)
""",
                    "solution_explanation": "Функція enumerate повертає пари (0, 'C'), (1, 'O'), (2, 'D'), (3, 'E'), які послідовно форматуються у f-рядок та накопичуються у result_text.",
                    "acceptance_criteria": [
                        "Використано цикл for з enumerate(word)",
                        "Створено змінну result_text зі значенням '0:C;1:O;2:D;3:E;'",
                        "Виведено result_text у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі циклу додавайте до рядка: result_text += f'{index}:{char};'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку: for index, char in enumerate(word):\\n    result_text += f'{index}:{char};'\\nprint(result_text)"
                        }
                    ]
                }
            },
            {
                "title": "Цикл while та контроль нескінченних циклів",
                "content": """Цикл while (поки) виконує блок коду доти, доки задана умова залишається істинною (True).

### Синтаксис циклу while
```python
while умова:
    # блок коду, який повторюється
```
Перед кожною ітерацією Python перевіряє умову. Якщо вона True — виконується тіло циклу. Щойно умова стає False — цикл завершується, і виконання продовжується з наступного за циклом рядка.

### Небезпека нескінченного циклу (Infinite Loop)
Якщо умова всередині циклу ніколи не змінюється і завжди залишається True, програма потрапляє у нескінченний цикл: процес зависає, споживає 100% потужності процесора і не відповідає на запити.

Щоб запобігти нескінченному циклу:
1. Завжди повинен існувати лічильник або стан, який змінюється на кожній ітерації (наприклад, counter += 1).
2. Умова циклу обов'язково повинна досягти точки, де вона стане False.
3. У бекенді при очікуванні відповіді від зовнішнього API завжди обмежують максимальну кількість спроб (максимальний лічильник retry_attempts).""",
                "code_example": """# Симуляція спроб підключення до сервісу (Retry-механізм)
attempt = 1
max_attempts = 4
is_server_ready = False

while attempt <= max_attempts and not is_server_ready:
    print(f"Спроба #{attempt}: надсилання ping до сервера...")
    if attempt == 3:
        is_server_ready = True
        print("Сервер відповів успішно на спробі 3!")
    attempt += 1

print("Завершення процедури перевірки.")""",
                "micro_task": {
                    "prompt": "Напишіть цикл while, який знаходить найменший ступінь двійки, що перевищує число 100. Оголосіть змінну value = 1. Поки value <= 100, у кожній ітерації множте value на 2 (value *= 2). Після завершення циклу виведіть кінцеве значення value у консоль (має вийти 128).",
                    "starter_code": """value = 1

# Напишіть цикл while, поки value <= 100:
# Виведіть value:
""",
                    "test_code": """assert 'value' in locals(), "Створіть змінну value"
assert value == 128, f"Очікувалося 128, отримано {value}"
""",
                    "solution_code": """value = 1

while value <= 100:
    value *= 2

print(value)
""",
                    "solution_explanation": "Значення послідовно подвоюється: 1 -> 2 -> 4 -> 8 -> 16 -> 32 -> 64 -> 128. Як тільки воно стає 128, умова 128 <= 100 стає False, і цикл зупиняється.",
                    "acceptance_criteria": [
                        "Використано цикл while з умовою value <= 100",
                        "Створено змінну value зі значенням 128",
                        "Виведено value у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі циклу напишіть: while value <= 100: value *= 2."
                        },
                        {
                            "level": 2,
                            "content": "Код: while value <= 100:\\n    value *= 2\\nprint(value)"
                        }
                    ]
                }
            },
            {
                "title": "Керування циклом: оператори break, continue та блок else",
                "content": """Для точного контролю поведінки циклу в Python передбачені спеціальні інструкції break та continue, а також унікальний блок else.

### Оператор break
Інструкція break негайно перериває виконання всього циклу і передає керування наступному рядку після циклу.
Типове застосування: достроковий вихід після того, як потрібний елемент знайдено, або при виявленні критичної помилки.

### Оператор continue
Інструкція continue достроково завершує лише поточну ітерацію циклу і негайно переходить до наступного кроку (наступного елемента).
Типове застосування: пропуск некоректних або порожніх даних без переривання обробки решти записів.

### Блок else у циклах
У Python цикли for та while можуть мати блок else:
- Код у блоці else виконується лише тоді, коли цикл завершився природним шляхом (перебрав усі елементи або умова while стала False).
- Якщо цикл було перервано інструкцією break, блок else НЕ виконується!
Це позбавляє потреби створювати додаткові прапорці на кшталт is_found = False.""",
                "code_example": """# Пропуск непарних чисел та зупинка на ліміті
for number in range(1, 10):
    if number % 2 != 0:
        # Пропускаємо непарні числа
        continue
    
    print("Обробка парного числа:", number)
    
    if number == 6:
        print("Досягнуто ліміту 6. Зупинка циклу через break.")
        break""",
                "micro_task": {
                    "prompt": "Дано рядок символів: sequence = 'AB#CD#EF'. Створіть змінну filtered_text = ''. Переберіть символи у циклі for: якщо символ дорівнює '#', пропустіть його за допомогою continue. Інакше додайте символ до filtered_text. Якщо filtered_text досягає довжини 4 символи (len(filtered_text) == 4), негайно перервіть цикл за допомогою break. Після циклу виведіть filtered_text у консоль. Очікуваний результат: 'ABCD'.",
                    "starter_code": """sequence = 'AB#CD#EF'
filtered_text = ''

# Напишіть цикл for з continue та break:
# Виведіть filtered_text:
""",
                    "test_code": """assert 'filtered_text' in locals(), "Створіть змінну filtered_text"
assert filtered_text == 'ABCD', f"Очікувалося 'ABCD', отримано '{filtered_text}'"
""",
                    "solution_code": """sequence = 'AB#CD#EF'
filtered_text = ''

for char in sequence:
    if char == '#':
        continue
    filtered_text += char
    if len(filtered_text) == 4:
        break

print(filtered_text)
""",
                    "solution_explanation": "Символи '#' ігноруються оператором continue. Літери додаються по одній: 'A', 'B', 'C', 'D'. Коли довжина стає 4, break зупиняє цикл, і 'EF' не обробляються.",
                    "acceptance_criteria": [
                        "Використано continue для символу '#'",
                        "Використано break при досягненні 4 символів",
                        "Створено змінну filtered_text зі значенням 'ABCD'",
                        "Виведено filtered_text у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі циклу for char in sequence: перевірте if char == '#': continue, далі filtered_text += char, далі if len(filtered_text) == 4: break."
                        },
                        {
                            "level": 2,
                            "content": "Код:\\nfor char in sequence:\\n    if char == '#':\\n        continue\\n    filtered_text += char\\n    if len(filtered_text) == 4:\\n        break\\nprint(filtered_text)"
                        }
                    ]
                }
            }
        ]
    }
]
