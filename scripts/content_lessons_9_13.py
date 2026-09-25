"""
Lessons 9 to 13 for Python Core.
Strict progressive pedagogy:
Lesson 9: classes, __init__, self, methods, __str__, @property, inheritance, super(), dataclasses.
Lesson 10: debugging, traceback anatomy, logging module, common errors.
Lesson 11: PEP 8, Type hints, docstrings, mypy.
Lesson 12: architectural decomposition, pure functions, match/case.
Lesson 13: mental models, first principles, trade-offs, defensive programming.
Zero emojis.
"""

LESSONS_9_13 = [
    {
        "id": "lesson-python-core-9",
        "node_id": "python-core",
        "title": "Об'єктно-орієнтоване програмування (ООП): класи, методи та інкапсуляція",
        "outcome": "Опануєте основи ООП у Python: створення класів та екземплярів, конструктор __init__, покажчик self, рядкові представлення __str__ та __repr__, інкапсуляцію через @property, наслідування та вступ до dataclasses.",
        "sequence": 9,
        "steps": [
            {
                "title": "Класи, екземпляри, конструктор __init__ та покажчик self",
                "content": """Об'єктно-орієнтоване програмування (ООП) — це парадигма програмування, в якій програма розглядається як набір об'єктів, що взаємодіють між собою.

### Клас та екземпляр (Об'єкт)
- Клас — це креслення або шаблон (тип даних), що описує, які атрибути (дані) та методи (дії) матимуть створені за цим шаблоном об'єкти. За угодою PEP 8 назви класів записуються у стилі PascalCase (наприклад, UserAccount, PaymentGateway).
- Екземпляр (Instance) — це конкретний реальний об'єкт, створений на основі класу.

### Конструктор __init__ та покажчик self
Метод `__init__` (ініціалізатор) викликається автоматично при створенні кожного нового екземпляра класу:
```python
class DatabaseConnection:
    def __init__(self, host, port):
        self.host = host      # атрибут екземпляра
        self.port = port
```
Параметр self — це обов'язкове перше посилання на поточний конкретний екземпляр класу. Завдяки self кожен створений об'єкт зберігає власні індивідуальні значення атрибутів.""",
                "code_example": """class ServerConfig:
    def __init__(self, host, port=8000, is_production=False):
        self.host = host
        self.port = port
        self.is_production = is_production

# Створення двох різних екземплярів одного класу
dev_server = ServerConfig("127.0.0.1", 3000)
prod_server = ServerConfig("api.production.com", 443, is_production=True)

print("Розробницький сервер:", dev_server.host, dev_server.port)
print("Продакшн сервер:", prod_server.host, prod_server.port)""",
                "micro_task": {
                    "prompt": "Створіть клас ApiClient з конструктором __init__(self, base_url, timeout=30). Збережіть аргументи в атрибути self.base_url та self.timeout. Створіть екземпляр client = ApiClient('https://api.github.com'). Виведіть f'{client.base_url}:{client.timeout}' у консоль.",
                    "starter_code": """# Оголосіть клас ApiClient
# Створіть client = ApiClient('https://api.github.com')
# Виведіть результат
""",
                    "test_code": """assert 'ApiClient' in locals(), "Оголосіть клас ApiClient"
assert 'client' in locals(), "Створіть екземпляр client"
assert client.base_url == 'https://api.github.com'
assert client.timeout == 30
""",
                    "solution_code": """class ApiClient:
    def __init__(self, base_url, timeout=30):
        self.base_url = base_url
        self.timeout = timeout

client = ApiClient("https://api.github.com")
print(f"{client.base_url}:{client.timeout}")
""",
                    "solution_explanation": "Конструктор __init__ ініціалізує атрибути base_url та timeout для конкретного екземпляра client.",
                    "acceptance_criteria": [
                        "Створено клас ApiClient",
                        "Конструктор приймає base_url та timeout=30",
                        "Створено екземпляр client",
                        "Виведено 'https://api.github.com:30'"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі напишіть def __init__(self, base_url, timeout=30): self.base_url = base_url; self.timeout = timeout."
                        },
                        {
                            "level": 2,
                            "content": "Створіть client = ApiClient('https://api.github.com') та print(f'{client.base_url}:{client.timeout}')."
                        }
                    ]
                }
            },
            {
                "title": "Методи екземпляра та магічний метод __str__",
                "content": """Методи класу — це функції, визначені всередині класу, які оперують станом екземпляра через покажчик self.

### Методи екземпляра
Першим параметром будь-якого стандартного методу обов'язково є self:
```python
class Account:
    def __init__(self, owner, balance=0.0):
        self.owner = owner
        self.balance = balance
        
    def deposit(self, amount):
        self.balance += amount
        return self.balance
```

### Магічний метод __str__
Коли ви передаєте об'єкт у print(obj) або f"{obj}", Python шукає у класі спеціальний магічний метод `__str__(self)`:
- За замовчуванням об'єкт виводиться у незручному технічному вигляді на кшталт `<__main__.Account object at 0x7fa...>`.
- Перевизначивши метод `__str__`, ви надаєте красиве, зрозуміле рядкове представлення для користувачів та логів.""",
                "code_example": """class Order:
    def __init__(self, order_id, total):
        self.order_id = order_id
        self.total = total
        self.status = "NEW"

    def pay(self):
        self.status = "PAID"
        return self.status

    def __str__(self):
        return f"Замовлення #{self.order_id} на суму {self.total} грн [Статус: {self.status}]"

order = Order(101, 750.0)
print(order)  # Викликає order.__str__()
order.pay()
print(order)""",
                "micro_task": {
                    "prompt": "Створіть клас User з конструктором __init__(self, username, email). Додайте метод get_info(self), який повертає рядок f'{self.username} <{self.email}>', та метод __str__(self), який повертає те саме значення. Створіть екземпляр user = User('daniil', 'dan@test.com'). Виведіть str(user) у консоль.",
                    "starter_code": """# Оголосіть клас User з методами get_info та __str__
# Створіть екземпляр user = User('daniil', 'dan@test.com')
# Виведіть str(user)
""",
                    "test_code": """assert 'User' in locals(), "Оголосіть клас User"
assert 'user' in locals(), "Створіть екземпляр user"
assert user.username == 'daniil' and user.email == 'dan@test.com'
assert str(user) == 'daniil <dan@test.com>'
assert user.get_info() == 'daniil <dan@test.com>'
""",
                    "solution_code": """class User:
    def __init__(self, username, email):
        self.username = username
        self.email = email

    def get_info(self):
        return f"{self.username} <{self.email}>"

    def __str__(self):
        return self.get_info()

user = User("daniil", "dan@test.com")
print(str(user))
""",
                    "solution_explanation": "Метод __str__ делегує формування рядка методу get_info, забезпечуючи зручне текстове представлення об'єкта.",
                    "acceptance_criteria": [
                        "Створено клас User з __init__, get_info та __str__",
                        "Створено екземпляр user",
                        "Виведено 'daniil <dan@test.com>' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У класі опишіть def get_info(self): return f'{self.username} <{self.email}>', та def __str__(self): return self.get_info()."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть створенням user = User('daniil', 'dan@test.com') та print(str(user))."
                        }
                    ]
                }
            },
            {
                "title": "Інкапсуляція та керовані атрибути через @property",
                "content": """Інкапсуляція — це приховування внутрішнього стану об'єкта та захист даних від некоректних або небезпечних змін ззовні.

### Угода про захищені атрибути (Protected Attributes)
У Python немає суворих ключових слів private, як у Java чи C++. Замість цього спільнота використовує угоду:
- Одне підкреслення перед назвою (_balance) вказує іншим розробникам, що атрибут є внутрішнім і не повинен модифікуватися напряму ззовні.

### Декоратор @property (Геттери та Сеттери)
Декоратор @property дозволяє перетворити метод на атрибут, доступний для читання без круглих дужок. А пов'язаний декоратор @attr.setter дозволяє додати валідацію при спробі змінити значення:
```python
class Wallet:
    def __init__(self, initial_balance=0):
        self._balance = initial_balance

    @property
    def balance(self):
        return self._balance

    @balance.setter
    def balance(self, value):
        if value < 0:
            raise ValueError("Баланс не може бути від'ємним!")
        self._balance = value
```
Це дозволяє зовнішньому коду взаємодіяти з wallet.balance природно і просто, зберігаючи надійну валідацію під капотом.""",
                "code_example": """class TemperatureSensor:
    def __init__(self, initial_temp_celsius):
        self._celsius = initial_temp_celsius

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("Температура не може бути нижчою за абсолютний нуль!")
        self._celsius = value

    @property
    def fahrenheit(self):
        return (self._celsius * 9 / 5) + 32

sensor = TemperatureSensor(25.0)
print("Температура (C):", sensor.celsius)
print("Температура (F):", sensor.fahrenheit)
sensor.celsius = 30.0
print("Нова температура (F):", sensor.fahrenheit)""",
                "micro_task": {
                    "prompt": "Створіть клас Product з приватним атрибутом _price. Конструктор __init__(self, name, price) повинен викликати сеттер або встановлювати _price. Створіть @property price, що повертає self._price. Створіть @price.setter, який перевіряє: якщо value <= 0, викидає raise ValueError('Ціна має бути додатною'), інакше self._price = value. Створіть p = Product('Book', 200). Змініть p.price = 250. Виведіть p.price у консоль.",
                    "starter_code": """# Оголосіть клас Product з @property price та @price.setter
# Створіть p = Product('Book', 200)
# Оновіть p.price = 250
# Виведіть p.price
""",
                    "test_code": """assert 'Product' in locals(), "Оголосіть клас Product"
p_test = Product('Pen', 50)
assert p_test.price == 50
try:
    p_test.price = -10
    assert False, "Сеттер мав викинути ValueError для від'ємної ціни"
except ValueError:
    pass
assert 'p' in locals() and p.price == 250
""",
                    "solution_code": """class Product:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value <= 0:
            raise ValueError("Ціна має бути додатною")
        self._price = value

p = Product("Book", 200)
p.price = 250
print(p.price)
""",
                    "solution_explanation": "Декоратор @property дозволяє звертатися до ціни як до атрибута, а сеттер валідує неприпустимі значення.",
                    "acceptance_criteria": [
                        "Створено клас Product з @property та @price.setter",
                        "Сеттер валідує додатне значення або викидає ValueError",
                        "Створено об'єкт p з оновленою ціною 250",
                        "Виведено 250 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Опишіть def price(self): return self._price з декоратором @property, та @price.setter def price(self, value): if value <= 0: raise ValueError(...) self._price = value."
                        },
                        {
                            "level": 2,
                            "content": "В __init__ напишіть self.name = name; self.price = price."
                        }
                    ]
                }
            },
            {
                "title": "Наслідування класів (Inheritance) та функція super()",
                "content": """Наслідування дозволяє створити новий клас (дочірній клас) на базі вже існуючого (батьківського класу), успадкувавши всі його атрибути та методи.

### Синтаксис наслідування
Клас-нащадок вказує батьківський клас у круглих дужках після своєї назви:
```python
class BaseService:
    def __init__(self, service_name):
        self.service_name = service_name

class AuthService(BaseService):
    def __init__(self, service_name, jwt_secret):
        super().__init__(service_name)  # Виклик конструктора батьківського класу
        self.jwt_secret = jwt_secret
```

### Функція super()
Функція super() повертає тимчасовий об'єкт батьківського класу, дозволяючи викликати його методи. Це гарантує правильну ініціалізацію батьківських атрибутів без дублювання коду.

### Вступ до dataclasses (PEP 557)
Для класів, які слугують переважно сховищами структурованих даних (Data Transfer Objects), стандартний модуль dataclasses дозволяє автоматично генерувати конструктор `__init__`, метод `__repr__` та оператори порівняння:
```python
from dataclasses import dataclass

@dataclass
class UserDto:
    id: int
    email: str
    is_active: bool = True
```""",
                "code_example": """class NotificationSender:
    def __init__(self, channel_name):
        self.channel_name = channel_name

    def send(self, recipient, text):
        return f"[{self.channel_name}] Повідомлення для {recipient}: {text}"

class EmailSender(NotificationSender):
    def __init__(self, smtp_server):
        super().__init__("EMAIL")
        self.smtp_server = smtp_server

    def send(self, recipient, text):
        base_message = super().send(recipient, text)
        return f"{base_message} (через SMTP: {self.smtp_server})"

mailer = EmailSender("smtp.mail.com")
print(mailer.send("user@test.com", "Ваш код підтвердження: 8391"))""",
                "micro_task": {
                    "prompt": "Створіть базовий клас Animal з методом speak(self), що повертає 'Default sound'. Створіть клас-нащадок Dog(Animal), який перевизначає speak(self) і повертає 'Woof!'. Створіть екземпляр dog = Dog() та виведіть dog.speak() у консоль.",
                    "starter_code": """# Оголосіть клас Animal та Dog(Animal)
# Створіть dog = Dog()
# Виведіть dog.speak()
""",
                    "test_code": """assert 'Animal' in locals(), "Оголосіть Animal"
assert 'Dog' in locals(), "Оголосіть Dog"
d = Dog()
assert isinstance(d, Animal), "Dog має успадковувати Animal"
assert d.speak() == 'Woof!'
assert 'dog' in locals() and dog.speak() == 'Woof!'
""",
                    "solution_code": """class Animal:
    def speak(self):
        return "Default sound"

class Dog(Animal):
    def speak(self):
        return "Woof!"

dog = Dog()
print(dog.speak())
""",
                    "solution_explanation": "Клас Dog успадковує клас Animal та поліморфно перевизначає метод speak, повертаючи 'Woof!'.",
                    "acceptance_criteria": [
                        "Створено базовий клас Animal",
                        "Створено клас Dog(Animal) з перевизначеним методом speak",
                        "Створено екземпляр dog",
                        "Виведено 'Woof!' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Оголосіть class Animal: def speak(self): return 'Default sound', потім class Dog(Animal): def speak(self): return 'Woof!'."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть: dog = Dog()\\nprint(dog.speak())."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-10",
        "node_id": "python-core",
        "title": "Інженерний дебагінг, читання Traceback та логування",
        "outcome": "Опануєте анатомію та читання Traceback знизу вгору, ідентифікацію типових помилок (TypeError, AttributeError, KeyError тощо), використання вбудованого модуля logging замість print() та роботу зі структурованими логами.",
        "sequence": 10,
        "steps": [
            {
                "title": "Анатомія винятку: як читати Traceback знизу вгору",
                "content": """Коли в коді виникає помилка, яку програма не перехопила, Python формує Traceback (трасування стеку викликів). Для новачка це виглядає як лякаюче полотно червоного тексту, але для інженера це найточніша інструкція з вирішення проблеми.

### Головне правило: читайте Traceback ЗНИЗУ ВГОРУ
1. Найнижчий рядок — це сама помилка:
   `KeyError: 'user_id'` або `TypeError: can only concatenate str (not "int") to str`
   Тут завжди зазначено тип помилки та коротке пояснення, що саме пішло не так.
2. Передостанній блок — це точне місце аварії:
   `File "services/auth.py", line 42, in get_user_profile`
   Тут зазначено назву файлу, номер рядка та ім'я функції, де сталася аварія.
3. Вищі рядки показують ланцюжок викликів: хто саме викликав цю функцію, починаючи від входу в програму.""",
                "code_example": """# Демонстрація безпечного аналізу типу винятку
def simulate_traceback_analysis():
    try:
        data = {"name": "Олексій"}
        # Спроба звернутися до неіснуючого ключа
        user_id = data["id"]
    except KeyError as error:
        print("Тип винятку:", type(error).__name__)
        print("Ключ, якого не вистачає:", error)

simulate_traceback_analysis()""",
                "micro_task": {
                    "prompt": "Напишіть функцію get_error_type(exception_obj), яка приймає об'єкт винятку exception_obj і повертає його назву за допомогою type(exception_obj).__name__. Протестуйте: err = KeyError('missing_key'). Отримайте name = get_error_type(err). Виведіть name у консоль (має бути 'KeyError').",
                    "starter_code": """# Оголосіть get_error_type(exception_obj)
# Створіть err = KeyError('missing_key')
# Отримайте name = get_error_type(err)
# Виведіть name
""",
                    "test_code": """assert 'get_error_type' in locals(), "Оголосіть get_error_type"
assert get_error_type(ValueError('test')) == 'ValueError'
assert get_error_type(TypeError('test')) == 'TypeError'
assert name == 'KeyError'
""",
                    "solution_code": """def get_error_type(exception_obj):
    return type(exception_obj).__name__

err = KeyError("missing_key")
name = get_error_type(err)
print(name)
""",
                    "solution_explanation": "Атрибут __name__ типу об'єкта повертає точну назву класу винятку.",
                    "acceptance_criteria": [
                        "Створено функцію get_error_type",
                        "Повертає назву класу помилки через __name__",
                        "Створено name зі значенням 'KeyError'",
                        "Виведено 'KeyError' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def get_error_type(exception_obj): return type(exception_obj).__name__."
                        },
                        {
                            "level": 2,
                            "content": "Створіть err = KeyError('missing_key'), name = get_error_type(err) та print(name)."
                        }
                    ]
                }
            },
            {
                "title": "Модуль логування (logging) проти функції print()",
                "content": """У студентських та навчальних проектах повсюдно використовують print(). Але в реальних комерційних бекендах print() суворо заборонений!

### Чому print() не підходить для продакшну?
1. Немає рівнів важливості: не можна розрізнити звичайну інформацію від критичної аварії.
2. Немає метаданих: print не додає автоматично час події (timestamp), назву модуля чи номер рядка.
3. Неможливо відфільтрувати: у продакшні не можна «вимкнути налагоджувальний вивід», окрім як вручну видаляти рядки з коду.

### Вбудований модуль logging
Модуль logging надає 5 стандартних рівнів важливості:
1. DEBUG — детальна інформація для розробника під час налагодження.
2. INFO — підтвердження успішного завершення операцій (старт сервера, обробка замовлення).
3. WARNING — попередження про потенційну проблему, але операція продовжується.
4. ERROR — операція завершилася невдачею через збій.
5. CRITICAL — критичний збій, через який сервіс не може функціонувати далі.""",
                "code_example": """import logging

# Базова конфігурація логера
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)

# Виклик логів різного рівня
logging.info("Сервер ініціалізовано на порту 8000")
logging.warning("Завантаження оперативної пам'яті перевищило 80%")
logging.error("Не вдалося підключитися до кеш-сервера Redis")""",
                "micro_task": {
                    "prompt": "Напишіть функцію format_log_entry(level, message), яка приймає рівень level (наприклад, 'INFO') та повідомлення message, і повертає рядок у форматі f'[{level.upper()}] {message}'. Створіть лог entry = format_log_entry('warning', 'Низький баланс API'). Виведіть entry у консоль.",
                    "starter_code": """# Оголосіть format_log_entry(level, message)
# Створіть entry = format_log_entry('warning', 'Низький баланс API')
# Виведіть entry
""",
                    "test_code": """assert 'format_log_entry' in locals(), "Оголосіть format_log_entry"
assert format_log_entry('info', 'start') == '[INFO] start'
assert entry == '[WARNING] Низький баланс API'
""",
                    "solution_code": """def format_log_entry(level, message):
    return f"[{level.upper()}] {message}"

entry = format_log_entry("warning", "Низький баланс API")
print(entry)
""",
                    "solution_explanation": "Функція форматує рівень логу у верхній регістр та формує стандартизований префікс повідомлення.",
                    "acceptance_criteria": [
                        "Оголошено функцію format_log_entry",
                        "Створено змінну entry",
                        "Виведено '[WARNING] Низький баланс API' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def format_log_entry(level, message): return f'[{level.upper()}] {message}'."
                        },
                        {
                            "level": 2,
                            "content": "Створіть entry = format_log_entry('warning', 'Низький баланс API') та print(entry)."
                        }
                    ]
                }
            },
            {
                "title": "Типові винятки та стратегії їх усунення",
                "content": """Розуміння найчастіших помилок Python скорочує час налагодження в рази:

1. TypeError — спроба виконати дію над несумісними типами (наприклад, додати число до рядка "10" + 5 або викликати об'єкт, який не є функцією).
2. ValueError — тип аргументу правильний, але саме значення неприпустиме (наприклад, int("abc")).
3. KeyError — спроба отримати значення за ключем, якого немає у словнику (рішення: використовувати .get()).
4. IndexError — звернення за індексом, що перевищує довжину списку (рішення: перевіряти len або використовувати зрізи).
5. AttributeError — спроба звернутися до атрибута чи методу, якого немає в даного типу об'єкта (наприклад, викликати .strip() у числа int або у None).""",
                "code_example": """# Захисна обробка типових помилок під час парсингу даних
def parse_user_input(raw_data):
    if not isinstance(raw_data, dict):
        return None
    try:
        raw_age = raw_data.get("age")
        if raw_age is None:
            return None
        return int(raw_age)
    except (ValueError, TypeError):
        return None

print("Валідні дані:", parse_user_input({"age": "25"}))
print("Некоректне значення:", parse_user_input({"age": "двадцять"}))
print("Відсутнє поле:", parse_user_input({}))""",
                "micro_task": {
                    "prompt": "Напишіть функцію safe_lookup(mapping, key, default_value=None), яка безпечно повертає значення з словника mapping за ключем key. Якщо виникає KeyError або mapping is None, поверніть default_value. Протестуйте: res = safe_lookup({'status': 200}, 'missing_code', 404). Виведіть res у консоль.",
                    "starter_code": """# Оголосіть safe_lookup(mapping, key, default_value=None)
# Отримайте res = safe_lookup({'status': 200}, 'missing_code', 404)
# Виведіть res
""",
                    "test_code": """assert 'safe_lookup' in locals(), "Оголосіть safe_lookup"
assert safe_lookup({'a': 1}, 'a') == 1
assert safe_lookup({'a': 1}, 'b', 'not_found') == 'not_found'
assert safe_lookup(None, 'b', 'safe') == 'safe'
assert res == 404
""",
                    "solution_code": """def safe_lookup(mapping, key, default_value=None):
    if mapping is None:
        return default_value
    try:
        return mapping[key]
    except KeyError:
        return default_value

res = safe_lookup({"status": 200}, "missing_code", 404)
print(res)
""",
                    "solution_explanation": "Функція перевіряє None та перехоплює KeyError, забезпечуючи безпечне повернення резервного значення.",
                    "acceptance_criteria": [
                        "Створено функцію safe_lookup",
                        "Обробляє None та KeyError",
                        "Створено змінну res зі значенням 404",
                        "Виведено 404 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Перевірте if mapping is None: return default_value. Далі у try: return mapping[key] except KeyError: return default_value."
                        },
                        {
                            "level": 2,
                            "content": "Викличте res = safe_lookup({'status': 200}, 'missing_code', 404) та print(res)."
                        }
                    ]
                }
            },
            {
                "title": "Структуроване логування подій бекенду",
                "content": """У розподілених сервісах та мікросервісних архітектурах логи збираються автоматичними системами (Elasticsearch, Loki, CloudWatch). Такі системи вимагають, щоб кожен рядок логу був структурованим (зазвичай у форматі JSON або списку ключ-значення), а не простим текстом.

### Ключові поля структурованого логу:
- timestamp — точний час події у форматі UTC.
- level — рівень логу (INFO, ERROR тощо).
- service — назва сервісу-відправника.
- trace_id або request_id — унікальний ідентифікатор запиту для відстеження шляху користувача крізь усі мікросервіси.
- message — опис події.
- extra / payload — словник із контекстними даними.""",
                "code_example": """import json

# Формування структурованого JSON-логу
def create_json_log(event_name, status, user_id=None):
    log_dict = {
        "service": "billing-api",
        "event": event_name,
        "status": status,
        "user_id": user_id
    }
    return json.dumps(log_dict, ensure_ascii=False)

print(create_json_log("PAYMENT_ATTEMPT", "SUCCESS", 4021))""",
                "micro_task": {
                    "prompt": "Створіть словник структурованого логу log_payload з полями: 'service': 'auth', 'event': 'LOGIN_SUCCESS', 'user_id': 884. Створіть змінну is_successful_event = (log_payload['event'] == 'LOGIN_SUCCESS'). Виведіть is_successful_event у консоль.",
                    "starter_code": """# Створіть log_payload
# Створіть is_successful_event
# Виведіть is_successful_event
""",
                    "test_code": """assert 'log_payload' in locals(), "Створіть log_payload"
assert log_payload['service'] == 'auth'
assert log_payload['event'] == 'LOGIN_SUCCESS'
assert is_successful_event is True
""",
                    "solution_code": """log_payload = {
    "service": "auth",
    "event": "LOGIN_SUCCESS",
    "user_id": 884
}

is_successful_event = (log_payload["event"] == "LOGIN_SUCCESS")
print(is_successful_event)
""",
                    "solution_explanation": "Словник зберігає структуровані атрибути події бекенду, які легко аналізувати програмно.",
                    "acceptance_criteria": [
                        "Створено словник log_payload",
                        "Створено змінну is_successful_event зі значенням True",
                        "Виведено True у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Створіть log_payload = {'service': 'auth', 'event': 'LOGIN_SUCCESS', 'user_id': 884}."
                        },
                        {
                            "level": 2,
                            "content": "Далі is_successful_event = (log_payload['event'] == 'LOGIN_SUCCESS') та print(is_successful_event)."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-11",
        "node_id": "python-core",
        "title": "Чистий код, стандарти PEP 8 та типізація",
        "outcome": "Опануєте правила стандарту коду PEP 8, анотації типів (Type Hints у Python 3.10+), написання змістовних Docstrings та інструменти автоматичної перевірки якості коду.",
        "sequence": 11,
        "steps": [
            {
                "title": "Стандарти стилю коду PEP 8: відступи, довжина та імпорти",
                "content": """PEP 8 (Python Enhancement Proposal 8) — це офіційний посібник зі стилю написання коду на Python. Дотримання PEP 8 робить код команди єдиним, легким для читання та підтримки.

### Головні правила PEP 8:
1. Відступи: завжди рівно 4 пробіли на рівень вкладеності. Табуляція категорично заборонена.
2. Довжина рядка: не більше 79-88 символів. Довгі вирази розбиваються на декілька рядків усередині круглих дужок.
3. Пробіли навколо операторів: один пробіл з обох боків від бінарних операторів (+, -, =, ==, !=, in, and). Проте при передачі значення за замовчуванням у функції пробіли НЕ ставляться: def fn(timeout=30).
4. Організація імпортів:
   - Розділяються на три блоки: 1) стандартна бібліотека, 2) сторонні пакети, 3) локальні модулі проекту.
   - Кожен імпорт в окремому рядку.""",
                "code_example": """# Приклад коду за всіма правилами PEP 8
class DatabaseManager:
    DEFAULT_TIMEOUT_SECONDS = 30

    def __init__(self, connection_string, max_pool_size=10):
        self.connection_string = connection_string
        self.max_pool_size = max_pool_size

    def is_pool_available(self, current_active_connections):
        return current_active_connections < self.max_pool_size""",
                "micro_task": {
                    "prompt": "Оголосіть константу MAX_RETRIES = 5 згідно з PEP 8 (великі літери через підкреслення). Напишіть функцію can_retry(attempt_count), яка повертає True, якщо attempt_count < MAX_RETRIES, інакше False. Перевірте: result = can_retry(3). Виведіть result у консоль.",
                    "starter_code": """# Оголосіть константу MAX_RETRIES = 5
# Оголосіть функцію can_retry(attempt_count)
# Отримайте result = can_retry(3)
# Виведіть result
""",
                    "test_code": """assert 'MAX_RETRIES' in locals(), "Оголосіть MAX_RETRIES"
assert MAX_RETRIES == 5
assert can_retry(2) is True
assert can_retry(5) is False
assert result is True
""",
                    "solution_code": """MAX_RETRIES = 5

def can_retry(attempt_count):
    return attempt_count < MAX_RETRIES

result = can_retry(3)
print(result)
""",
                    "solution_explanation": "Константа рівня модуля іменована великими літерами, а функція використовує ідіоматичне порівняння.",
                    "acceptance_criteria": [
                        "Створено константу MAX_RETRIES = 5",
                        "Створено функцію can_retry",
                        "Створено result зі значенням True",
                        "Виведено True у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть MAX_RETRIES = 5, потім def can_retry(attempt_count): return attempt_count < MAX_RETRIES."
                        },
                        {
                            "level": 2,
                            "content": "Викличте result = can_retry(3) та print(result)."
                        }
                    ]
                }
            },
            {
                "title": "Анотації типів (Type Hints) у сучасному Python",
                "content": """Починаючи з Python 3.5 та особливо 3.10+, стандартною практикою в бекенді стало використання анотацій типів (Type Hints).

### Навіщо потрібні Type Hints?
1. Автодоповнення та підказки в IDE: редактор знає точний тип об'єкта та його доступні методи.
2. Автоматична валідація у фреймворках: фреймворки на кшталт FastAPI та Pydantic використовують type hints для автоматичної валідації запитів клієнтів.
3. Документування: тип аргументу одразу зрозумілий без читання реалізації.

### Синтаксис
- Аргументи позначаються двокрапкою: `param: int`
- Повернене значення стрілкою: `-> str`
- Сучасний синтаксис об'єднання типів (Python 3.10+): `int | None` замість старого `Optional[int]`, `list[str]` замість `List[str]`.""",
                "code_example": """# Функція з повними анотаціями типів
def calculate_tax(subtotal: float, tax_rate: float = 0.2) -> float:
    return subtotal * tax_rate

def format_user_tags(tags: list[str]) -> str:
    return ", ".join(tags)

order_tax: float = calculate_tax(1000.0)
tag_string: str = format_user_tags(["python", "backend"])

print("Розрахований податок:", order_tax)
print("Рядок тегів:", tag_string)""",
                "micro_task": {
                    "prompt": "Напишіть функцію greet_user(name: str, is_admin: bool = False) -> str з явними анотаціями типів. Якщо is_admin дорівнює True, функція повинна повертати f'Вітаємо, адміністраторе {name}!', інакше f'Вітаємо, {name}!'. Викличте msg = greet_user('Олена', is_admin=True) та виведіть msg у консоль.",
                    "starter_code": """# Оголосіть greet_user(name: str, is_admin: bool = False) -> str
# Створіть msg = greet_user('Олена', is_admin=True)
# Виведіть msg
""",
                    "test_code": """assert 'greet_user' in locals(), "Оголосіть greet_user"
assert greet_user('Іван') == 'Вітаємо, Іван!'
assert msg == 'Вітаємо, адміністраторе Олена!'
""",
                    "solution_code": """def greet_user(name: str, is_admin: bool = False) -> str:
    if is_admin:
        return f"Вітаємо, адміністраторе {name}!"
    return f"Вітаємо, {name}!"

msg = greet_user("Олена", is_admin=True)
print(msg)
""",
                    "solution_explanation": "Функція використовує сучасні анотації str, bool та повертає відповідне привітання в залежності від прапорця.",
                    "acceptance_criteria": [
                        "Використано анотації name: str, is_admin: bool, -> str",
                        "Створено msg зі значенням 'Вітаємо, адміністраторе Олена!'",
                        "Виведено msg у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У заголовку функції напишіть def greet_user(name: str, is_admin: bool = False) -> str:."
                        },
                        {
                            "level": 2,
                            "content": "У тілі if is_admin: return f'Вітаємо, адміністраторе {name}!' else return f'Вітаємо, {name}!'."
                        }
                    ]
                }
            },
            {
                "title": "Документування коду через рядки документації (Docstrings)",
                "content": """Docstrings — це текстові рядки у потрійних лапках `\"\"\"`, розташовані безпосередньо під заголовком модуля, класу чи функції. Вони пояснюють, ЩО робить функція, які аргументи вона очікує та що повертає.

### Структура гарного Docstring:
1. Однорядковий стислий опис призначення функції.
2. Секція Args: опис кожного вхідного параметра.
3. Секція Returns: опис значення, яке повертає функція.
4. Секція Raises: список можливих винятків, які може викинути функція.

Документація доступна через атрибут `func.__doc__` або вбудовану довідку `help(func)`.""",
                "code_example": """def hash_password(plain_password: str, salt_rounds: int = 10) -> str:
    \"\"\"Хешує пароль користувача для безпечного збереження в базі даних.

    Args:
        plain_password: Текстовий пароль, введений користувачем.
        salt_rounds: Кількість раундів солі для посилення стійкості хешу.

    Returns:
        Згенерований безпечний хеш пароля.
    \"\"\"
    return f"hash_{plain_password}_{salt_rounds}"

print("Документація функції:")
print(hash_password.__doc__)""",
                "micro_task": {
                    "prompt": "Напишіть функцію get_square(n: int) -> int з рядком документації 'Повертає квадрат переданого цілого числа.'. Функція повинна повертати n * n. Створіть doc = get_square.__doc__.strip(). Виведіть doc у консоль.",
                    "starter_code": """# Оголосіть get_square з docstring
# Отримайте doc = get_square.__doc__.strip()
# Виведіть doc
""",
                    "test_code": """assert 'get_square' in locals(), "Оголосіть get_square"
assert get_square(4) == 16
assert doc == 'Повертає квадрат переданого цілого числа.'
""",
                    "solution_code": """def get_square(n: int) -> int:
    \"\"\"Повертає квадрат переданого цілого числа.\"\"\"
    return n * n

doc = get_square.__doc__.strip()
print(doc)
""",
                    "solution_explanation": "Рядок документації описує роботу функції та автоматично зберігається в атрибуті __doc__.",
                    "acceptance_criteria": [
                        "Створено get_square з Docstring",
                        "doc дорівнює 'Повертає квадрат переданого цілого числа.'",
                        "Виведено doc у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Одразу після def get_square(n: int) -> int: додайте рядок у потрійних лапках \"\"\"Повертає квадрат переданого цілого числа.\"\"\"."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть doc = get_square.__doc__.strip() та print(doc)."
                        }
                    ]
                }
            },
            {
                "title": "Інструменти перевірки якості: лінтер Ruff та статичний аналіз Mypy",
                "content": """У сучасній розробці ручна перевірка стилю замінена автоматизованими інструментами, які інтегруються в редактор коду (VS Code) та CI/CD конвеєри.

### Ruff
Ruff — це ультрашвидкий лінтер та форматер для Python, написаний на Rust. Він замінює собою десятки застарілих інструментів (flake8, black, isort). За мілісекунди Ruff знаходить невідповідності PEP 8, невикористані імпорти та потенційні баги.

### Mypy
Mypy — це офіційний статичний аналізатор типів. Він перевіряє всю програму на відповідність type hints ДО її запуску, виявляючи помилки на кшталт передачі None туди, де очікується рядок, без запуску сервера.""",
                "code_example": """# Код, який проходить перевірку Ruff та Mypy без жодних зауважень
def parse_positive_integer(raw_value: str) -> int | None:
    \"\"\"Безпечно парсить рядок у додатне ціле число.\"\"\"
    try:
        parsed = int(raw_value)
        return parsed if parsed > 0 else None
    except ValueError:
        return None

valid_number = parse_positive_integer("42")
invalid_number = parse_positive_integer("-10")

print("Валідне число:", valid_number)
print("Некоректне число:", invalid_number)""",
                "micro_task": {
                    "prompt": "Оголосіть функцію is_valid_port(port: int) -> bool, яка перевіряє, чи знаходиться порт у валідному діапазоні від 1 до 65535 включно (1 <= port <= 65535). Протестуйте: check_1 = is_valid_port(8080), check_2 = is_valid_port(70000). Виведіть check_1 та check_2 через кому.",
                    "starter_code": """# Оголосіть is_valid_port(port: int) -> bool
# Отримайте check_1 та check_2
# Виведіть їх через кому
""",
                    "test_code": """assert 'is_valid_port' in locals(), "Оголосіть is_valid_port"
assert is_valid_port(80) is True
assert is_valid_port(0) is False
assert is_valid_port(65536) is False
assert check_1 is True and check_2 is False
""",
                    "solution_code": """def is_valid_port(port: int) -> bool:
    return 1 <= port <= 65535

check_1 = is_valid_port(8080)
check_2 = is_valid_port(70000)

print(check_1, check_2, sep=", ")
""",
                    "solution_explanation": "Ланцюгове порівняння 1 <= port <= 65535 перевіряє належність цілого числа до допустимого діапазону портів TCP/UDP.",
                    "acceptance_criteria": [
                        "Створено функцію is_valid_port з анотаціями",
                        "check_1 дорівнює True",
                        "check_2 дорівнює False",
                        "Виведено 'True, False'"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def is_valid_port(port: int) -> bool: return 1 <= port <= 65535."
                        },
                        {
                            "level": 2,
                            "content": "Викличте check_1 = is_valid_port(8080), check_2 = is_valid_port(70000) та print(check_1, check_2, sep=', ')."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-12",
        "node_id": "python-core",
        "title": "Архітектурна декомпозиція та Pattern Matching",
        "outcome": "Опануєте принципи декомпозиції коду (Single Responsibility), побудову чистих конвеєрів обробки даних без побічних ефектів та синтаксис структурного співставлення шаблонів match / case у Python 3.10+.",
        "sequence": 12,
        "steps": [
            {
                "title": "Принцип єдиної відповідальності (Single Responsibility)",
                "content": """Головна відмінність коду junior-розробника від досвідченого інженера полягає в архітектурі функцій:
- Антипаттерн («Божественна функція»): одна функція на 150 рядків, яка одночасно читає файл, валідує поля, рахує ціну, надсилає email і пише в базу даних. Такий код неможливо протестувати чи змінити без внесення нових багів.
- Найкраща практика: кожна функція повинна мати РІВНО ОДНУ зону відповідальності (робити одну річ і робити її добре).""",
                "code_example": """# Декомпозований конвеєр обробки замовлення
def validate_cart(items):
    return len(items) > 0

def calculate_subtotal(items):
    return sum(item["price"] * item["qty"] for item in items)

def apply_promo(subtotal, promo_code):
    if promo_code == "WELCOME":
        return subtotal * 0.9
    return subtotal

sample_cart = [{"price": 200, "qty": 2}, {"price": 100, "qty": 1}]
if validate_cart(sample_cart):
    raw_total = calculate_subtotal(sample_cart)
    discounted = apply_promo(raw_total, "WELCOME")
    print("Фінальна вартість замовлення:", discounted)""",
                "micro_task": {
                    "prompt": "Напишіть дві окремі функції: 1) extract_username(email: str) -> str, яка повертає частину email до символу '@' (за допомогою email.split('@')[0]); 2) format_greeting(username: str) -> str, яка повертає f'Привіт, {username}!'. Протестуйте: name = extract_username('alex@site.com'), greeting = format_greeting(name). Виведіть greeting у консоль.",
                    "starter_code": """# Оголосіть extract_username та format_greeting
# Отримайте name та greeting
# Виведіть greeting
""",
                    "test_code": """assert 'extract_username' in locals() and 'format_greeting' in locals()
assert extract_username('dev@service.org') == 'dev'
assert format_greeting('dev') == 'Привіт, dev!'
assert greeting == 'Привіт, alex!'
""",
                    "solution_code": """def extract_username(email: str) -> str:
    return email.split("@")[0]

def format_greeting(username: str) -> str:
    return f"Привіт, {username}!"

name = extract_username("alex@site.com")
greeting = format_greeting(name)
print(greeting)
""",
                    "solution_explanation": "Кожна функція виконує одну атомарну дію, що дозволяє легко тестувати їх окремо.",
                    "acceptance_criteria": [
                        "Створено extract_username",
                        "Створено format_greeting",
                        "greeting дорівнює 'Привіт, alex!'",
                        "Виведено greeting у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "extract_username: return email.split('@')[0], format_greeting: return f'Привіт, {username}!'."
                        },
                        {
                            "level": 2,
                            "content": "Зв'яжіть їх: name = extract_username('alex@site.com'), greeting = format_greeting(name), print(greeting)."
                        }
                    ]
                }
            },
            {
                "title": "Відокремлення логіки від введення/виведення (I/O)",
                "content": """Усі операції в бекенді поділяються на два принципово різні типи:
1. Чиста бізнес-логіка (Pure Logic) — обчислення, валідація, сортування. Чисті функції завжди детерміновані: для однакових вхідних даних вони завжди повертають однаковий результат і не мають побічних ефектів (Side Effects).
2. Операції введення/виведення (I/O) — запити до бази даних, мережеві виклики HTTP, читання файлів. Вони можуть завершуватися невдачею через збої мережі або диска.

Золоте правило надійної архітектури: ізолюйте чисту логіку від I/O! Логіка повинна тестуватися миттєво без потреби піднімати реальну базу даних чи сервер.""",
                "code_example": """# Чиста функція без I/O: легко тестувати
def compute_balance_status(current_balance, threshold=100.0):
    if current_balance <= 0:
        return "EMPTY"
    elif current_balance < threshold:
        return "LOW"
    return "HEALTHY"

print("Статус 50 грн:", compute_balance_status(50.0))
print("Статус 500 грн:", compute_balance_status(500.0))""",
                "micro_task": {
                    "prompt": "Напишіть чисту функцію is_order_eligible_for_free_shipping(order_total: float, has_membership: bool) -> bool. Доставка безкоштовна (True), якщо order_total >= 1000.0 АБО has_membership is True. В інших випадках False. Протестуйте: res = is_order_eligible_for_free_shipping(600.0, True). Виведіть res у консоль.",
                    "starter_code": """# Оголосіть чисту функцію is_order_eligible_for_free_shipping
# Отримайте res
# Виведіть res
""",
                    "test_code": """assert 'is_order_eligible_for_free_shipping' in locals()
assert is_order_eligible_for_free_shipping(1200.0, False) is True
assert is_order_eligible_for_free_shipping(500.0, False) is False
assert res is True
""",
                    "solution_code": """def is_order_eligible_for_free_shipping(order_total: float, has_membership: bool) -> bool:
    return order_total >= 1000.0 or has_membership

res = is_order_eligible_for_free_shipping(600.0, True)
print(res)
""",
                    "solution_explanation": "Чиста функція приймає всі дані через аргументи та повертає булеве значення без звернення до зовнішніх баз даних чи файлів.",
                    "acceptance_criteria": [
                        "Створено чисту функцію is_order_eligible_for_free_shipping",
                        "res дорівнює True",
                        "Виведено True у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def is_order_eligible_for_free_shipping(order_total: float, has_membership: bool) -> bool: return order_total >= 1000.0 or has_membership."
                        },
                        {
                            "level": 2,
                            "content": "Викличте res = is_order_eligible_for_free_shipping(600.0, True) та print(res)."
                        }
                    ]
                }
            },
            {
                "title": "Структурне співставлення шаблонів (match / case)",
                "content": """Починаючи з версії Python 3.10, з'явився потужний інструмент — Structural Pattern Matching (конструкція match / case).
На відміну від звичайного switch у мовах C або JavaScript, match у Python вміє зіставляти складні структури даних (словники, послідовності, класи) та розпаковувати змінні прямо в шаблоні.

### Синтаксис match / case
```python
def handle_http_status(status_code):
    match status_code:
        case 200:
            return "OK"
        case 404:
            return "Not Found"
        case 500:
            return "Server Error"
        case _:
            return "Unknown"  # символ _ позначає варіант за замовчуванням (wildcard)
```""",
                "code_example": """# Обробка команд від клієнта через match / case
def process_command(command_parts):
    match command_parts:
        case ["GET", resource]:
            return f"Отримання ресурсу: {resource}"
        case ["POST", resource, data]:
            return f"Створення в {resource} з даними: {data}"
        case _:
            return "Непідтримувана команда"

print(process_command(["GET", "/users"]))
print(process_command(["POST", "/items", "{'id': 1}"]))
print(process_command(["UNKNOWN"]))""",
                "micro_task": {
                    "prompt": "Напишіть функцію get_role_access(role: str) -> str за допомогою match / case. Для 'admin' поверніть 'FULL_ACCESS', для 'editor' поверніть 'EDIT_ACCESS', для 'viewer' поверніть 'READ_ACCESS', для всіх інших значень (case _:) поверніть 'NO_ACCESS'. Протестуйте: access = get_role_access('editor'). Виведіть access у консоль.",
                    "starter_code": """# Оголосіть get_role_access(role: str) з match / case
# Отримайте access = get_role_access('editor')
# Виведіть access
""",
                    "test_code": """assert 'get_role_access' in locals()
assert get_role_access('admin') == 'FULL_ACCESS'
assert get_role_access('guest') == 'NO_ACCESS'
assert access == 'EDIT_ACCESS'
""",
                    "solution_code": """def get_role_access(role: str) -> str:
    match role:
        case "admin":
            return "FULL_ACCESS"
        case "editor":
            return "EDIT_ACCESS"
        case "viewer":
            return "READ_ACCESS"
        case _:
            return "NO_ACCESS"

access = get_role_access("editor")
print(access)
""",
                    "solution_explanation": "Конструкція match зіставляє передане значення ролі з шаблонами case та повертає відповідний рівень доступу.",
                    "acceptance_criteria": [
                        "Використано конструкцію match / case",
                        "Оброблені 'admin', 'editor', 'viewer' та wildcard case _",
                        "access дорівнює 'EDIT_ACCESS'",
                        "Виведено 'EDIT_ACCESS' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть match role: case 'admin': return 'FULL_ACCESS' ... case _: return 'NO_ACCESS'."
                        },
                        {
                            "level": 2,
                            "content": "Викличте access = get_role_access('editor') та print(access)."
                        }
                    ]
                }
            },
            {
                "title": "Побудова конвеєрів обробки даних (Data Pipelines)",
                "content": """У бекенді обробка даних зазвичай організовується у вигляді конвеєра (Pipeline): вхідні сирі дані проходять через послідовність кроків:
1. Санітизація (очищення від пробілів та некоректних символів).
2. Валідація (перевірка відповідності формату).
3. Трансформація (перетворення типів та розрахунки).
4. Збереження результату.""",
                "code_example": """def sanitize_input(raw_text: str) -> str:
    return raw_text.strip()

def validate_number(clean_text: str) -> bool:
    return clean_text.isdigit()

def transform_to_int(clean_text: str) -> int:
    return int(clean_text)

# Конвеєр
raw_value = "   4200   "
cleaned = sanitize_input(raw_value)
if validate_number(cleaned):
    final_number = transform_to_int(cleaned)
    print("Успішно оброблено в конвеєрі:", final_number)""",
                "micro_task": {
                    "prompt": "Створіть конвеєр із двох функцій: 1) strip_text(text: str) -> str: викликає text.strip(); 2) make_uppercase(text: str) -> str: викликає text.upper(). Пропустіть рядок '   ready_for_deploy   ' через обидві функції послідовно та збережіть результат у змінну pipeline_result. Виведіть pipeline_result у консоль (має бути 'READY_FOR_DEPLOY').",
                    "starter_code": """# Оголосіть strip_text та make_uppercase
# Пропустіть '   ready_for_deploy   '
# Збережіть у pipeline_result та виведіть
""",
                    "test_code": """assert 'strip_text' in locals() and 'make_uppercase' in locals()
assert pipeline_result == 'READY_FOR_DEPLOY'
""",
                    "solution_code": """def strip_text(text: str) -> str:
    return text.strip()

def make_uppercase(text: str) -> str:
    return text.upper()

raw_input = "   ready_for_deploy   "
pipeline_result = make_uppercase(strip_text(raw_input))
print(pipeline_result)
""",
                    "solution_explanation": "Послідовне застосування strip_text та make_uppercase формує чистий конвеєр трансформації рядка.",
                    "acceptance_criteria": [
                        "Створено strip_text та make_uppercase",
                        "pipeline_result дорівнює 'READY_FOR_DEPLOY'",
                        "Виведено 'READY_FOR_DEPLOY' у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Оголосіть обидві функції та викличте pipeline_result = make_uppercase(strip_text('   ready_for_deploy   '))."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(pipeline_result)."
                        }
                    ]
                }
            }
        ]
    },
    {
        "id": "lesson-python-core-13",
        "node_id": "python-core",
        "title": "Ментальні моделі та прийняття інженерних рішень",
        "outcome": "Опануєте ментальні моделі інженерного мислення: міркування від перших принципів (First Principles), аналіз інженерних компромісів (Trade-offs), захисне програмування (Defensive Programming) та оцінку порядку величин (Fermi Estimation).",
        "sequence": 13,
        "steps": [
            {
                "title": "Мислення від перших принципів (First Principles)",
                "content": """Мислення від перших принципів — це метод вирішення інженерних задач через розбиття проблеми на її найбільш базові, незаперечні істини (фізичні обмеження, алгоритмічну складність, структури пам'яті) замість сліпого копіювання чужих готових рішень за аналогією.

Коли ви стикаєтеся зі складним багом або проблемою продуктивності, запитайте себе:
1. Які точні дані ми маємо на вході?
2. Які операції над пам'яттю та процесором виконує обраний алгоритм?
3. Що є фундаментальним вузьким місцем (диск, мережа, пам'ять чи CPU)?""",
                "code_example": """# Приклад: вибір структури даних на основі перших принципів
# Завдання: перевірити, чи існує ID серед 100 000 користувачів

# Пошук у списку: O(n) — перевіряє кожен елемент послідовно
# Пошук у множині (set): O(1) — миттєвий перехід за хешем

users_set = {101, 204, 509, 882}
target_id = 509

# O(1) перевірка
exists = target_id in users_set
print("Користувача знайдено за O(1) часу:", exists)""",
                "micro_task": {
                    "prompt": "Створіть множину ідентифікаторів active_ids = {10, 20, 30}. Створіть змінну is_target_present = (20 in active_ids). Виведіть is_target_present у консоль.",
                    "starter_code": """# Створіть active_ids = {10, 20, 30}
# Створіть is_target_present
# Виведіть is_target_present
""",
                    "test_code": """assert 'active_ids' in locals()
assert active_ids == {10, 20, 30}
assert is_target_present is True
""",
                    "solution_code": """active_ids = {10, 20, 30}
is_target_present = 20 in active_ids
print(is_target_present)
""",
                    "solution_explanation": "Множина забезпечує перевірку наявності елемента за константний час O(1).",
                    "acceptance_criteria": [
                        "Створено active_ids = {10, 20, 30}",
                        "is_target_present дорівнює True",
                        "Виведено True у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть active_ids = {10, 20, 30}, is_target_present = 20 in active_ids, print(is_target_present)."
                        },
                        {
                            "level": 2,
                            "content": "Завершіть викликом print(is_target_present)."
                        }
                    ]
                }
            },
            {
                "title": "Інженерні компроміси (Trade-offs)",
                "content": """В інженерії програмного забезпечення немає ідеальних рішень — існують лише компроміси (Trade-offs).
Будь-яке технічне рішення покращує одну характеристику системи ціною погіршення іншої:
- Простота коду vs Продуктивність: простий код швидше писати та легше читати, але він може бути повільнішим на великих масштабах.
- Використання оперативної пам'яті (RAM) vs Швидкість CPU: кешування пришвидшує відповіді, але споживає гігабайти пам'яті.
- Нормалізація vs Денормалізація бази даних: нормалізація запобігає дублюванню, але денормалізація зменшує кількість важких JOIN-запитів.

Зрілий інженер завжди розуміє, чим саме він платить за обрану архітектуру.""",
                "code_example": """# Компроміс: кешування результату дорогого розрахунку в пам'яті
calculation_cache = {}

def get_factorial_cached(n):
    if n in calculation_cache:
        return calculation_cache[n]  # Платимо пам'яттю за миттєвий CPU результат
    
    result = 1
    for i in range(1, n + 1):
        result *= i
    calculation_cache[n] = result
    return result

print("Перший розрахунок:", get_factorial_cached(5))
print("З кешу:", get_factorial_cached(5))""",
                "micro_task": {
                    "prompt": "Створіть словник cache = {}. Напишіть функцію get_square_with_cache(n: int) -> int. Якщо n є в cache, поверніть cache[n]. Інакше обчисліть res = n * n, збережіть у cache[n] = res і поверніть res. Протестуйте: val1 = get_square_with_cache(6), val2 = get_square_with_cache(6). Виведіть val2 у консоль.",
                    "starter_code": """cache = {}

# Оголосіть get_square_with_cache(n: int) -> int
# Отримайте val1 та val2
# Виведіть val2
""",
                    "test_code": """assert 'cache' in locals() and 'get_square_with_cache' in locals()
assert get_square_with_cache(4) == 16
assert 4 in cache
assert val2 == 36
""",
                    "solution_code": """cache = {}

def get_square_with_cache(n: int) -> int:
    if n in cache:
        return cache[n]
    res = n * n
    cache[n] = res
    return res

val1 = get_square_with_cache(6)
val2 = get_square_with_cache(6)
print(val2)
""",
                    "solution_explanation": "Функція використовує словник cache для збереження вже обчислених значень, демонструючи компроміс між пам'яттю та часом CPU.",
                    "acceptance_criteria": [
                        "Створено словник cache",
                        "Створено get_square_with_cache",
                        "val2 дорівнює 36",
                        "Виведено 36 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "У тілі перевірте if n in cache: return cache[n], далі res = n * n, cache[n] = res, return res."
                        },
                        {
                            "level": 2,
                            "content": "Викличте val1 = get_square_with_cache(6), val2 = get_square_with_cache(6) та print(val2)."
                        }
                    ]
                }
            },
            {
                "title": "Захисне програмування (Defensive Programming)",
                "content": """Захисне програмування — це підхід, за якого код проектується з урахуванням того, що непередбачувані ситуації та некоректні дані обов'язково виникнуть.

### Принципи захисного коду:
1. Ніколи не довіряйте даним від клієнта (User Input): усі поля форм, заголовки, параметри запитів мають валідуватися на межах системи.
2. Безпечні значення за замовчуванням: якщо параметр відсутній або зламаний, система повинна мати безпечний резервний варіант (fail-safe default).
3. Швидке падіння (Fail Fast): якщо критичні конфігурації (наприклад, пароль до бази або ключ шифрування) відсутні, додаток повинен аварійно зупинитися на старті з чітким повідомленням, а не продовжувати роботу в напівзламаному стані.""",
                "code_example": """# Захисна валідація вхідних параметрів замовлення
def process_order(price, quantity):
    # Рання валідація на межі
    if price <= 0:
        raise ValueError("Ціна товару повинна бути додатною")
    if quantity <= 0:
        raise ValueError("Кількість товару повинна бути більшою за нуль")
    
    return price * quantity

try:
    total = process_order(100, 2)
    print("Успішне замовлення:", total)
    process_order(-50, 1)  # Викликає помилку
except ValueError as err:
    print("Захисний блок спрацював:", err)""",
                "micro_task": {
                    "prompt": "Напишіть функцію safe_divide(numerator: float, denominator: float, fallback: float = 0.0) -> float. Якщо denominator == 0, поверніть fallback. Інакше поверніть numerator / denominator. Перевірте: q1 = safe_divide(10.0, 2.0), q2 = safe_divide(10.0, 0.0). Виведіть q2 у консоль.",
                    "starter_code": """# Оголосіть safe_divide(numerator, denominator, fallback=0.0)
# Отримайте q1 та q2
# Виведіть q2
""",
                    "test_code": """assert 'safe_divide' in locals()
assert safe_divide(10.0, 2.0) == 5.0
assert safe_divide(10.0, 0.0) == 0.0
assert safe_divide(10.0, 0.0, -1.0) == -1.0
assert q2 == 0.0
""",
                    "solution_code": """def safe_divide(numerator: float, denominator: float, fallback: float = 0.0) -> float:
    if denominator == 0:
        return fallback
    return numerator / denominator

q1 = safe_divide(10.0, 2.0)
q2 = safe_divide(10.0, 0.0)
print(q2)
""",
                    "solution_explanation": "Перевірка if denominator == 0 захищає систему від аварійного падіння з помилкою ZeroDivisionError.",
                    "acceptance_criteria": [
                        "Створено safe_divide з перевіркою ділення на нуль",
                        "q2 дорівнює 0.0",
                        "Виведено 0.0 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть if denominator == 0: return fallback else return numerator / denominator."
                        },
                        {
                            "level": 2,
                            "content": "Викличте q1 = safe_divide(10.0, 2.0), q2 = safe_divide(10.0, 0.0) та print(q2)."
                        }
                    ]
                }
            },
            {
                "title": "Оцінки порядків величин (Fermi Estimation)",
                "content": """Оцінка Фермі — це вміння швидко зробити приблизний розрахунок складного інженерного параметра без написання коду, базуючись на порядках величин.

### Сценарій: розрахунок навантаження на бекенд
Уявіть, що бізнес планує запуск акції: 1 000 000 активних користувачів на день.
Як бекенд-інженер оцінює вимоги:
1. Запити в секунду (RPS):
   1 000 000 користувачів * 10 запитів / 86 400 секунд на день ≈ 115 RPS у середньому, з піковим навантаженням ~300-500 RPS.
   Один сервер FastAPI здатний обробляти 1 000+ простих RPS. Отже, одного-двох серверів цілком достатньо!
2. Пам'ять для кешу:
   1 000 000 ключів сесій по 200 байт кожен ≈ 200 Мегабайт RAM у Redis. Це поміститься навіть у найменший хмарний сервер.

Ці прості оцінки рятують компанії від непотрібної перевитрати бюджету на оренду серверів.""",
                "code_example": """# Проста функція оцінки необхідної пам'яті в мегабайтах
def estimate_ram_mb(records_count, bytes_per_record):
    total_bytes = records_count * bytes_per_record
    total_mb = total_bytes / (1024 * 1024)
    return total_mb

users = 500_000
record_size = 250  # байт на одного користувача
needed_mb = estimate_ram_mb(users, record_size)
print(f"Необхідно пам'яті: {needed_mb:.1f} MB")""",
                "micro_task": {
                    "prompt": "Напишіть функцію estimate_daily_requests(users_count: int, requests_per_user: int = 5) -> int, яка повертає загальну кількість запитів на день: users_count * requests_per_user. Розрахуйте requests = estimate_daily_requests(20000). Виведіть requests у консоль (має бути 100000).",
                    "starter_code": """# Оголосіть estimate_daily_requests(users_count, requests_per_user=5)
# Отримайте requests = estimate_daily_requests(20000)
# Виведіть requests
""",
                    "test_code": """assert 'estimate_daily_requests' in locals()
assert estimate_daily_requests(1000) == 5000
assert estimate_daily_requests(1000, 10) == 10000
assert requests == 100000
""",
                    "solution_code": """def estimate_daily_requests(users_count: int, requests_per_user: int = 5) -> int:
    return users_count * requests_per_user

requests = estimate_daily_requests(20000)
print(requests)
""",
                    "solution_explanation": "Функція розраховує щоденний обсяг навантаження для оцінки необхідної пропускної здатності серверів.",
                    "acceptance_criteria": [
                        "Створено функцію estimate_daily_requests",
                        "requests дорівнює 100000",
                        "Виведено 100000 у консоль"
                    ],
                    "hints": [
                        {
                            "level": 1,
                            "content": "Напишіть def estimate_daily_requests(users_count: int, requests_per_user: int = 5) -> int: return users_count * requests_per_user."
                        },
                        {
                            "level": 2,
                            "content": "Викличте requests = estimate_daily_requests(20000) та print(requests)."
                        }
                    ]
                }
            }
        ]
    }
]
