import yaml

def update_python_core():
    yaml_path = 'apps/api/app/content/modules/python-core.yaml'
    with open(yaml_path, 'r', encoding='utf-8') as f:
        data = yaml.safe_load(f)

    tasks = data.get('tasks', [])
    for t in tasks:
        tid = t.get('id')

        if tid == 'py-task-currency-calc':
            t['starter_code'] = (
                "eur_ticket = 120.50\n"
                "usd_per_night = 45.00\n"
                "nights = 5\n\n"
                "eur_to_uah = 43.20\n"
                "usd_to_uah = 41.50\n\n"
                "# ЗАВДАННЯ:\n"
                "# 1. Створіть змінну total_ticket_uah та збережіть у ній вартість квитка у гривнях.\n"
                "# 2. Створіть змінну total_hotel_uah та збережіть у ній повну вартість готелю за всі ночі у гривнях.\n"
                "# 3. Створіть змінну grand_total_uah — сумарний бюджет подорожі (квиток + готель), округлений до 2 знаків: round(..., 2).\n"
                "# 4. Виведіть grand_total_uah у консоль через print().\n\n"
                "# Ваш код починається тут:\n"
            )

        elif tid == 'py-task-user-registry':
            t['brief'] = (
                "У бекенд-сервісах швидкий доступ до профілів користувачів за первинним ключем (ID) — найчастіша операція. "
                "Оскільки лінійний пошук у списках вимагає O(N) часу, кеші та сесійні реєстри реалізують на базі геш-таблиць (dict) "
                "з константним доступом O(1).\n\n"
                "Реалізуйте модуль реєстру користувачів: функцію реєстрації нового користувача із захистом від колізій ID та "
                "функцію безпечного отримання рядкового представлення профілю без викидання винятків KeyError."
            )
            t['starter_code'] = (
                'def register_user(registry: dict, user_id: int, username: str, email: str) -> bool:\n'
                '    """Реєструє нового користувача в registry за ключем user_id.\n'
                '    Якщо user_id вже існує в registry — повертає False (захист від перезапису).\n'
                '    Інакше зберігає словник {"username": username, "email": email} та повертає True.\n'
                '    """\n'
                '    # Реалізуйте логіку перевірки та реєстрації:\n'
                '    pass\n\n'
                'def get_user_display(registry: dict, user_id: int) -> str:\n'
                '    """Повертає рядок \'ID: <user_id>, Username: <username>\'.\n'
                '    Якщо користувача з таким ID немає у registry — повертає \'Користувача не знайдено\'.\n'
                '    """\n'
                '    # Реалізуйте безпечне отримання даних (використайте .get()):\n'
                '    pass\n'
            )

        elif tid == 'py-task-http-query-builder':
            t['brief'] = (
                "При інтеграції з платіжними шлюзами та зовнішніми мікросервісами клієнтський код формує URL Query String із параметрів фільтрації. "
                "Параметри зі значенням None (не вказані користувачем фільтри) повинні відкидатися, щоб не засмічувати запит, "
                "а ключі мають бути обов'язково детерміновано відсортовані за алфавітом — це критично для ефективного HTTP-кешування (Cloudflare, Nginx CDN).\n\n"
                "Реалізуйте функцію build_query_string(params: dict)."
            )
            t['starter_code'] = (
                'def build_query_string(params: dict) -> str:\n'
                '    """Формує URL Query String із словника params.\n'
                '    - Ключі сортуються за алфавітом через sorted(params.keys()).\n'
                '    - Пари, де значення None, ігноруються.\n'
                '    - Якщо дійсних параметрів немає — повертає порожній рядок \'\'.\n'
                '    - Якщо параметри є — рядок починається з \'?\' та розділяється \'&\' (наприклад, \'?limit=10&page=2\').\n'
                '    """\n'
                '    # Реалізуйте алгоритм збірки рядка запиту:\n'
                '    pass\n'
            )

        elif tid == 'py-task-retry-executor':
            t['brief'] = (
                "У розподілених бекенд-архітектурах мережеві збої (короткочасні втрати пакетів, перезавантаження контейнерів, 503 Service Unavailable) "
                "є неминучими. Щоб система не відмовляла клієнтам при разових мікрозбоях, застосовують патерн Retry — автоматичний повтор операції обмежену кількість разів.\n\n"
                "Створіть функцію execute_with_retry, яка симулює виклики віддаленого сервісу в циклі while і повертає номер першої успішної спроби або -1 у разі вичерпання ліміту."
            )
            t['starter_code'] = (
                'def execute_with_retry(responses: list[bool], max_attempts: int = 3) -> int:\n'
                '    """Симулює виконання мережевого запиту з повторними спробами (Retry Pattern).\n'
                '    responses — список булевих статусів симульованих відповідей (True = успіх, False = збій).\n'
                '    Повертає номер спроби (1-indexed: 1, 2, 3), коли вперше отримано True.\n'
                '    Якщо всі max_attempts спроб вичерпано або закінчилися responses без успіху — повертає -1.\n'
                '    """\n'
                '    # Реалізуйте цикл спроб з лічильником:\n'
                '    pass\n'
            )

        elif tid == 'py-task-log-analyzer':
            t['brief'] = (
                "Моніторинг працездатності бекенд-інфраструктури базується на безперервному аналізі Access Logs. "
                "SRE та бекенд-інженери відстежують частотний розподіл кодів відповідей (2xx Success, 4xx Client Error, 5xx Server Error) "
                "та контролюють процент помилок (Error Rate) відповідно до SLA (Service Level Agreement).\n\n"
                "Напишіть функцію analyze_http_statuses(statuses: list[int]), яка підраховує кількість запитів для кожного коду та визначає сумарний відсоток помилок."
            )
            t['starter_code'] = (
                'def analyze_http_statuses(statuses: list[int]) -> dict:\n'
                '    """Аналізує список статусів HTTP відповідей і повертає словник метрик:\n'
                '    {\n'
                '        "counts": {200: 5, 404: 1},  # частота кожного статусу (dict[int, int])\n'
                '        "total": 6,                  # загальна кількість запитів\n'
                '        "error_rate_pct": 16.7       # % статусів >= 400 (округлено до 1 десяткового знака)\n'
                '    }\n'
                '    Якщо передано порожній список, повертає: {"counts": {}, "total": 0, "error_rate_pct": 0.0}.\n'
                '    """\n'
                '    # Реалізуйте частотний підрахунок та розрахунок відсотка помилок:\n'
                '    pass\n'
            )

    # Use representer for multiline strings
    def str_presenter(dumper, data):
        if '\n' in data:
            return dumper.represent_scalar('tag:yaml.org,2002:str', data, style='|')
        return dumper.represent_scalar('tag:yaml.org,2002:str', data)

    yaml.add_representer(str, str_presenter)

    with open(yaml_path, 'w', encoding='utf-8') as f:
        yaml.dump(data, f, allow_unicode=True, sort_keys=False, width=120)

    print("Successfully updated python-core.yaml with multiline literal scalar style!")

if __name__ == '__main__':
    update_python_core()
