"""
Tasks definition for Lessons 11 to 15 (15 practical tasks).
Strict rules:
- Lessons 11-12: def allowed, No class.
- Lessons 13-15: classes allowed.
- No direct solution formulas in brief or starter_code.
- Detailed Level 1 and Level 2 hints.
- Zero emojis.
"""

TASKS_L11_L15 = [
    # --- LESSON 11: Просунуті функції (*args, **kwargs, замикання, лямбди) ---
    {
        "id": "py-task-event-dispatcher",
        "title": "Універсальний диспетчер подій з *args та **kwargs",
        "target_lesson_id": "lesson-python-core-11",
        "brief": """Створіть універсальну функцію-диспетчер dispatch_event для системи подій.

Вимоги:
1. Приймає параметри:
   - event_name (str): обов'язкова назва події.
   - *tags (позиційні аргументи змінної довжини): рядкові теги події.
   - **payload (іменовані аргументи змінної довжини): довільні корисні дані події.
2. Функція формує та повертає словник структури:
   {
       "event": event_name,
       "tags": list(tags),
       "payload": payload,
       "has_tags": len(tags) > 0,
       "payload_keys": sorted(list(payload.keys()))
   }""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "dispatch_event('PAYMENT', 'finance', 'stripe', amount=500, currency='UAH') формує валідний словник",
            "tags зберігаються як звичайний список list(tags)",
            "has_tags дорівнює True, якщо передано хоча б один тег",
            "payload_keys містить відсортовані назви ключів"
        ],
        "starter_code": """def dispatch_event(event_name, *tags, **payload):
    pass
""",
        "test_code": """assert 'dispatch_event' in locals(), "Створіть dispatch_event"
res = dispatch_event("PAYMENT", "finance", "stripe", amount=500, currency="UAH")
assert res["event"] == "PAYMENT"
assert res["tags"] == ["finance", "stripe"]
assert res["payload"] == {"amount": 500, "currency": "UAH"}
assert res["has_tags"] is True
assert res["payload_keys"] == ["amount", "currency"]
""",
        "solution_code": """def dispatch_event(event_name, *tags, **payload):
    return {
        "event": event_name,
        "tags": list(tags),
        "payload": payload,
        "has_tags": len(tags) > 0,
        "payload_keys": sorted(list(payload.keys()))
    }
""",
        "solution_explanation": "*tags збирає позиційні аргументи в кортеж, а **payload пакує іменовані аргументи в словник.",
        "hints": [
            {"level": 1, "content": "Сигнатура: def dispatch_event(event_name, *tags, **payload):. Перетворіть tags на список: list(tags)."},
            {"level": 2, "content": "payload_keys = sorted(list(payload.keys())); has_tags = len(tags) > 0"}
        ]
    },
    {
        "id": "py-task-query-builder",
        "title": "Позиційний та іменований генератор критеріїв фільтрації",
        "target_lesson_id": "lesson-python-core-11",
        "brief": """Створіть функцію build_filter_criteria для формування умов пошуку в базі даних.

Вимоги:
1. Приймає:
   - *flags (рядкові прапорці, наприклад "is_active", "is_verified").
   - **filters (пари ключ-значення для точного співпадіння, наприклад role="admin").
2. Функція формує список текстових умов criteria:
   - Кожен прапорець із flags додається у форматі f"{flag} IS TRUE".
   - Кожна пара з filters (відсортована за алфавітом ключів) додається у форматі f"{key} == '{value}'".
3. Повертає criteria як список рядків.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "build_filter_criteria('is_active', role='admin') повертає ['is_active IS TRUE', \"role == 'admin'\"]",
            "Ключі з filters обробляються у відсортованому за алфавітом порядку"
        ],
        "starter_code": """def build_filter_criteria(*flags, **filters):
    pass
""",
        "test_code": """assert 'build_filter_criteria' in locals(), "Створіть build_filter_criteria"
res = build_filter_criteria("is_active", "is_verified", country="UA", role="admin")
assert res == [
    "is_active IS TRUE",
    "is_verified IS TRUE",
    "country == 'UA'",
    "role == 'admin'"
], f"Отримано: {res}"
""",
        "solution_code": """def build_filter_criteria(*flags, **filters):
    criteria = [f"{flag} IS TRUE" for flag in flags]
    for key in sorted(filters.keys()):
        criteria.append(f"{key} == '{filters[key]}'")
    return criteria
""",
        "solution_explanation": "Поєднання *flags та **filters дозволяє елегантно генерувати комбіновані запити з гнучким інтерфейсом.",
        "hints": [
            {"level": 1, "content": "Спочатку додайте прапорці через [f'{f} IS TRUE' for f in flags], потім відсортуйте ключі filters."},
            {"level": 2, "content": "for key in sorted(filters.keys()): criteria.append(f\"{key} == '{filters[key]}'\")"}
        ]
    },
    {
        "id": "py-task-discount-factory",
        "title": "Фабрика замикань для персоналізованих знижок",
        "target_lesson_id": "lesson-python-core-11",
        "brief": """Створіть фабрику функцій make_discount_calculator за допомогою техніки замикань (closures).

Вимоги:
1. Функція make_discount_calculator приймає відсоток знижки discount_percent (float).
2. Повертає внутрішню функцію apply_discount(original_price), яка:
   - Приймає оригінальну ціну товару original_price (float).
   - Обчислює вартість товару після вирахування закріпленого у замиканні відсотка знижки.
   - Повертає округлену до 2 знаків після коми фінальну суму.
3. Внутрішня функція повинна зберігати доступ до discount_percent навіть після завершення роботи фабрики.""",
        "task_kind": "code",
        "estimated_minutes": 20,
        "acceptance_criteria": [
            "calc_10 = make_discount_calculator(10.0); calc_10(100.0) повертає 90.0",
            "calc_25 = make_discount_calculator(25.0); calc_25(200.0) повертає 150.0",
            "Повертається саме викличний об'єкт (функція)"
        ],
        "starter_code": """def make_discount_calculator(discount_percent):
    # Оголосіть та поверніть внутрішню функцію apply_discount
    pass
""",
        "test_code": """assert 'make_discount_calculator' in locals(), "Створіть make_discount_calculator"
calc_10 = make_discount_calculator(10.0)
assert callable(calc_10), "make_discount_calculator має повертати функцію"
assert calc_10(100.0) == 90.0, f"Очікувалося 90.0, отримано {calc_10(100.0)}"
calc_25 = make_discount_calculator(25.0)
assert calc_25(200.0) == 150.0, f"Очікувалося 150.0, отримано {calc_25(200.0)}"
""",
        "solution_code": """def make_discount_calculator(discount_percent):
    def apply_discount(original_price):
        discount_amount = original_price * (discount_percent / 100)
        return round(original_price - discount_amount, 2)
    return apply_discount
""",
        "solution_explanation": "Замикання «запам'ятовує» аргумент discount_percent у своєму лексичному оточенні, створюючи спеціалізований калькулятор.",
        "hints": [
            {"level": 1, "content": "Оголосіть def apply_discount(original_price): всередині make_discount_calculator та поверніть її: return apply_discount."},
            {"level": 2, "content": "def apply_discount(original_price): return round(original_price * (1 - discount_percent / 100), 2)"}
        ]
    },

    # --- LESSON 12: Декоратори та генератори ---
    {
        "id": "py-task-retry-decorator",
        "title": "Декоратор повторних спроб (Retry) для мережевих викликів",
        "target_lesson_id": "lesson-python-core-12",
        "brief": """Створіть параметризований декоратор retry_on_exception для автоматичного перезапуску ненадійних мережевих функцій.

Вимоги:
1. Декоратор retry_on_exception приймає:
   - max_retries (int, за замовчуванням 3): максимальна кількість спроб.
   - expected_exception (клас винятку, за замовчуванням Exception).
2. Декоратор повинен зберігати ім'я та документацію вихідної функції за допомогою functools.wraps.
3. Логіка роботи обгортки:
   - У циклі викликає оригінальну функцію.
   - Якщо виникає виняток типу expected_exception і кількість спроб ще не вичерпана, операція повторюється.
   - Якщо помилка повторюється і ліміт max_retries досягнуто, виняток повторно піднімається назовні через raise.""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "Декоратор успішно повертає результат, якщо функція спрацювала з другої спроби",
            "Піднімає виняток, якщо всі max_retries спроби завершилися збоєм",
            "Зберігає метадані вихідної функції за допомогою @wraps"
        ],
        "starter_code": """import functools

def retry_on_exception(max_retries=3, expected_exception=Exception):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            pass
        return wrapper
    return decorator
""",
        "test_code": """assert 'retry_on_exception' in locals(), "Створіть retry_on_exception"

# Тест: функція успішна з 2-ї спроби
attempts = 0
@retry_on_exception(max_retries=3, expected_exception=ValueError)
def flaky_call():
    global attempts
    attempts += 1
    if attempts < 2:
        raise ValueError("Temporary failure")
    return "OK"

assert flaky_call() == "OK"
assert attempts == 2
""",
        "solution_code": """import functools

def retry_on_exception(max_retries=3, expected_exception=Exception):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            last_err = None
            for attempt in range(max_retries):
                try:
                    return func(*args, **kwargs)
                except expected_exception as err:
                    last_err = err
            raise last_err
        return wrapper
    return decorator
""",
        "solution_explanation": "Патерн декоратора з трьома рівнями вкладеності: параметри -> функція -> обгортка з functools.wraps, що захищає від транзитних збоїв мережі.",
        "hints": [
            {"level": 1, "content": "У wrapper запустіть цикл for attempt in range(max_retries): try: return func(*args, **kwargs) except expected_exception: ..."},
            {"level": 2, "content": "Якщо цикл закінчився без успіху, підніміть збережену помилку: raise last_err"}
        ]
    },
    {
        "id": "py-task-call-counter-decorator",
        "title": "Декоратор підрахунку кількості викликів функції",
        "target_lesson_id": "lesson-python-core-12",
        "brief": """Створіть декоратор count_calls для профілювання частоти викликів функції.

Вимоги:
1. Приймає функцію func.
2. Зберігає метадані вихідної функції за допомогою functools.wraps.
3. Додає до обгортки атрибут calls_count, який спочатку дорівнює 0.
4. При кожному виклику обгортки значення wrapper.calls_count збільшується на 1, після чого виконується оригінальна функція і повертається її результат.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Декорована функція має атрибут calls_count",
            "calls_count збільшується при кожному виклику",
            "Результат роботи оригінальної функції повертається без змін"
        ],
        "starter_code": """import functools

def count_calls(func):
    pass
""",
        "test_code": """assert 'count_calls' in locals(), "Створіть count_calls"

@count_calls
def add(a, b):
    return a + b

assert hasattr(add, "calls_count"), "Функція повинна мати атрибут calls_count"
assert add.calls_count == 0
assert add(2, 3) == 5
assert add.calls_count == 1
assert add(10, 20) == 30
assert add.calls_count == 2
""",
        "solution_code": """import functools

def count_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        wrapper.calls_count += 1
        return func(*args, **kwargs)
    wrapper.calls_count = 0
    return wrapper
""",
        "solution_explanation": "Функції в Python є об'єктами першого класу, тому їм можна призначати кастомні атрибути (wrapper.calls_count) для накопичення стану.",
        "hints": [
            {"level": 1, "content": "Ініціалізуйте wrapper.calls_count = 0 перед return wrapper. Всередині wrapper збільшуйте лічильник."},
            {"level": 2, "content": "def wrapper(*args, **kwargs): wrapper.calls_count += 1; return func(*args, **kwargs); wrapper.calls_count = 0; return wrapper"}
        ]
    },
    {
        "id": "py-task-chunk-generator",
        "title": "Генератор порційної обробки великих масивів даних",
        "target_lesson_id": "lesson-python-core-12",
        "brief": """Створіть функцію-генератор chunk_generator для пакетної обробки даних з пам'яттєвою ефективністю.

Вимоги:
1. Приймає параметри:
   - items (послідовність або список).
   - chunk_size (int): максимальний розмір однієї пачки.
2. Використовує ключове слово yield для почергової видачі шматочків списку довжиною до chunk_size.
3. Генератор не повинен створювати повний список усіх пачок у пам'яті одночасно.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "chunk_generator повертає об'єкт генератора (generator object)",
            "Для списку з 7 елементів та chunk_size=3 видає шматки довжиною 3, 3, 1",
            "Коректно працює з функцією next() та в циклі for"
        ],
        "starter_code": """def chunk_generator(items, chunk_size):
    # Використайте цикл for i in range(0, len(items), chunk_size): з оператором yield
    pass
""",
        "test_code": """assert 'chunk_generator' in locals(), "Створіть chunk_generator"
items = [1, 2, 3, 4, 5, 6, 7]
gen = chunk_generator(items, 3)
chunks = list(gen)
assert chunks == [[1, 2, 3], [4, 5, 6], [7]], f"Отримано: {chunks}"
""",
        "solution_code": """def chunk_generator(items, chunk_size):
    for i in range(0, len(items), chunk_size):
        yield items[i:i + chunk_size]
""",
        "solution_explanation": "Оператор yield повертає поточний зріз списку і призупиняє виконання функції до запиту наступного елемента.",
        "hints": [
            {"level": 1, "content": "Використайте range з кроком chunk_size: range(0, len(items), chunk_size) та зріз items[i:i + chunk_size]."},
            {"level": 2, "content": "for i in range(0, len(items), chunk_size): yield items[i:i + chunk_size]"}
        ]
    },

    # --- LESSON 13: ООП (Частина 1): Класи, екземпляри та інкапсуляція ---
    {
        "id": "py-task-bank-account",
        "title": "Банківський рахунок з інкапсуляцією та аудит-трейлом",
        "target_lesson_id": "lesson-python-core-13",
        "brief": """Створіть клас BankAccount з інкапсуляцією балансу та фіксацією історії транзакцій.

Вимоги:
1. Конструктор __init__(self, owner: str, initial_balance: float = 0.0):
   - Зберігає власника owner.
   - Захищений атрибут _balance ініціалізується значенням initial_balance (не менше 0.0).
   - Приватний список _transactions для запису операцій.
2. Методи:
   - deposit(amount: float) -> bool: поповнює баланс, якщо amount > 0, додає запис у _transactions f"DEPOSIT: +{amount}" і повертає True. Інакше повертає False.
   - withdraw(amount: float) -> bool: списує кошти, якщо amount > 0 та баланс достатній (_balance >= amount), додає запис f"WITHDRAW: -{amount}" і повертає True. Інакше повертає False.
   - get_balance() -> float: повертає поточний баланс.
   - get_transaction_history() -> list: повертає копію списку транзакцій.""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "Баланс не можна змінювати напряму (використовуються методи deposit/withdraw)",
            "withdraw не дозволяє списати більше, ніж є на рахунку",
            "deposit ігнорує від'ємні суми",
            "get_transaction_history повертає список зафіксованих дій"
        ],
        "starter_code": """class BankAccount:
    def __init__(self, owner: str, initial_balance: float = 0.0):
        pass

    def deposit(self, amount: float) -> bool:
        pass

    def withdraw(self, amount: float) -> bool:
        pass

    def get_balance(self) -> float:
        pass

    def get_transaction_history(self) -> list:
        pass
""",
        "test_code": """assert 'BankAccount' in locals(), "Створіть клас BankAccount"
acc = BankAccount("Alex", 100.0)
assert acc.get_balance() == 100.0
assert acc.deposit(50.0) is True
assert acc.get_balance() == 150.0
assert acc.withdraw(200.0) is False
assert acc.get_balance() == 150.0
assert acc.withdraw(70.0) is True
assert acc.get_balance() == 80.0
history = acc.get_transaction_history()
assert history == ["DEPOSIT: +50.0", "WITHDRAW: -70.0"], f"Отримано: {history}"
""",
        "solution_code": """class BankAccount:
    def __init__(self, owner: str, initial_balance: float = 0.0):
        self.owner = owner
        self._balance = max(0.0, float(initial_balance))
        self._transactions = []

    def deposit(self, amount: float) -> bool:
        if amount > 0:
            self._balance += amount
            self._transactions.append(f"DEPOSIT: +{amount}")
            return True
        return False

    def withdraw(self, amount: float) -> bool:
        if 0 < amount <= self._balance:
            self._balance -= amount
            self._transactions.append(f"WITHDRAW: -{amount}")
            return True
        return False

    def get_balance(self) -> float:
        return self._balance

    def get_transaction_history(self) -> list:
        return list(self._transactions)
""",
        "solution_explanation": "Інкапсуляція захищає _balance від невалідних змін ззовні, а методи deposit та withdraw забезпечують бізнес-правила фінансових операцій.",
        "hints": [
            {"level": 1, "content": "Зберігайте баланс у self._balance. Перевіряйте amount > 0 перед операціями."},
            {"level": 2, "content": "В withdraw перевірте: if 0 < amount <= self._balance: self._balance -= amount ... return True"}
        ]
    },
    {
        "id": "py-task-user-account",
        "title": "Клас облікового запису користувача з інкапсуляцією пароля",
        "target_lesson_id": "lesson-python-core-13",
        "brief": """Створіть клас UserAccount для автентифікації користувачів.

Вимоги:
1. Конструктор __init__(self, username: str, email: str, password_hash: str):
   - Зберігає username та email у публічних атрибутах.
   - Зберігає парольний хеш у приватному атрибуті __password_hash.
2. Метод verify_password(self, incoming_hash: str) -> bool:
   - Порівнює вхідний хеш із приватним атрибутом __password_hash та повертає True у разі співпадіння, інакше False.
3. Класний метод create_guest(cls) -> UserAccount:
   - Створює гостьового користувача з username='guest', email='guest@domain.local' та порожнім паролем ''.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Приватний атрибут __password_hash не доступний напряму без name mangling",
            "verify_password повертає True лише при точному збігу хешів",
            "create_guest успішно повертає екземпляр класу"
        ],
        "starter_code": """class UserAccount:
    def __init__(self, username: str, email: str, password_hash: str):
        pass

    def verify_password(self, incoming_hash: str) -> bool:
        pass

    @classmethod
    def create_guest(cls):
        pass
""",
        "test_code": """assert 'UserAccount' in locals(), "Створіть клас UserAccount"
user = UserAccount("daniil", "daniil@test.ua", "hash_secret_123")
assert user.username == "daniil"
assert user.verify_password("hash_secret_123") is True
assert user.verify_password("wrong") is False
guest = UserAccount.create_guest()
assert guest.username == "guest"
assert guest.email == "guest@domain.local"
""",
        "solution_code": """class UserAccount:
    def __init__(self, username: str, email: str, password_hash: str):
        self.username = username
        self.email = email
        self.__password_hash = password_hash

    def verify_password(self, incoming_hash: str) -> bool:
        return self.__password_hash == incoming_hash

    @classmethod
    def create_guest(cls):
        return cls("guest", "guest@domain.local", "")
""",
        "solution_explanation": "Подвійне підкреслення __password_hash активує механізм Name Mangling у Python, запобігаючи випадковому доступу до конфіденційних даних.",
        "hints": [
            {"level": 1, "content": "Використовуйте self.__password_hash. Для класного методу застосуйте декоратор @classmethod."},
            {"level": 2, "content": "@classmethod def create_guest(cls): return cls('guest', 'guest@domain.local', '')"}
        ]
    },
    {
        "id": "py-task-cart-class",
        "title": "Клас торгового кошика з управлінням позиціями",
        "target_lesson_id": "lesson-python-core-13",
        "brief": """Створіть клас ShoppingCart для зберігання та підрахунку вартості товарів у кошику.

Вимоги:
1. Конструктор __init__(self):
   - Ініціалізує порожній словник self.items (назва товару -> словник {'price': float, 'qty': int}).
2. Методи:
   - add_item(name: str, price: float, qty: int = 1): додає товар або збільшує кількість qty, якщо товар уже є в кошику.
   - remove_item(name: str): видаляє товар із кошика, якщо він присутній.
   - get_total_price() -> float: повертає загальну вартість усіх товарів (сума price * qty), округлену до 2 знаків.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "add_item коректно збільшує кількість існуючого товару",
            "remove_item видаляє товар без виникнення помилок, якщо ключ відсутній",
            "get_total_price повертає точну суму вартості"
        ],
        "starter_code": """class ShoppingCart:
    def __init__(self):
        pass

    def add_item(self, name: str, price: float, qty: int = 1):
        pass

    def remove_item(self, name: str):
        pass

    def get_total_price(self) -> float:
        pass
""",
        "test_code": """assert 'ShoppingCart' in locals(), "Створіть клас ShoppingCart"
cart = ShoppingCart()
cart.add_item("Keyboard", 1500.0, 1)
cart.add_item("Mouse", 800.0, 2)
assert cart.get_total_price() == 3100.0
cart.add_item("Keyboard", 1500.0, 1)
assert cart.get_total_price() == 4600.0
cart.remove_item("Mouse")
assert cart.get_total_price() == 3000.0
""",
        "solution_code": """class ShoppingCart:
    def __init__(self):
        self.items = {}

    def add_item(self, name: str, price: float, qty: int = 1):
        if name in self.items:
            self.items[name]["qty"] += qty
        else:
            self.items[name] = {"price": float(price), "qty": int(qty)}

    def remove_item(self, name: str):
        self.items.pop(name, None)

    def get_total_price(self) -> float:
        total = sum(data["price"] * data["qty"] for data in self.items.values())
        return round(total, 2)
""",
        "solution_explanation": "Словник self.items забезпечує швидкий доступ O(1) за назвою товару, а метод .pop(name, None) безпечно видаляє позиції.",
        "hints": [
            {"level": 1, "content": "Використовуйте словник self.items = {}. Метод .pop(name, None) безпечно видалить ключ без KeyError."},
            {"level": 2, "content": "total = sum(d['price'] * d['qty'] for d in self.items.values()); return round(total, 2)"}
        ]
    },

    # --- LESSON 14: ООП (Частина 2): Успадкування, поліморфізм, супер ---
    {
        "id": "task-python-core-14",
        "title": "Ієрархія сповіщень: наслідування, super() та поліморфізм",
        "target_lesson_id": "lesson-python-core-14",
        "brief": """Створіть поліморфну систему відправки повідомлень у бекенді.

Вимоги:
1. Базовий клас BaseNotifier:
   - Конструктор __init__(self, recipient: str): зберігає self.recipient.
   - Метод send(self, message: str) -> str: базовий метод, повертає f"SENT to {self.recipient}: {message}".
2. Похідний клас EmailNotifier(BaseNotifier):
   - Конструктор __init__(self, recipient: str, subject: str): викликає super().__init__(recipient) та зберігає self.subject.
   - Перевизначає метод send(self, message: str) -> str: формує текст f"EMAIL to {self.recipient} [{self.subject}]: {message}".
3. Похідний клас TelegramNotifier(BaseNotifier):
   - Конструктор __init__(self, recipient: str, chat_id: int): викликає super().__init__(recipient) та зберігає self.chat_id.
   - Перевизначає метод send(self, message: str) -> str: формує f"TELEGRAM to chat {self.chat_id} (@{self.recipient}): {message}".
4. Поліморфна функція notify_all(notifiers: list, message: str) -> list[str]:
   - Приймає список нотифікаторів будь-яких типів і повертає список результатів їх викликів send(message).""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "EmailNotifier та TelegramNotifier наслідують BaseNotifier",
            "Обидва дочірні класи викликають super().__init__(recipient)",
            "Метод send реалізовано поліморфно в кожному класі",
            "notify_all повертає список статусів відправки"
        ],
        "starter_code": """class BaseNotifier:
    def __init__(self, recipient: str):
        pass

    def send(self, message: str) -> str:
        pass

class EmailNotifier(BaseNotifier):
    def __init__(self, recipient: str, subject: str):
        pass

    def send(self, message: str) -> str:
        pass

class TelegramNotifier(BaseNotifier):
    def __init__(self, recipient: str, chat_id: int):
        pass

    def send(self, message: str) -> str:
        pass

def notify_all(notifiers: list, message: str) -> list:
    pass
""",
        "test_code": """assert 'BaseNotifier' in locals(), "Створіть BaseNotifier"
assert 'EmailNotifier' in locals(), "Створіть EmailNotifier"
assert 'TelegramNotifier' in locals(), "Створіть TelegramNotifier"
assert 'notify_all' in locals(), "Створіть notify_all"

em = EmailNotifier("user@mail.com", "Security Alert")
tg = TelegramNotifier("alex_dev", 987654)

assert issubclass(EmailNotifier, BaseNotifier)
assert issubclass(TelegramNotifier, BaseNotifier)

results = notify_all([em, tg], "Server reboot")
assert results == [
    "EMAIL to user@mail.com [Security Alert]: Server reboot",
    "TELEGRAM to chat 987654 (@alex_dev): Server reboot"
], f"Отримано: {results}"
""",
        "solution_code": """class BaseNotifier:
    def __init__(self, recipient: str):
        self.recipient = recipient

    def send(self, message: str) -> str:
        return f"SENT to {self.recipient}: {message}"

class EmailNotifier(BaseNotifier):
    def __init__(self, recipient: str, subject: str):
        super().__init__(recipient)
        self.subject = subject

    def send(self, message: str) -> str:
        return f"EMAIL to {self.recipient} [{self.subject}]: {message}"

class TelegramNotifier(BaseNotifier):
    def __init__(self, recipient: str, chat_id: int):
        super().__init__(recipient)
        self.chat_id = chat_id

    def send(self, message: str) -> str:
        return f"TELEGRAM to chat {self.chat_id} (@{self.recipient}): {message}"

def notify_all(notifiers: list, message: str) -> list:
    return [n.send(message) for n in notifiers]
""",
        "solution_explanation": "Поліморфізм дозволяє функції notify_all викликати .send() у будь-якого нотифікатора без перевірки його конкретного типу (Duck Typing).",
        "hints": [
            {"level": 1, "content": "Викликайте super().__init__(recipient) у конструкторах дочірніх класів."},
            {"level": 2, "content": "def notify_all(notifiers: list, message: str) -> list: return [n.send(message) for n in notifiers]"}
        ]
    },
    {
        "id": "py-task-payment-hierarchy",
        "title": "Поліморфна система обробки платежів через абстрактний базовий клас",
        "target_lesson_id": "lesson-python-core-14",
        "brief": """Створіть ієрархію обробки платежів з абстрактним інтерфейсом за допомогою модуля abc.

Вимоги:
1. Абстрактний клас BasePaymentGateway(ABC):
   - Має абстрактний метод @abstractmethod process_payment(self, amount: float) -> dict.
2. Клас CardPaymentGateway(BasePaymentGateway):
   - Реалізує process_payment(amount): повертає dict:
     {"gateway": "CARD", "amount": amount, "fee": round(amount * 0.025, 2), "status": "APPROVED"}
3. Клас CryptoPaymentGateway(BasePaymentGateway):
   - Реалізує process_payment(amount): повертає dict:
     {"gateway": "CRYPTO", "amount": amount, "fee": 1.0, "status": "APPROVED"}
4. Спроба створити екземпляр BasePaymentGateway() напряму повинна викликати TypeError.""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "BasePaymentGateway наслідує ABC і має @abstractmethod",
            "Неможливо створити екземпляр BasePaymentGateway",
            "Обидва конкретні шлюзи коректно рахують fee та повертають статус"
        ],
        "starter_code": """from abc import ABC, abstractmethod

class BasePaymentGateway(ABC):
    @abstractmethod
    def process_payment(self, amount: float) -> dict:
        pass

class CardPaymentGateway(BasePaymentGateway):
    pass

class CryptoPaymentGateway(BasePaymentGateway):
    pass
""",
        "test_code": """assert 'BasePaymentGateway' in locals()
assert 'CardPaymentGateway' in locals()
assert 'CryptoPaymentGateway' in locals()

card_gw = CardPaymentGateway()
card_res = card_gw.process_payment(200.0)
assert card_res == {"gateway": "CARD", "amount": 200.0, "fee": 5.0, "status": "APPROVED"}

crypto_gw = CryptoPaymentGateway()
crypto_res = crypto_gw.process_payment(200.0)
assert crypto_res == {"gateway": "CRYPTO", "amount": 200.0, "fee": 1.0, "status": "APPROVED"}
""",
        "solution_code": """from abc import ABC, abstractmethod

class BasePaymentGateway(ABC):
    @abstractmethod
    def process_payment(self, amount: float) -> dict:
        pass

class CardPaymentGateway(BasePaymentGateway):
    def process_payment(self, amount: float) -> dict:
        return {
            "gateway": "CARD",
            "amount": amount,
            "fee": round(amount * 0.025, 2),
            "status": "APPROVED"
        }

class CryptoPaymentGateway(BasePaymentGateway):
    def process_payment(self, amount: float) -> dict:
        return {
            "gateway": "CRYPTO",
            "amount": amount,
            "fee": 1.0,
            "status": "APPROVED"
        }
""",
        "solution_explanation": "Абстрактні класи ABC гарантують суворе дотримання контракту інтерфейсу всіма підкласами.",
        "hints": [
            {"level": 1, "content": "У дочірніх класах реалізуйте метод def process_payment(self, amount: float) -> dict:."},
            {"level": 2, "content": "fee для картки: round(amount * 0.025, 2); fee для крипто: 1.0"}
        ]
    },
    {
        "id": "py-task-report-exporter",
        "title": "Ієрархія експортерів звітів з викликом super()",
        "target_lesson_id": "lesson-python-core-14",
        "brief": """Створіть ієрархію класів експорту звітів.

Вимоги:
1. Базовий клас BaseReportExporter:
   - Конструктор __init__(self, report_id: str, title: str): зберігає параметри.
   - Метод get_meta(self) -> dict: повертає {"id": self.report_id, "title": self.title}.
2. Дочірній клас JsonReportExporter(BaseReportExporter):
   - Конструктор __init__(self, report_id: str, title: str, schema_version: str): викликає super().__init__(report_id, title) та зберігає self.schema_version.
   - Метод get_meta(self) -> dict: викликає super().get_meta() та розширює отриманий словник ключем "schema_version": self.schema_version.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "JsonReportExporter наслідує BaseReportExporter",
            "JsonReportExporter викликає super().__init__ та super().get_meta()",
            "get_meta повертає повний словник із трьома полями"
        ],
        "starter_code": """class BaseReportExporter:
    def __init__(self, report_id: str, title: str):
        pass

    def get_meta(self) -> dict:
        pass

class JsonReportExporter(BaseReportExporter):
    def __init__(self, report_id: str, title: str, schema_version: str):
        pass

    def get_meta(self) -> dict:
        pass
""",
        "test_code": """assert 'BaseReportExporter' in locals()
assert 'JsonReportExporter' in locals()

exp = JsonReportExporter("REP-01", "Monthly Financials", "v2.1")
meta = exp.get_meta()
assert meta == {
    "id": "REP-01",
    "title": "Monthly Financials",
    "schema_version": "v2.1"
}, f"Отримано: {meta}"
""",
        "solution_code": """class BaseReportExporter:
    def __init__(self, report_id: str, title: str):
        self.report_id = report_id
        self.title = title

    def get_meta(self) -> dict:
        return {"id": self.report_id, "title": self.title}

class JsonReportExporter(BaseReportExporter):
    def __init__(self, report_id: str, title: str, schema_version: str):
        super().__init__(report_id, title)
        self.schema_version = schema_version

    def get_meta(self) -> dict:
        base_meta = super().get_meta()
        base_meta["schema_version"] = self.schema_version
        return base_meta
""",
        "solution_explanation": "Виклик super().get_meta() повторно використовує логіку базового класу, доповнюючи її специфічними для формату даними.",
        "hints": [
            {"level": 1, "content": "Використовуйте super().__init__(report_id, title) та super().get_meta()."},
            {"level": 2, "content": "base_meta = super().get_meta(); base_meta['schema_version'] = self.schema_version; return base_meta"}
        ]
    },

    # --- LESSON 15: ООП (Частина 3): Магічні методи, @property та датакласи ---
    {
        "id": "task-python-core-15",
        "title": "Замовлення в інтернет-магазині: магічні методи, @property та repr",
        "target_lesson_id": "lesson-python-core-15",
        "brief": """Створіть клас OrderItem із валідацією через @property та підтримкою магічних методів представлення.

Вимоги:
1. Клас OrderItem:
   - Конструктор __init__(self, item_name: str, price: float, quantity: int = 1).
   - Властивість @property price та setter: ціна не може бути від'ємною (якщо < 0, викликати raise ValueError("Price cannot be negative")).
   - Властивість @property quantity та setter: кількість повинна бути строго більше 0 (якщо <= 0, викликати raise ValueError("Quantity must be positive")).
   - Обчислювальна властивість @property total_cost -> float: повертає price * quantity (лише getter, без сеттера).
   - Магічний метод __str__(self): повертає рядок f"{self.item_name} x {self.quantity} (${self.total_cost:.2f})".
   - Магічний метод __repr__(self): повертає f"OrderItem('{self.item_name}', {self.price}, {self.quantity})".
   - Магічний метод __eq__(self, other): повертає True, якщо співпадають назва, ціна та кількість.""",
        "task_kind": "code",
        "estimated_minutes": 35,
        "acceptance_criteria": [
            "price та quantity захищені валідацією через @property та @setter",
            "total_cost обчислюється динамічно",
            "Методи __str__, __repr__ та __eq__ реалізовані коректно"
        ],
        "starter_code": """class OrderItem:
    def __init__(self, item_name: str, price: float, quantity: int = 1):
        self.item_name = item_name
        self.price = price
        self.quantity = quantity

    # Реалізуйте @property та @price.setter
    # Реалізуйте @property та @quantity.setter
    # Реалізуйте @property total_cost
    # Реалізуйте __str__, __repr__, __eq__
""",
        "test_code": """assert 'OrderItem' in locals(), "Створіть клас OrderItem"
item1 = OrderItem("Mechanical Keyboard", 120.0, 2)
assert item1.total_cost == 240.0
assert str(item1) == "Mechanical Keyboard x 2 ($240.00)"
assert repr(item1) == "OrderItem('Mechanical Keyboard', 120.0, 2)"
item2 = OrderItem("Mechanical Keyboard", 120.0, 2)
assert item1 == item2

try:
    item1.price = -10.0
    assert False, "Повинен піднятися ValueError при від'ємній ціні"
except ValueError:
    pass
""",
        "solution_code": """class OrderItem:
    def __init__(self, item_name: str, price: float, quantity: int = 1):
        self.item_name = item_name
        self.price = price
        self.quantity = quantity

    @property
    def price(self) -> float:
        return self._price

    @price.setter
    def price(self, val: float):
        if val < 0:
            raise ValueError("Price cannot be negative")
        self._price = float(val)

    @property
    def quantity(self) -> int:
        return self._quantity

    @quantity.setter
    def quantity(self, val: int):
        if val <= 0:
            raise ValueError("Quantity must be positive")
        self._quantity = int(val)

    @property
    def total_cost(self) -> float:
        return self._price * self._quantity

    def __str__(self) -> str:
        return f"{self.item_name} x {self.quantity} (${self.total_cost:.2f})"

    def __repr__(self) -> str:
        return f"OrderItem('{self.item_name}', {self.price}, {self.quantity})"

    def __eq__(self, other) -> bool:
        if not isinstance(other, OrderItem):
            return False
        return (self.item_name == other.item_name and 
                self.price == other.price and 
                self.quantity == other.quantity)
""",
        "solution_explanation": "Декоратори @property перетворюють методи на керовані атрибути з перевіркою інваріантів, а дандер-методи (__str__, __repr__, __eq__) інтегрують клас із синтаксисом Python.",
        "hints": [
            {"level": 1, "content": "Зберігайте дані у внутрішніх атрибутах self._price та self._quantity."},
            {"level": 2, "content": "У __eq__ перевірте: isinstance(other, OrderItem) та порівняйте назву, ціну і кількість."}
        ]
    },
    {
        "id": "py-task-money-vo",
        "title": "Незмінний Value Object грошової суми з операціями додавання та рівності",
        "target_lesson_id": "lesson-python-core-15",
        "brief": """Створіть клас Money, що представляє патерн проектування Value Object.

Вимоги:
1. Конструктор __init__(self, amount: float, currency: str):
   - Зберігає _amount (округлений до 2 знаків) та _currency (у верхньому регістрі).
2. Властивості лише для читання:
   - @property amount -> float
   - @property currency -> str
3. Магічні методи:
   - __add__(self, other): якщо валюти self.currency та other.currency співпадають, повертає новий екземпляр Money із сумою amount. Якщо валюти відрізняються, викликає ValueError("Currency mismatch").
   - __eq__(self, other): повертає True, якщо співпадають і сума, і валюта.
   - __repr__(self): повертає f"Money({self.amount}, '{self.currency}')".""",
        "task_kind": "code",
        "estimated_minutes": 30,
        "acceptance_criteria": [
            "amount та currency є read-only властивостями",
            "__add__ коректно додає гроші однієї валюти та викидає ValueError при невідповідності",
            "__eq__ перевіряє рівність значень"
        ],
        "starter_code": """class Money:
    def __init__(self, amount: float, currency: str):
        pass

    # Реалізуйте @property amount, currency
    # Реалізуйте __add__, __eq__, __repr__
""",
        "test_code": """assert 'Money' in locals(), "Створіть Money"
m1 = Money(150.50, "UAH")
m2 = Money(49.50, "UAH")
m3 = m1 + m2
assert m3.amount == 200.0
assert m3.currency == "UAH"
assert m3 == Money(200.0, "UAH")

try:
    m_usd = Money(10.0, "USD")
    _ = m1 + m_usd
    assert False, "Очікувався ValueError при різних валютах"
except ValueError:
    pass
""",
        "solution_code": """class Money:
    def __init__(self, amount: float, currency: str):
        self._amount = round(float(amount), 2)
        self._currency = str(currency).upper().strip()

    @property
    def amount(self) -> float:
        return self._amount

    @property
    def currency(self) -> str:
        return self._currency

    def __add__(self, other: "Money") -> "Money":
        if not isinstance(other, Money) or self.currency != other.currency:
            raise ValueError("Currency mismatch")
        return Money(self.amount + other.amount, self.currency)

    def __eq__(self, other) -> bool:
        if not isinstance(other, Money):
            return False
        return self.amount == other.amount and self.currency == other.currency

    def __repr__(self) -> str:
        return f"Money({self.amount}, '{self.currency}')"
""",
        "solution_explanation": "Value Object Money інкапсулює валюту та значення, гарантуючи фінансову точність та неможливість помилкового додавання доларів до гривень.",
        "hints": [
            {"level": 1, "content": "У __add__ перевірте: if self.currency != other.currency: raise ValueError('Currency mismatch')."},
            {"level": 2, "content": "Повертайте новий екземпляр Money: return Money(self.amount + other.amount, self.currency)"}
        ]
    },
    {
        "id": "py-task-validated-user",
        "title": "Модель профілю користувача з валідацією через @property",
        "target_lesson_id": "lesson-python-core-15",
        "brief": """Створіть клас UserProfile із валідацією полів через дескрипторні властивості @property.

Вимоги:
1. Конструктор __init__(self, email: str, age: int).
2. Властивість email:
   - У сеттері перевіряє наявність символу '@' та довжину не менше 5 символів. У разі невідповідності піднімає ValueError("Invalid email").
   - Зберігає значення у нижньому регістрі та без пробілів по краях у _email.
3. Властивість age:
   - У сеттері перевіряє, що вік є числом у діапазоні від 14 до 120 включно. Інакше піднімає ValueError("Age must be between 14 and 120").
   - Зберігає в _age.""",
        "task_kind": "code",
        "estimated_minutes": 25,
        "acceptance_criteria": [
            "Невалідний email викликає ValueError",
            "Вік менше 14 або більше 120 викликає ValueError",
            "Валідні дані успішно зберігаються"
        ],
        "starter_code": """class UserProfile:
    def __init__(self, email: str, age: int):
        self.email = email
        self.age = age

    # Реалізуйте @property та @setter для email і age
""",
        "test_code": """assert 'UserProfile' in locals(), "Створіть UserProfile"
u = UserProfile("  Alex@Domain.UA ", 25)
assert u.email == "alex@domain.ua"
assert u.age == 25

try:
    u.age = 10
    assert False, "Повинен бути ValueError"
except ValueError:
    pass

try:
    u.email = "no_at_sign"
    assert False, "Повинен бути ValueError"
except ValueError:
    pass
""",
        "solution_code": """class UserProfile:
    def __init__(self, email: str, age: int):
        self.email = email
        self.age = age

    @property
    def email(self) -> str:
        return self._email

    @email.setter
    def email(self, val: str):
        cleaned = str(val).strip().lower()
        if "@" not in cleaned or len(cleaned) < 5:
            raise ValueError("Invalid email")
        self._email = cleaned

    @property
    def age(self) -> int:
        return self._age

    @age.setter
    def age(self, val: int):
        val_int = int(val)
        if not (14 <= val_int <= 120):
            raise ValueError("Age must be between 14 and 120")
        self._age = val_int
""",
        "solution_explanation": "Ініціалізація self.email = email викликає сеттер вже при створенні об'єкта, що забезпечує валідність з моменту інстанціювання.",
        "hints": [
            {"level": 1, "content": "У конструкторі звертайтеся до self.email = email, щоб валідація спрацювала при створенні екземпляра."},
            {"level": 2, "content": "if '@' not in cleaned or len(cleaned) < 5: raise ValueError('Invalid email')"}
        ]
    }
]

print(f"Loaded {len(TASKS_L11_L15)} tasks for L11..L15.")
