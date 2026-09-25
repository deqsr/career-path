"""
Lessons 13 to 19 for Python Core:
13. OOP Part 1: Classes, instances, __init__, self, class vs instance attributes, @classmethod, @staticmethod, encapsulation.
14. OOP Part 2: Inheritance, super(), method overriding, polymorphism, abstract classes (abc.ABC, @abstractmethod).
15. OOP Part 3: Magic methods (__str__, __repr__, __eq__), @property & @setter, @dataclass for DTOs, __slots__ memory optimization.
16. Debugging, Tracebacks & Logging: Reading tracebacks, print vs logging, logging module levels, structured logging, logger.exception().
17. Clean code, PEP 8 & Static Typing: PEP 8 guidelines, docstrings, Type Hints in Python 3.10+ (| union, generics).
18. Architectural Decomposition: Structural Pattern Matching (match / case), patterns, guards.
19. Mental Models for Production: First principles, inversion, architectural trade-offs, Fermi estimation for backend capacity.

Zero emojis. All microtasks follow: Context -> Дано: -> Завдання:
"""

LESSONS_13_19 = [
    {
        "id": "lesson-python-core-13",
        "node_id": "python-core",
        "title": "Об'єктно-орієнтоване програмування (Частина 1): Класи, екземпляри та інкапсуляція",
        "outcome": "Опануєте основи ООП, концепцію класу як креслення та екземпляра як об'єкта, конструктор __init__, ключовий параметр self, різницю між атрибутами екземпляра та класу, методи @classmethod/@staticmethod та інкапсуляцію за конвенцією PEP 8.",
        "sequence": 13,
        "steps": [
            {
                "title": "Клас як шаблон, конструктор __init__ та параметр self",
                "content": """Об'єктно-орієнтоване програмування (ООП) — це парадигма програмування, де дані та поведінка об'єднуються в єдину сутність — об'єкт.

### Клас та екземпляр
- Клас (class) — це креслення або шаблон, що описує, які атрибути (дані) та методи (функції) матиме створений об'єкт.
- Екземпляр (instance) — це конкретний реальний об'єкт у пам'яті, створений на основі класу.

### Конструктор __init__ та параметр self
Метод `__init__` автоматично викликається інтерпретатором у момент створення нового об'єкта.
Параметр `self` — це обов'язкове посилання на сам конкретний екземпляр об'єкта, через яке прив'язуються атрибути: `self.balance = balance`.""",
                "code_example": """class BankAccount:
    def __init__(self, owner, balance=0.0):
        self.owner = owner
        self.balance = float(balance)

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Сума поповнення має бути більшою за нуль")
        self.balance += amount
        return self.balance

account = BankAccount("Олена", 1000.0)
print(f"Власник: {account.owner}, Початковий баланс: {account.balance}")
account.deposit(500.0)
print("Баланс після поповнення:", account.balance)""",
                "micro_task": {
                    "prompt": """Для сервісу електронної комерції необхідно описати сутність товару за допомогою класу Product. Товар повинен мати назву, ціну та метод розрахунку вартості партії.

Завдання:
1. Оголосіть клас Product.
2. Реалізуйте конструктор __init__(self, name, price), який зберігає атрибути self.name = name та self.price = price.
3. Реалізуйте метод get_total_price(self, quantity), який повертає self.price * quantity.
4. Створіть екземпляр item = Product('SSD 1TB', 80.0).
5. Розрахуйте batch_cost = item.get_total_price(3) та виведіть batch_cost у консоль.""",
                    "starter_code": """# 1. Оголосіть class Product:
# 2. def __init__(self, name, price):
# 3. def get_total_price(self, quantity):
# 4. Створіть item = Product('SSD 1TB', 80.0)
# 5. Обчисліть batch_cost = item.get_total_price(3) та виведіть batch_cost
""",
                    "test_code": """assert 'Product' in locals(), "Оголосіть class Product"
p = Product("Test", 10.0)
assert p.name == "Test"
assert p.price == 10.0
assert p.get_total_price(5) == 50.0
assert 'item' in locals(), "Створіть item"
assert 'batch_cost' in locals(), "Створіть batch_cost"
assert batch_cost == 240.0, f"Очікувалося 240.0, отримано {batch_cost}"
""",
                    "solution_code": """class Product:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    def get_total_price(self, quantity):
        return self.price * quantity

item = Product("SSD 1TB", 80.0)
batch_cost = item.get_total_price(3)
print(batch_cost)
""",
                    "solution_explanation": "Клас Product інкапсулює назву та ціну. Метод get_total_price використовує self.price для обчислення загальної суми.",
                    "acceptance_criteria": [
                        "Оголошено class Product з __init__ та get_total_price",
                        "item.get_total_price(3) повертає 240.0",
                        "Виведено batch_cost у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі напишіть def __init__(self, name, price): self.name = name; self.price = price. Потім def get_total_price(self, quantity): return self.price * quantity."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nclass Product:\n    def __init__(self, name, price):\n        self.name = name\n        self.price = price\n    def get_total_price(self, quantity):\n        return self.price * quantity\nitem = Product('SSD 1TB', 80.0)\nbatch_cost = item.get_total_price(3)\nprint(batch_cost)"
                        }
                    ]
                }
            },
            {
                "title": "Методи класу (@classmethod), статичні методи (@staticmethod) та інкапсуляція",
                "content": """Крім звичайних методів екземпляра (які приймають `self`), у Python є спеціальні типи методів:

### @classmethod та параметр cls
Приймає посилання на сам клас (cls). Часто використовується як альтернативний конструктор (фабричний метод), наприклад, для створення об'єкта з рядка або словника JSON.

### @staticmethod
Звичайна допоміжна функція, яка логічно належить класу, але не потребує доступу ані до `self`, ані до `cls`.

### Інкапсуляція за конвенцією PEP 8
Python не має жорстких модифікаторів доступу (private/public). Замість цього діє конвенція:
- `_protected` (одне підкреслення) — атрибут є внутрішньою деталлю реалізації, зовнішній код не повинен змінювати його напряму.
- `__private` (два підкреслення) — вмикає Name Mangling (атрибут перейменовується в `_ClassName__private` для запобігання конфлікту імен у нащадках).""",
                "code_example": """class DatabaseConnection:
    DEFAULT_PORT = 5432

    def __init__(self, host, port=None):
        self.host = host
        self._port = port or self.DEFAULT_PORT
        self.__is_connected = False

    @classmethod
    def from_url(cls, url):
        # Альтернативний конструктор для парсингу рядка 'db.local:5432'
        parts = url.split(":")
        host = parts[0]
        port = int(parts[1]) if len(parts) > 1 else cls.DEFAULT_PORT
        return cls(host, port)

    @staticmethod
    def is_valid_port(port):
        return 1 <= port <= 65535

conn = DatabaseConnection.from_url("prod-db.internal:5433")
print(f"Підключення: {conn.host}:{conn._port}")
print("Чи валідний порт 8080:", DatabaseConnection.is_valid_port(8080))""",
                "micro_task": {
                    "prompt": """Для сервісу профілів необхідно реалізувати альтернативний конструктор за допомогою @classmethod from_dict(cls, data), який створює об'єкт User з переданого словника.

Завдання:
1. Оголосіть клас User з конструктором __init__(self, user_id, email).
2. Реалізуйте @classmethod from_dict(cls, data), який витягує data['user_id'] та data['email'] і повертає новий екземпляр cls(data['user_id'], data['email']).
3. Дано словник payload = {'user_id': 550, 'email': 'dev@company.ua'}.
4. Створіть користувача usr = User.from_dict(payload).
5. Виведіть usr.user_id та usr.email через кому у консоль.""",
                    "starter_code": """# 1. Оголосіть class User з __init__(self, user_id, email)
# 2. Додайте @classmethod from_dict(cls, data)
# 3. payload = {'user_id': 550, 'email': 'dev@company.ua'}
# 4. Створіть usr = User.from_dict(payload)
# 5. Виведіть usr.user_id та usr.email
""",
                    "test_code": """assert 'User' in locals(), "Оголосіть class User"
payload = {'user_id': 550, 'email': 'dev@company.ua'}
u = User.from_dict(payload)
assert u.user_id == 550
assert u.email == 'dev@company.ua'
assert 'usr' in locals(), "Створіть usr"
assert usr.user_id == 550
""",
                    "solution_code": """class User:
    def __init__(self, user_id, email):
        self.user_id = user_id
        self.email = email

    @classmethod
    def from_dict(cls, data):
        return cls(data["user_id"], data["email"])

payload = {"user_id": 550, "email": "dev@company.ua"}
usr = User.from_dict(payload)
print(usr.user_id, usr.email)
""",
                    "solution_explanation": "@classmethod from_dict приймає посилання на клас cls і повертає новий сконструйований екземпляр.",
                    "acceptance_criteria": [
                        "Реалізовано class User з @classmethod from_dict",
                        "usr.user_id == 550",
                        "usr.email == 'dev@company.ua'",
                        "Виведено значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі напишіть @classmethod def from_dict(cls, data): return cls(data['user_id'], data['email'])."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nclass User:\n    def __init__(self, user_id, email):\n        self.user_id = user_id\n        self.email = email\n    @classmethod\n    def from_dict(cls, data):\n        return cls(data['user_id'], data['email'])\npayload = {'user_id': 550, 'email': 'dev@company.ua'}\nusr = User.from_dict(payload)\nprint(usr.user_id, usr.email)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-14",
        "node_id": "python-core",
        "title": "Об'єктно-орієнтоване програмування (Частина 2): Успадкування, поліморфізм та абстрактні класи",
        "outcome": "Опануєте розширення класів через успадкування, виклик конструктора базового класу через super(), поліморфну поведінку, створення абстрактних інтерфейсів за допомогою модуля abc (ABC, @abstractmethod) та качину типізацію (Duck Typing).",
        "sequence": 14,
        "steps": [
            {
                "title": "Успадкування класів та функція super()",
                "content": """Успадкування дозволяє створити новий клас (нащадок / subclass) на базі існуючого (батьківський / base class). Нащадок автоматично успадковує всі методи та атрибути батьківського класу і може перевизначати або доповнювати їх.

### Функція super()
Функція `super().__init__(...)` передає параметри у конструктор батьківського класу, дозволяючи уникнути дублювання ініціалізації.""",
                "code_example": """class NotificationSender:
    def __init__(self, recipient):
        self.recipient = recipient

    def send(self, message):
        print(f"Відправка базового повідомлення для {self.recipient}: {message}")

class EmailSender(NotificationSender):
    def __init__(self, recipient, sender_email="noreply@domain.ua"):
        # Виклик ініціалізації базового класу
        super().__init__(recipient)
        self.sender_email = sender_email

    def send(self, message):
        print(f"Email від {self.sender_email} до {self.recipient}: {message}")

sender = EmailSender("client@test.com")
sender.send("Ваше замовлення відправлено!")""",
                "micro_task": {
                    "prompt": """Для системи управління співробітниками необхідно створити базовий клас Employee та дочірній клас Developer, який додає мову програмування.

Завдання:
1. Оголосіть клас Employee з конструктором __init__(self, name, salary).
2. Оголосіть клас Developer(Employee), який приймає __init__(self, name, salary, language).
3. Усередині Developer.__init__ викличте super().__init__(name, salary) та збережіть self.language = language.
4. Створіть dev = Developer('Данило', 3000, 'Python').
5. Виведіть dev.name, dev.salary та dev.language через кому у консоль.""",
                    "starter_code": """# 1. Оголосіть class Employee(name, salary)
# 2. Оголосіть class Developer(Employee) з super().__init__
# 3. Створіть dev = Developer('Данило', 3000, 'Python')
# 4. Виведіть dev.name, dev.salary, dev.language
""",
                    "test_code": """assert 'Employee' in locals(), "Оголосіть class Employee"
assert 'Developer' in locals(), "Оголосіть class Developer"
assert issubclass(Developer, Employee), "Developer має успадковувати Employee"
d = Developer("Test", 1000, "Go")
assert d.name == "Test" and d.salary == 1000 and d.language == "Go"
assert 'dev' in locals(), "Створіть dev"
assert dev.salary == 3000
""",
                    "solution_code": """class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

class Developer(Employee):
    def __init__(self, name, salary, language):
        super().__init__(name, salary)
        self.language = language

dev = Developer("Данило", 3000, "Python")
print(dev.name, dev.salary, dev.language)
""",
                    "solution_explanation": "Developer успадковує name та salary від Employee через super().__init__, та додає власний атрибут language.",
                    "acceptance_criteria": [
                        "Developer успадковує Employee",
                        "Викликано super().__init__(name, salary)",
                        "dev.language == 'Python'",
                        "Виведено атрибути у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі Developer напишіть def __init__(self, name, salary, language): super().__init__(name, salary); self.language = language."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nclass Employee:\n    def __init__(self, name, salary):\n        self.name = name\n        self.salary = salary\nclass Developer(Employee):\n    def __init__(self, name, salary, language):\n        super().__init__(name, salary)\n        self.language = language\ndev = Developer('Данило', 3000, 'Python')\nprint(dev.name, dev.salary, dev.language)"
                        }
                    ]
                }
            },
            {
                "title": "Поліморфізм та абстрактні базові класи (abc.ABC)",
                "content": """Поліморфізм — це здатність об'єктів різних класів надавати однаковий інтерфейс (набір методів), дозволяючи зовнішньому коду взаємодіяти з ними уніфіковано без перевірки типу об'єкта.

### Абстрактні базові класи (ABC)
Для проектування суворих архітектурних контрактів у бекенді використовується вбудований модуль `abc`:
- Клас успадковує `abc.ABC`.
- Обов'язкові методи позначаються декоратором `@abc.abstractmethod`.
- Якщо дочірній клас не реалізує всі абстрактні методи, спроба створити екземпляр викличе помилку `TypeError` ще на етапі запуску програми!""",
                "code_example": """import abc

class BasePaymentProvider(abc.ABC):
    @abc.abstractmethod
    def process_payment(self, amount):
        pass

class StripeProvider(BasePaymentProvider):
    def process_payment(self, amount):
        return f"Stripe: успішно списано {amount} USD"

class PayPalProvider(BasePaymentProvider):
    def process_payment(self, amount):
        return f"PayPal: транзакцію на {amount} USD схвалено"

# Поліморфна обробка списку провайдерів
providers = [StripeProvider(), PayPalProvider()]
for p in providers:
    print(p.process_payment(100))""",
                "micro_task": {
                    "prompt": """Для сховища файлів необхідно описати абстрактний інтерфейс BaseStorage та його конкретну реалізацію LocalDiskStorage.

Завдання:
1. Імпортуйте модуль abc.
2. Оголосіть абстрактний клас BaseStorage(abc.ABC) з абстрактним методом @abc.abstractmethod save(self, filename).
3. Оголосіть клас LocalDiskStorage(BaseStorage), який реалізує save(self, filename) і повертає рядок f'Saved {filename} to local disk'.
4. Створіть екземпляр storage = LocalDiskStorage().
5. Викличте msg = storage.save('report.pdf') та виведіть msg у консоль.""",
                    "starter_code": """import abc

# 1. Оголосіть class BaseStorage(abc.ABC) з @abc.abstractmethod save(self, filename)
# 2. Оголосіть class LocalDiskStorage(BaseStorage) з реалізацією save
# 3. Створіть storage = LocalDiskStorage()
# 4. Викличте msg = storage.save('report.pdf') та виведіть msg
""",
                    "test_code": """assert 'BaseStorage' in locals(), "Оголосіть BaseStorage"
assert 'LocalDiskStorage' in locals(), "Оголосіть LocalDiskStorage"
assert issubclass(LocalDiskStorage, BaseStorage)
s = LocalDiskStorage()
assert s.save("test.txt") == "Saved test.txt to local disk"
assert 'msg' in locals(), "Створіть msg"
assert msg == "Saved report.pdf to local disk"
""",
                    "solution_code": """import abc

class BaseStorage(abc.ABC):
    @abc.abstractmethod
    def save(self, filename):
        pass

class LocalDiskStorage(BaseStorage):
    def save(self, filename):
        return f"Saved {filename} to local disk"

storage = LocalDiskStorage()
msg = storage.save("report.pdf")
print(msg)
""",
                    "solution_explanation": "LocalDiskStorage успішно реалізує обов'язковий контракт save(), визначений в абстрактному класі BaseStorage.",
                    "acceptance_criteria": [
                        "BaseStorage успадковує abc.ABC з @abc.abstractmethod",
                        "LocalDiskStorage реалізує save(self, filename)",
                        "msg == 'Saved report.pdf to local disk'",
                        "Виведено msg у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Оголосіть class BaseStorage(abc.ABC): @abc.abstractmethod def save(self, filename): pass, потім class LocalDiskStorage(BaseStorage): def save(self, filename): return f'Saved {filename} to local disk'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nimport abc\nclass BaseStorage(abc.ABC):\n    @abc.abstractmethod\n    def save(self, filename):\n        pass\nclass LocalDiskStorage(BaseStorage):\n    def save(self, filename):\n        return f'Saved {filename} to local disk'\nstorage = LocalDiskStorage()\nmsg = storage.save('report.pdf')\nprint(msg)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-15",
        "node_id": "python-core",
        "title": "Об'єктно-орієнтоване програмування (Частина 3): Магічні методи, @property та датакласи",
        "outcome": "Опануєте магічні методи представлення (__str__, __repr__), порівняння (__eq__), контрольовані властивості за допомогою декораторів @property та @setter, створення сучасних Data Transfer Objects через @dataclass та оптимізацію пам'яті __slots__.",
        "sequence": 15,
        "steps": [
            {
                "title": "Магічні методи представлення (__str__, __repr__) та порівняння (__eq__)",
                "content": """Магічні методи (Dunder methods — Double Underscore) дозволяють налаштувати стандартну поведінку об'єктів Python:

### __str__ проти __repr__
- `__str__(self)` — призначений для кінцевого користувача. Викликається функціями `print(obj)` та `str(obj)`.
- `__repr__(self)` — призначений для розробника та логів. Повинен повертати точний, однозначний опис об'єкта, схожий на код його створення: `ClassName(param=val)`.

### __eq__(self, other)
Метод `__eq__` визначає, як два об'єкти порівнюються через оператор `==`. За замовчуванням об'єкти порівнюються за адресою в пам'яті. Реалізація `__eq__` дозволяє порівнювати їх за вмістом атрибутів.""",
                "code_example": """class Money:
    def __init__(self, amount, currency="UAH"):
        self.amount = float(amount)
        self.currency = currency

    def __str__(self):
        return f"{self.amount:.2f} {self.currency}"

    def __repr__(self):
        return f"Money(amount={self.amount}, currency='{self.currency}')"

    def __eq__(self, other):
        if not isinstance(other, Money):
            return False
        return self.amount == other.amount and self.currency == other.currency

m1 = Money(150, "UAH")
m2 = Money(150, "UAH")
print("Користувацький вивід (str):", m1)
print("Вивід для логів (repr):", repr(m1))
print("Чи рівні суми (eq):", m1 == m2)""",
                "micro_task": {
                    "prompt": """Для системи відстеження користувачів необхідно реалізувати клас UserId з методами __str__ (повертає рядок 'ID:<value>') та __repr__ (повертає рядок 'UserId(val=<value>)').

Завдання:
1. Оголосіть клас UserId з конструктором __init__(self, val).
2. Реалізуйте метод __str__(self), який повертає f'ID:{self.val}'.
3. Реалізуйте метод __repr__(self), який повертає f'UserId(val={self.val})'.
4. Створіть uid = UserId(108).
5. Виведіть str(uid) та repr(uid) через кому у консоль.""",
                    "starter_code": """# 1. Оголосіть class UserId з __init__(self, val)
# 2. Реалізуйте __str__ та __repr__
# 3. Створіть uid = UserId(108)
# 4. Виведіть str(uid) та repr(uid)
""",
                    "test_code": """assert 'UserId' in locals(), "Оголосіть UserId"
u = UserId(99)
assert str(u) == 'ID:99'
assert repr(u) == 'UserId(val=99)'
assert 'uid' in locals(), "Створіть uid"
assert str(uid) == 'ID:108'
""",
                    "solution_code": """class UserId:
    def __init__(self, val):
        self.val = val

    def __str__(self):
        return f"ID:{self.val}"

    def __repr__(self):
        return f"UserId(val={self.val})"

uid = UserId(108)
print(str(uid), repr(uid))
""",
                    "solution_explanation": "__str__ повертає зручний рядок 'ID:108', а __repr__ однозначний опис 'UserId(val=108)'.",
                    "acceptance_criteria": [
                        "Оголошено class UserId",
                        "str(uid) == 'ID:108'",
                        "repr(uid) == 'UserId(val=108)'",
                        "Виведено обидва значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі напишіть def __str__(self): return f'ID:{self.val}' та def __repr__(self): return f'UserId(val={self.val})'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nclass UserId:\n    def __init__(self, val):\n        self.val = val\n    def __str__(self):\n        return f'ID:{self.val}'\n    def __repr__(self):\n        return f'UserId(val={self.val})'\nuid = UserId(108)\nprint(str(uid), repr(uid))"
                        }
                    ]
                }
            },
            {
                "title": "Властивості (@property) та сучасні датакласи (@dataclass)",
                "content": """Декоратор `@property` дозволяє перетворити метод на атрибут, що читається без круглих дужок. Це дозволяє додати валідацію або динамічний розрахунок значення без зміни зовнішнього API класу.

### Сучасні датакласи (@dataclass)
Модуль `dataclasses` (введений у Python 3.7) автоматично генерує конструктор `__init__`, методи `__repr__` та `__eq__` на основі анотацій типів! Це сучасний стандарт для створення DTO (Data Transfer Objects) у бекенді.""",
                "code_example": """from dataclasses import dataclass

# Лаконічний DTO замовлення без ручного написання __init__
@dataclass
class OrderDTO:
    order_id: int
    amount: float
    status: str = "PENDING"

    @property
    def is_paid(self):
        return self.status == "PAID"

order = OrderDTO(402, 199.99, "PAID")
print("Згенерований repr:", order)
print("Чи оплачено (через property):", order.is_paid)""",
                "micro_task": {
                    "prompt": """Для передачі даних між сервісами необхідно створити DTO сутності ClientDTO за допомогою декоратора @dataclass.

Завдання:
1. Імпортуйте dataclass з бібліотеки dataclasses.
2. Оголосіть клас ClientDTO з декоратором @dataclass і полями: client_id: int, name: str, is_active: bool = True.
3. Створіть екземпляр клієнта c1 = ClientDTO(12, 'Іван').
4. Виведіть c1 у консоль.""",
                    "starter_code": """from dataclasses import dataclass

# 1. Оголосіть @dataclass ClientDTO з полями client_id: int, name: str, is_active: bool = True
# 2. Створіть c1 = ClientDTO(12, 'Іван')
# 3. Виведіть c1
""",
                    "test_code": """assert 'ClientDTO' in locals(), "Оголосіть ClientDTO"
c = ClientDTO(1, "A")
assert c.client_id == 1 and c.name == "A" and c.is_active is True
assert 'c1' in locals(), "Створіть c1"
assert c1.client_id == 12 and c1.name == 'Іван'
""",
                    "solution_code": """from dataclasses import dataclass

@dataclass
class ClientDTO:
    client_id: int
    name: str
    is_active: bool = True

c1 = ClientDTO(12, "Іван")
print(c1)
""",
                    "solution_explanation": "Декоратор @dataclass автоматично створив конструктор та красивий метод __repr__.",
                    "acceptance_criteria": [
                        "Використано декоратор @dataclass",
                        "Задано поля client_id, name та is_active=True",
                        "c1 створено зі значеннями (12, 'Іван')",
                        "Виведено c1 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть @dataclass class ClientDTO: client_id: int; name: str; is_active: bool = True."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nfrom dataclasses import dataclass\n@dataclass\nclass ClientDTO:\n    client_id: int\n    name: str\n    is_active: bool = True\nc1 = ClientDTO(12, 'Іван')\nprint(c1)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-16",
        "node_id": "python-core",
        "title": "Інженерний дебагінг, читання Traceback та логування (logging)",
        "outcome": "Опануєте анатомію стеку викликів Python Traceback, швидку діагностику типових помилок бекенду (TypeError, AttributeError, KeyError), причини повної заборони print() у продакшні та налаштування модуля logging з рівнями DEBUG, INFO, WARNING, ERROR, CRITICAL.",
        "sequence": 16,
        "steps": [
            {
                "title": "Анатомія Python Traceback: як читати стек викликів",
                "content": """Коли у програмі виникає необроблена помилка, Python генерує звіт про стан стеку викликів — Traceback.

### Як правильно читати Traceback
У Python Traceback читається ЗНИЗУ ВГОРУ:
1. Найнижчий рядок містить точний тип помилки та повідомлення (наприклад, `ZeroDivisionError: division by zero` або `KeyError: 'user_id'`).
2. Рядок безпосередньо над ним вказує на точний файл, номер рядка та фрагмент коду, де безпосередньо сталася помилка.
3. Усі рядки вище — це стек викликів функцій, що призвели до цього місця (від точки входу в програму).""",
                "code_example": """# Демонстрація ланцюжка викликів у Traceback
def step_c(val):
    return 100 / val

def step_b(val):
    return step_c(val)

def step_a(val):
    return step_b(val)

try:
    step_a(0)
except ZeroDivisionError as err:
    print(f"Перехоплено помилку стеку: {type(err).__name__}: {err}")""",
                "micro_task": {
                    "prompt": """Під час симуляції помилки в ланцюжку викликів необхідно перехопити помилку KeyError та повернути назву відсутнього ключа для діагностичного звіту.

Завдання:
1. Оголосіть функцію safe_lookup(mapping, key).
2. Усередині блоку try: поверніть mapping[key].
3. У блоці except KeyError as e: поверніть рядок f'Missing key: {e}'.
4. Викличте res = safe_lookup({'status': 200}, 'user_id').
5. Виведіть res у консоль.""",
                    "starter_code": """# 1. Оголосіть safe_lookup(mapping, key)
# 2. Блок try: return mapping[key]
# 3. Блок except KeyError as e: return f'Missing key: {e}'
# 4. Створіть res = safe_lookup({'status': 200}, 'user_id')
# 5. Виведіть res
""",
                    "test_code": """assert 'safe_lookup' in locals(), "Оголосіть safe_lookup"
assert safe_lookup({'a': 1}, 'a') == 1
assert 'user_id' in safe_lookup({}, 'user_id')
assert 'res' in locals(), "Створіть res"
assert 'user_id' in res
""",
                    "solution_code": """def safe_lookup(mapping, key):
    try:
        return mapping[key]
    except KeyError as e:
        return f"Missing key: {e}"

res = safe_lookup({"status": 200}, "user_id")
print(res)
""",
                    "solution_explanation": "Перехоплення KeyError з доступом до об'єкта помилки 'as e' дозволяє визначити відсутній ключ.",
                    "acceptance_criteria": [
                        "Перехоплено KeyError as e",
                        "res містить 'user_id'",
                        "Виведено результат у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def safe_lookup(mapping, key): try: return mapping[key] except KeyError as e: return f'Missing key: {e}'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef safe_lookup(mapping, key):\n    try:\n        return mapping[key]\n    except KeyError as e:\n        return f'Missing key: {e}'\nres = safe_lookup({'status': 200}, 'user_id')\nprint(res)"
                        }
                    ]
                }
            },
            {
                "title": "Чому print() заборонено в продакшні та налаштування модуля logging",
                "content": """У реальних бекенд-системах виклики `print()` категорично заборонені:
1. Відсутність рівнів важливості: неможливо відфільтрувати інформаційні логи від критичних аварій.
2. Відсутність контексту: print не додає автоматично дату, час, ім'я сервісу чи номер рядка.
3. Блокування I/O: синхронний print уповільнює обробку запитів під навантаженням.

### Стандартний модуль logging
Python містить вбудований модуль logging з 5 рівнями важливості:
- DEBUG (10): детальна діагностична інформація для розробника під час відладки.
- INFO (20): підтвердження нормальної роботи системи (запуск сервера, оформлення замовлення).
- WARNING (30): нештатна ситуація, яка не зламала систему, але потребує уваги (повільний запит).
- ERROR (40): помилка, через яку конкретна операція не змогла виконатися (помилка оплати).
- CRITICAL (50): катастрофічний збій, через який сервіс не може продовжувати роботу (база недоступна).""",
                "code_example": """import logging

# Базове налаштування формату логування
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)

logger = logging.getLogger("billing_service")

# Запис подій різних рівнів
logger.info("Сервіс білінгу успішно ініціалізовано")
logger.warning("Час відповіді платіжного шлюзу перевищив 500ms")""",
                "micro_task": {
                    "prompt": """Для підключення модуля моніторингу необхідно отримати системний логер через logging.getLogger('api_service') та налаштувати базовий рівень логування.

Завдання:
1. Імпортуйте модуль logging.
2. Отримайте логер logger = logging.getLogger('api_service').
3. Встановіть рівень логування logger.setLevel(logging.INFO).
4. Збережіть назву логера у змінну logger_name = logger.name.
5. Збережіть числовий рівень логера у змінну logger_level = logger.level.
6. Виведіть logger_name та logger_level у консоль.""",
                    "starter_code": """import logging

# 1. Створіть logger = logging.getLogger('api_service')
# 2. Встановіть logger.setLevel(logging.INFO)
# 3. Збережіть logger_name = logger.name
# 4. Збережіть logger_level = logger.level
# 5. Виведіть результати
""",
                    "test_code": """assert 'logger' in locals(), "Створіть logger"
assert logger.name == 'api_service'
assert logger.level == logging.INFO
assert 'logger_name' in locals() and logger_name == 'api_service'
assert 'logger_level' in locals() and logger_level == 20
""",
                    "solution_code": """import logging

logger = logging.getLogger("api_service")
logger.setLevel(logging.INFO)
logger_name = logger.name
logger_level = logger.level
print(logger_name, logger_level)
""",
                    "solution_explanation": "Метод getLogger створює іменований логер, а setLevel визначає мінімальний поріг запису повідомлень.",
                    "acceptance_criteria": [
                        "Створено logger з назвою 'api_service'",
                        "logger_level == 20 (рівень INFO)",
                        "Виведено значення у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть logger = logging.getLogger('api_service'), logger.setLevel(logging.INFO), logger_name = logger.name, logger_level = logger.level."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nimport logging\nlogger = logging.getLogger('api_service')\nlogger.setLevel(logging.INFO)\nlogger_name = logger.name\nlogger_level = logger.level\nprint(logger_name, logger_level)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-17",
        "node_id": "python-core",
        "title": "Чистий код, стандарти PEP 8 та статична типізація (typing)",
        "outcome": "Опануєте правила стандарту коду PEP 8, написання інформативних Docstrings та сучасні анотації типів (Type Hints у Python 3.10+): union (|), list[str], dict[str, Any] та переваги статичного аналізу коду.",
        "sequence": 17,
        "steps": [
            {
                "title": "Стандарти стилю PEP 8 та якісні Docstrings",
                "content": """PEP 8 — це офіційний стандарт оформлення коду мовою Python. Код читається значно частіше, ніж пишеться, тому дотримання стандарту критично важливе для командної розробки.

### Ключові вимоги PEP 8
- Відступи: рівно 4 пробіли на рівень вкладеності.
- Максимальна довжина рядка: 79-88 символів.
- Іменування: snake_case для функцій та змінних, PascalCase для класів, UPPER_CASE для констант.
- Пробіли навколо операторів (=, +, ==), але БЕЗ пробілів навколо знака = при передачі дефолтних параметрів у функціях (`def fn(timeout=30):`).

### Формат Docstrings (PEP 257)
Багаторядкові коментарі у потрійних лапках `\"\"\"` одразу під заголовком функції чи класу описують їх призначення, параметри та значення, що повертаються.""",
                "code_example": """def calculate_total_tax(amount: float, tax_rate: float = 0.2) -> float:
    \"\"\"Розраховує суму податку для переданого платежу.

    Args:
        amount: Базова сума транзакції.
        tax_rate: Податкова ставка (за замовчуванням 20%).

    Returns:
        Розрахована сума податку у тій самій валюті.
    \"\"\"
    return amount * tax_rate

print(calculate_total_tax(500.0))""",
                "micro_task": {
                    "prompt": """Необхідно написати чисту функцію валідації довжини пароля за стандартом PEP 8 з інформативним рядком документації (docstring).

Завдання:
1. Оголосіть константу модуля MIN_PASSWORD_LENGTH = 8.
2. Оголосіть функцію is_password_secure(password: str) -> bool.
3. Додайте docstring 'Перевіряє, чи відповідає довжина пароля вимогам безпеки.'
4. Поверніть результат перевірки len(password) >= MIN_PASSWORD_LENGTH.
5. Викличте res = is_password_secure('Secret123!') та виведіть res у консоль.""",
                    "starter_code": """# 1. MIN_PASSWORD_LENGTH = 8
# 2. def is_password_secure(password: str) -> bool:
# 3. docstring
# 4. return len(password) >= MIN_PASSWORD_LENGTH
# 5. Створіть res = is_password_secure('Secret123!') та виведіть res
""",
                    "test_code": """assert 'MIN_PASSWORD_LENGTH' in locals(), "Створіть MIN_PASSWORD_LENGTH"
assert MIN_PASSWORD_LENGTH == 8
assert 'is_password_secure' in locals(), "Оголосіть is_password_secure"
assert is_password_secure("short") is False
assert is_password_secure("ValidPassword123") is True
assert 'res' in locals() and res is True
""",
                    "solution_code": """MIN_PASSWORD_LENGTH = 8

def is_password_secure(password: str) -> bool:
    \"\"\"Перевіряє, чи відповідає довжина пароля вимогам безпеки.\"\"\"
    return len(password) >= MIN_PASSWORD_LENGTH

res = is_password_secure("Secret123!")
print(res)
""",
                    "solution_explanation": "Код оформлено за стандартом PEP 8: константа у верхньому регістрі, анотації типів та якісний docstring.",
                    "acceptance_criteria": [
                        "Створено константу MIN_PASSWORD_LENGTH = 8",
                        "Оголошено функцію з анотаціями password: str -> bool",
                        "res is True",
                        "Виведено res у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть MIN_PASSWORD_LENGTH = 8, потім def is_password_secure(password: str) -> bool: \"\"\"doc\"\"\" return len(password) >= MIN_PASSWORD_LENGTH."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\nMIN_PASSWORD_LENGTH = 8\ndef is_password_secure(password: str) -> bool:\n    \"\"\"Перевіряє, чи відповідає довжина пароля вимогам безпеки.\"\"\"\n    return len(password) >= MIN_PASSWORD_LENGTH\nres = is_password_secure('Secret123!')\nprint(res)"
                        }
                    ]
                }
            },
            {
                "title": "Сучасні анотації типів (Type Hints у Python 3.10+)",
                "content": """Починаючи з Python 3.10+, синтаксис анотацій типів став лаконічним і природним:
- Об'єднання типів: `str | None` замість застарілого `Optional[str]`.
- Вбудовані колекції: `list[str]`, `dict[str, int]`, `tuple[int, ...]` замість імпорту з модуля `typing`.

Анотації типів не уповільнюють виконання програми, але дають точне автодоповнення в IDE та дозволяють інструментам на кшталт FastAPI та Pydantic автоматично валідувати вхідні дані веб-запитів.""",
                "code_example": """def format_user_summary(
    user_id: int,
    tags: list[str],
    nickname: str | None = None
) -> dict[str, str | int]:
    return {
        "id": user_id,
        "name": nickname or f"User_{user_id}",
        "tags_count": len(tags)
    }

summary = format_user_summary(105, ["backend", "python"])
print(summary)""",
                "micro_task": {
                    "prompt": """Необхідно написати функцію фільтрації списку цілочисельних ідентифікаторів filter_active_ids(ids: list[int], threshold: int) -> list[int] з чистими анотаціями типів.

Завдання:
1. Оголосіть функцію filter_active_ids(ids: list[int], threshold: int) -> list[int].
2. Усередині функції поверніть новий список через List Comprehension: [i for i in ids if i >= threshold].
3. Викличте filtered = filter_active_ids([10, 4, 15, 2, 8], 8).
4. Виведіть filtered у консоль.""",
                    "starter_code": """# 1. Оголосіть filter_active_ids(ids: list[int], threshold: int) -> list[int]
# 2. Поверніть [i for i in ids if i >= threshold]
# 3. Створіть filtered = filter_active_ids([10, 4, 15, 2, 8], 8)
# 4. Виведіть filtered
""",
                    "test_code": """assert 'filter_active_ids' in locals(), "Оголосіть filter_active_ids"
assert filter_active_ids([1, 2, 3], 2) == [2, 3]
assert 'filtered' in locals(), "Створіть filtered"
assert filtered == [10, 15, 8], f"Очікувалося [10, 15, 8], отримано {filtered}"
""",
                    "solution_code": """def filter_active_ids(ids: list[int], threshold: int) -> list[int]:
    return [i for i in ids if i >= threshold]

filtered = filter_active_ids([10, 4, 15, 2, 8], 8)
print(filtered)
""",
                    "solution_explanation": "Функція використовує сучасний синтаксис list[int] та фільтрує список за порогом.",
                    "acceptance_criteria": [
                        "Оголошено функцію з анотаціями list[int]",
                        "filtered == [10, 15, 8]",
                        "Виведено filtered у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def filter_active_ids(ids: list[int], threshold: int) -> list[int]: return [i for i in ids if i >= threshold]."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef filter_active_ids(ids: list[int], threshold: int) -> list[int]:\n    return [i for i in ids if i >= threshold]\nfiltered = filter_active_ids([10, 4, 15, 2, 8], 8)\nprint(filtered)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-18",
        "node_id": "python-core",
        "title": "Архітектурна декомпозиція та структурне зіставлення (match / case)",
        "outcome": "Опануєте структурне зіставлення патернів (Structural Pattern Matching) оператором match / case (Python 3.10+), зіставлення літералів, словників та послідовностей, захисні умови (guards) та чисту маршрутизацію вебхуків.",
        "sequence": 18,
        "steps": [
            {
                "title": "Оператор match / case та захисні умови (guards)",
                "content": """Починаючи з Python 3.10, мова отримала одну з найпотужніших конструкцій — структурне зіставлення патернів (Structural Pattern Matching): оператор `match / case`.

На відміну від звичайного switch/case в інших мовах, `match / case` у Python вміє:
- Зіставляти складні структури даних (словники, кортежі, списки).
- Перевіряти наявність конкретних ключів у словнику та автоматично витягувати їх у локальні змінні.
- Використовувати захисні умови (guards) через `if`: `case {'status': 'ERROR'} if code >= 500:`
- `case _:` слугує дефолтною гілкою (wildcard), якщо жоден патерн не підійшов.""",
                "code_example": """def process_event(event):
    match event:
        case {"type": "PAYMENT", "status": "SUCCESS", "amount": val}:
            return f"Оплата {val} UAH успішна"
        case {"type": "PAYMENT", "status": "FAILED", "reason": why}:
            return f"Відмова у платежі: {why}"
        case {"type": "REFUND", "amount": val} if val > 1000:
            return f"Велике повернення {val} UAH потребує підтвердження ліда"
        case _:
            return "Невідомий тип системної події"

print(process_event({"type": "PAYMENT", "status": "SUCCESS", "amount": 450}))""",
                "micro_task": {
                    "prompt": """Для шлюзу вебхуків необхідно написати функцію маршрутизації подій handle_webhook(payload) за допомогою конструкції match / case.

Завдання:
1. Оголосіть функцію handle_webhook(payload).
2. За допомогою конструкції match payload:
   - case {'event': 'ORDER_CREATED', 'id': order_id}: поверніть f'Processing order #{order_id}'
   - case {'event': 'ORDER_CANCELLED', 'id': order_id}: поверніть f'Cancelling order #{order_id}'
   - case _: поверніть 'Ignored event'
3. Викличте res = handle_webhook({'event': 'ORDER_CREATED', 'id': 991}).
4. Виведіть res у консоль.""",
                    "starter_code": """# 1. Оголосіть handle_webhook(payload)
# 2. match payload:
#       case {'event': 'ORDER_CREATED', 'id': order_id}: return f'Processing order #{order_id}'
#       case {'event': 'ORDER_CANCELLED', 'id': order_id}: return f'Cancelling order #{order_id}'
#       case _: return 'Ignored event'
# 3. Створіть res = handle_webhook({'event': 'ORDER_CREATED', 'id': 991})
# 4. Виведіть res
""",
                    "test_code": """assert 'handle_webhook' in locals(), "Оголосіть handle_webhook"
assert handle_webhook({'event': 'ORDER_CREATED', 'id': 100}) == 'Processing order #100'
assert handle_webhook({'event': 'ORDER_CANCELLED', 'id': 200}) == 'Cancelling order #200'
assert handle_webhook({'event': 'UNKNOWN'}) == 'Ignored event'
assert 'res' in locals() and res == 'Processing order #991'
""",
                    "solution_code": """def handle_webhook(payload):
    match payload:
        case {"event": "ORDER_CREATED", "id": order_id}:
            return f"Processing order #{order_id}"
        case {"event": "ORDER_CANCELLED", "id": order_id}:
            return f"Cancelling order #{order_id}"
        case _:
            return "Ignored event"

res = handle_webhook({"event": "ORDER_CREATED", "id": 991})
print(res)
""",
                    "solution_explanation": "match/case зіставляє структуру словника payload і витягує змінну order_id за один крок.",
                    "acceptance_criteria": [
                        "Використано match payload / case",
                        "res == 'Processing order #991'",
                        "Виведено res у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть функцію з match payload, case {'event': 'ORDER_CREATED', 'id': order_id}: return f'Processing order #{order_id}', case _: return 'Ignored event'."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef handle_webhook(payload):\n    match payload:\n        case {'event': 'ORDER_CREATED', 'id': order_id}:\n            return f'Processing order #{order_id}'\n        case {'event': 'ORDER_CANCELLED', 'id': order_id}:\n            return f'Cancelling order #{order_id}'\n        case _:\n            return 'Ignored event'\nres = handle_webhook({'event': 'ORDER_CREATED', 'id': 991})\nprint(res)"
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-19",
        "node_id": "python-core",
        "title": "Інженерне мислення та підходи до вирішення проблем (Mental Models)",
        "outcome": "Опануєте фундаментальні ментальні моделі інженера: мислення від перших принципів (First Principles), інверсію мислення від можливих збоїв (Mental Inversion), аналіз архітектурних компромісів (Trade-offs) та швидку оцінку ресурсів Фермі (Fermi Estimation).",
        "sequence": 19,
        "steps": [
            {
                "title": "Перші принципи (First Principles) та оцінка Фермі (Fermi Estimation)",
                "content": """Junior-розробник часто намагається скопіювати готовий код зі StackOverflow або AI, не розуміючи, як працює система. Strong Junior та Middle інженери мислять від перших принципів:

### Перші принципи (First Principles)
Розбиття складної бізнес-проблеми на фундаментальні базові істини (час, пам'ять, мережа, диск), щоб знайти оптимальне рішення без упереджень.

### Оцінка Фермі (Fermi Estimation)
Вміння швидко зробити приблизний розрахунок навантаження в умі або на чернетці перед написанням коду:
- 1 день = 86 400 секунд (приблизно 10^5 сек).
- Якщо сервіс обслуговує 10 мільйонів запитів на день: 10^7 / 10^5 ≈ 100-200 запитів на секунду (RPS) у середньому, і до 500-1000 RPS у пікові години.
- Знаючи середній розмір запиту (наприклад, 2 КБ), можна миттєво порахувати необхідну пропускну здатність каналу та обсяг оперативної пам'яті під кеш.""",
                "code_example": """# Проста утиліта оцінки Fermi для бекенду
def estimate_daily_traffic_mb(requests_per_day, avg_response_kb):
    total_kb = requests_per_day * avg_response_kb
    total_mb = total_kb / 1024
    return round(total_mb, 2)

print("Трафік на день (МБ):", estimate_daily_traffic_mb(50000, 4.0))""",
                "micro_task": {
                    "prompt": """Для оцінки навантаження на базу даних архітектор попросив порахувати середню кількість запитів на секунду (RPS) для сервісу, що отримує daily_requests запитів за добу (86 400 секунд).

Дано вхідні параметри:
- Кількість запитів на добу: daily_requests = 864000
- Кількість секунд у добі: SECONDS_IN_DAY = 86400

Завдання:
1. Оголосіть функцію calculate_average_rps(daily_requests, seconds=86400) -> float.
2. Усередині функції поверніть daily_requests / seconds.
3. Розрахуйте avg_rps = calculate_average_rps(daily_requests).
4. Виведіть avg_rps у консоль.""",
                    "starter_code": """daily_requests = 864000
SECONDS_IN_DAY = 86400

# 1. Оголосіть calculate_average_rps(daily_requests, seconds=86400) -> float
# 2. Поверніть daily_requests / seconds
# 3. Створіть avg_rps = calculate_average_rps(daily_requests)
# 4. Виведіть avg_rps
""",
                    "test_code": """assert 'calculate_average_rps' in locals(), "Оголосіть calculate_average_rps"
assert calculate_average_rps(86400) == 1.0
assert 'avg_rps' in locals(), "Створіть avg_rps"
assert avg_rps == 10.0, f"Очікувалося 10.0, отримано {avg_rps}"
""",
                    "solution_code": """daily_requests = 864000
SECONDS_IN_DAY = 86400

def calculate_average_rps(daily_requests, seconds=86400):
    return daily_requests / seconds

avg_rps = calculate_average_rps(daily_requests)
print(avg_rps)
""",
                    "solution_explanation": "864 000 запитів за 86 400 секунд дають рівно 10.0 RPS (запитів на секунду).",
                    "acceptance_criteria": [
                        "Оголошено calculate_average_rps з дефолтним seconds=86400",
                        "avg_rps == 10.0",
                        "Виведено avg_rps у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def calculate_average_rps(daily_requests, seconds=86400): return daily_requests / seconds, потім avg_rps = calculate_average_rps(daily_requests)."
                        },
                        {
                            "level": 2,
                            "content": "Код розв'язку:\ndef calculate_average_rps(daily_requests, seconds=86400):\n    return daily_requests / seconds\navg_rps = calculate_average_rps(daily_requests)\nprint(avg_rps)"
                        }
                    ]
                }
            }
        ]
    }
]
