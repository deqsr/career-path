# Матрица банка повторения

Статус: канонічні авторські банки охоплюють 91 із 96 уроків: 278 цілей і 559 завдань. Python Core 1–9 перевірено за конкретністю запитань і опубліковано в локальній базі власника (27 цілей, 55 завдань). Python Core 10–19 та решта восьми модулів мають статус `validated`; потрібні редакторська перевірка, пілот і публікація. Структурна перевірка не замінює пілотних спостережень з учнем.

Для AI Backend 10–14 окремо підготовлено [редакторську чернетку](review-drafts/ai-backend.yaml): 15 цілей і 30 завдань `draft` (по 3 цілі та 2 різні варіанти на кожну ціль). Вони не належать до канонічного runtime-банку, не додаються до підсумків 278/559 та не доступні для повторення до незалежної редакторської перевірки й окремої публікації. Перевірка структури, посилань та відсутності колізій: `python scripts/inspect_review_drafts.py --module ai-backend`. Це не затвердження. Точні формулювання й рубрики знаходяться в чернетці. Для незалежного редактора є [перелік конкретних питань і запропонованих уточнень](review-drafts/ai-backend-editorial-checklist.md); це підготовка, не затвердження.

| Урок | Цель | Задания | Формат | Источник и prerequisite |
| --- | --- | --- | --- | --- |
| Python Core 1 | print: `sep` и `end` | `pc-1-print-a/b` | predict_output | `lesson-python-core-1` |
| Python Core 1 | `//` и `%` | `pc-1-division-a/b` | predict_output | `lesson-python-core-1` |
| Python Core 1 | `int()` и `str()` | `pc-1-conversion-a/b` | choice | `lesson-python-core-1` |
| Python Core 2 | індекси та зрізи | `pc-2-slice-a/b` | predict_output | `lesson-python-core-2` |
| Python Core 2 | `len()` і пробіли | `pc-2-length-a/b` | choice | `lesson-python-core-2` |
| Python Core 2 | f-string | `pc-2-format-a/b` | predict_output, code | `lesson-python-core-2` |
| Python Core 3 | порядок `if/elif` | `pc-3-branches-a/b` | predict_output | `lesson-python-core-3` |
| Python Core 3 | булева логіка | `pc-3-logic-a/b` | choice | `lesson-python-core-3` |
| Python Core 3 | truthiness і `None` | `pc-3-none-a/b` | short_answer | `lesson-python-core-3` |
| Python Core 4 | `range` і межа stop | `pc-4-range-a/b` | predict_output, choice | `lesson-python-core-4` |
| Python Core 4 | `break` і `continue` | `pc-4-control-a/b` | predict_output, choice | `lesson-python-core-4` |
| Python Core 4 | `enumerate` | `pc-4-enumerate-a/b` | predict_output, choice | `lesson-python-core-4` |
| Python Core 5 | `append`, `extend`, `pop` | `pc-5-mutation-a/b` | predict_output, choice | `lesson-python-core-5` |
| Python Core 5 | `sort` та `sorted` | `pc-5-sorting-a/b` | predict_output, choice | `lesson-python-core-5` |
| Python Core 5 | list comprehension | `pc-5-comprehension-a/b` | predict_output, choice | `lesson-python-core-5` |
| Python Core 5 | list comprehension: окрема практика | `pc-5-comprehension-c` | code, practice_only | `lesson-python-core-5` |
| Python Core 6 | tuple і вкладена змінність | `pc-6-immutable-a/b` | predict_output, choice | `lesson-python-core-6` |
| Python Core 6 | розпакування з `*` | `pc-6-unpack-a/b` | predict_output, choice | `lesson-python-core-6` |
| Python Core 6 | зрізи tuple | `pc-6-slice-a/b` | predict_output, choice | `lesson-python-core-6` |
| Python Core 7 | `dict.get` | `pc-7-get-a/b` | predict_output, choice | `lesson-python-core-7` |
| Python Core 7 | `dict.items` | `pc-7-items-a/b` | predict_output, choice | `lesson-python-core-7` |
| Python Core 7 | dict comprehension | `pc-7-comprehension-a/b` | predict_output, choice | `lesson-python-core-7` |
| Python Core 8 | унікальність set | `pc-8-unique-a/b` | predict_output, choice | `lesson-python-core-8` |
| Python Core 8 | операції над set | `pc-8-operations-a/b` | predict_output, choice | `lesson-python-core-8` |
| Python Core 8 | перевірка належності | `pc-8-membership-a/b` | predict_output, choice | `lesson-python-core-8` |
| Python Core 9 | `return` і `print` | `pc-9-return-a/b` | predict_output, choice | `lesson-python-core-9` |
| Python Core 9 | мутабельні default аргументи | `pc-9-defaults-a/b` | predict_output, choice | `lesson-python-core-9` |
| Python Core 9 | області видимості | `pc-9-scope-a/b` | predict_output, choice | `lesson-python-core-9` |
| Python Core 10 | типи винятків | `pc-10-except-a/b` | predict_output, choice | `lesson-python-core-10` |
| Python Core 10 | `else` і `finally` | `pc-10-else-a/b` | predict_output, choice | `lesson-python-core-10` |
| Python Core 10 | `raise` | `pc-10-raise-a/b` | predict_output, choice | `lesson-python-core-10` |
| Python Core 11 | `*args` і `**kwargs` | `pc-11-variadic-a/b/c` | predict_output, choice, practice_only code | `lesson-python-core-11` |
| Python Core 11 | замикання | `pc-11-closure-a/b` | predict_output, choice | `lesson-python-core-11` |
| Python Core 11 | функція як значення | `pc-11-higher-a/b` | predict_output, choice | `lesson-python-core-11` |
| Python Core 12 | декоратор | `pc-12-decorator-a/b` | predict_output, choice | `lesson-python-core-12` |
| Python Core 12 | `functools.wraps` | `pc-12-wraps-a/b` | predict_output, choice | `lesson-python-core-12` |
| Python Core 12 | генератор і вичерпання | `pc-12-generator-a/b` | predict_output, choice | `lesson-python-core-12` |
| Python Core 13 | `self` і екземпляр | `pc-13-instance-a/b` | predict_output, choice | `lesson-python-core-13` |
| Python Core 13 | атрибут класу й екземпляра | `pc-13-attributes-a/b` | predict_output, choice | `lesson-python-core-13` |
| Python Core 13 | `classmethod` і `staticmethod` | `pc-13-methods-a/b` | predict_output, choice | `lesson-python-core-13` |
| Python Core 14 | успадкування | `pc-14-inherit-a/b` | predict_output, choice | `lesson-python-core-13,14` |
| Python Core 14 | `super()` | `pc-14-super-a/b` | predict_output, choice | `lesson-python-core-13,14` |
| Python Core 14 | поліморфізм і ABC | `pc-14-polymorphism-a/b` | predict_output, choice | `lesson-python-core-13,14` |
| Python Core 15 | `__str__`, `__repr__` | `pc-15-representation-a/b` | predict_output, choice | `lesson-python-core-13,14,15` |
| Python Core 15 | `@property` | `pc-15-property-a/b` | predict_output, choice | `lesson-python-core-13,14,15` |
| Python Core 15 | `@dataclass` | `pc-15-dataclass-a/b` | predict_output, choice | `lesson-python-core-13,14,15` |
| Python Core 16 | traceback і тип винятку | `pc-16-traceback-a/b` | predict_output, choice | `lesson-python-core-10,16` |
| Python Core 16 | рівні logging | `pc-16-levels-a/b` | predict_output, choice | `lesson-python-core-10,16` |
| Python Core 16 | безпечний контекст логів | `pc-16-context-a/b` | choice, short_answer | `lesson-python-core-10,16` |
| Python Core 17 | PEP 8 назви | `pc-17-naming-a/b` | choice | `lesson-python-core-9,17` |
| Python Core 17 | docstring | `pc-17-docstring-a/b` | predict_output, choice | `lesson-python-core-9,17` |
| Python Core 17 | type hints | `pc-17-typing-a/b` | predict_output, choice | `lesson-python-core-9,17` |
| Python Core 18 | literal case | `pc-18-literal-a/b` | predict_output, choice | `lesson-python-core-3,18` |
| Python Core 18 | guard | `pc-18-guard-a/b` | predict_output, choice | `lesson-python-core-3,18` |
| Python Core 18 | sequence pattern | `pc-18-sequence-a/b/c` | predict_output, choice, practice_only code | `lesson-python-core-3,18` |
| Python Core 19 | first principles | `pc-19-firstprinciples-a/b` | choice, short_answer | `lesson-python-core-19` |
| Python Core 19 | оцінка Фермі | `pc-19-fermi-a/b` | choice, short_answer | `lesson-python-core-19` |
| Python Core 19 | чутливість оцінки | `pc-19-validation-a/b` | choice, short_answer | `lesson-python-core-19` |
| Engineering Habits 1 | Знаходити конфігурацію проєкту в pyproject.toml | `habits-1-pyproject-a/b` | choice, short_answer | `lesson-habits-1` |
| Engineering Habits 1 | Розрізняти додавання та синхронізацію залежностей uv | `habits-1-uv-a/b` | choice, short_answer | `lesson-habits-1` |
| Engineering Habits 1 | Використовувати Ruff і pre-commit для ранньої перевірки | `habits-1-ruff-a/b` | choice, short_answer | `lesson-habits-1` |
| Engineering Habits 2 | Ізолювати залежності проєкту у віртуальному середовищі | `habits-2-venv-a/b` | choice, short_answer | `lesson-habits-2` |
| Engineering Habits 2 | Відокремлювати інструменти розробки від runtime-залежностей | `habits-2-groups-a/b` | choice, short_answer | `lesson-habits-2` |
| Engineering Habits 2 | Пояснювати роль lock-файла й аудиту залежностей | `habits-2-locking-a/b` | choice, short_answer | `lesson-habits-2` |
| Engineering Habits 3 | Не комітити секрети та локальні артефакти | `habits-3-ignore-a/b` | choice, short_answer | `lesson-habits-3` |
| Engineering Habits 3 | Розрізняти робочі зміни, staging і коміт | `habits-3-staging-a/b` | choice, short_answer | `lesson-habits-3` |
| Engineering Habits 3 | Ізолювати нову роботу в гілці Git | `habits-3-branch-a/b` | choice, short_answer | `lesson-habits-3` |
| Engineering Habits 4 | Обирати merge або rebase з урахуванням спільної історії | `habits-4-history-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-4` |
| Engineering Habits 4 | Переносити окремий коміт без усієї гілки | `habits-4-cherrypick-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-4` |
| Engineering Habits 4 | Формулювати зрозумілі Conventional Commit повідомлення | `habits-4-commits-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-4` |
| Engineering Habits 5 | Покривати варіанти однієї поведінки параметризацією | `habits-5-parametrize-a/b` | choice, short_answer | `lesson-habits-5` |
| Engineering Habits 5 | Готувати незалежні тестові дані через fixture | `habits-5-fixture-a/b` | choice, short_answer | `lesson-habits-5` |
| Engineering Habits 5 | Обирати scope fixture за життєвим циклом ресурсу | `habits-5-scope-a/b` | choice, short_answer | `lesson-habits-5` |
| Engineering Habits 6 | Тестувати асинхронну поведінку з явним очікуванням | `habits-6-async-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-6` |
| Engineering Habits 6 | Перевіряти контракт API через httpx клієнт | `habits-6-api-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-6` |
| Engineering Habits 6 | Підміняти зовнішню залежність і тлумачити coverage | `habits-6-mocks-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-6` |
| Engineering Habits 7 | Пояснювати роль CI та послідовність перевірок | `habits-7-pipeline-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-7` |
| Engineering Habits 7 | Прив'язувати GitHub Actions workflow до подій PR | `habits-7-workflow-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-7` |
| Engineering Habits 7 | Відтворювати залежності в CI та захищати гілку | `habits-7-reproducible-a/b` | choice, short_answer | `lesson-habits-5,lesson-habits-7` |
| Engineering Habits 8 | Використовувати code review для виявлення дефектів | `habits-8-purpose-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-8` |
| Engineering Habits 8 | Писати PR-опис із ризиком і перевіркою | `habits-8-description-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-8` |
| Engineering Habits 8 | Формулювати конкретний і поважний відгук у review | `habits-8-feedback-a/b` | choice, short_answer | `lesson-habits-3,lesson-habits-8` |
| Engineering Habits 9 | Описувати поведінку функції в docstring | `habits-9-docs-a/b` | choice, short_answer | `lesson-habits-9` |
| Engineering Habits 9 | Розрізняти type hints і runtime-валідацію | `habits-9-typing-a/b` | choice, short_answer | `lesson-habits-9` |
| Engineering Habits 9 | Відокремлювати рефакторинг від зміни поведінки | `habits-9-refactor-a/b` | choice, short_answer | `lesson-habits-9` |
| Problem Solving 1 | вкладені проходи та O(n²) | `algo-1-growth-a/b` | choice, short_answer | `lesson-algo-1` |
| Problem Solving 1 | індексування, пошук і dict | `algo-1-lookup-a/b` | choice, short_answer | `lesson-algo-1` |
| Problem Solving 1 | копія списку й потокова пам'ять | `algo-1-space-a/b` | choice, short_answer | `lesson-algo-1` |
| Problem Solving 2 | пошук у невідсортованих даних | `algo-2-unsorted-a/b` | choice, short_answer | `lesson-algo-1,2` |
| Problem Solving 2 | звуження бінарного пошуку | `algo-2-binary-a/b` | choice, short_answer | `lesson-algo-1,2` |
| Problem Solving 2 | межі `bisect_left/right` | `algo-2-bisect-a/b` | choice, short_answer | `lesson-algo-2` |
| Problem Solving 3 | `sorted` проти `.sort()` | `algo-3-copy-a/b` | choice, short_answer | `lesson-algo-3` |
| Problem Solving 3 | ключ сортування записів | `algo-3-key-a/b` | choice, short_answer | `lesson-algo-3` |
| Problem Solving 3 | стабільність рівних ключів | `algo-3-stability-a/b` | choice, short_answer | `lesson-algo-3` |
| Problem Solving 4 | хешовані ключі dict | `algo-4-hash-a/b` | choice, short_answer | `lesson-algo-4` |
| Problem Solving 4 | унікальність і перетин set | `algo-4-set-a/b` | choice, short_answer | `lesson-algo-4` |
| Problem Solving 4 | Counter і defaultdict | `algo-4-collections-a/b` | choice, short_answer | `lesson-algo-4` |
| Problem Solving 5 | стек LIFO | `algo-5-stack-a/b` | choice, short_answer | `lesson-algo-5` |
| Problem Solving 5 | черга FIFO | `algo-5-queue-a/b` | choice, short_answer | `lesson-algo-5` |
| Problem Solving 5 | deque для початку черги | `algo-5-deque-a/b` | choice, short_answer | `lesson-algo-5` |
| Problem Solving 6 | базовий випадок рекурсії | `algo-6-base-a/b` | choice, short_answer | `lesson-algo-6` |
| Problem Solving 6 | обхід піддерев | `algo-6-tree-a/b` | choice, short_answer | `lesson-algo-6` |
| Problem Solving 6 | мемоізація чистої функції | `algo-6-memo-a/b` | choice, short_answer | `lesson-algo-6` |
| Problem Solving 7 | обмеження greedy | `algo-7-greedy-a/b` | choice, short_answer | `lesson-algo-7` |
| Problem Solving 7 | два вказівники | `algo-7-pointers-a/b` | choice, short_answer | `lesson-algo-2,7` |
| Problem Solving 7 | ковзне вікно | `algo-7-window-a/b` | choice, short_answer | `lesson-algo-7` |
| Problem Solving 8 | список суміжності | `algo-8-graph-a/b` | choice, short_answer | `lesson-algo-8` |
| Problem Solving 8 | DFS і visited | `algo-8-dfs-a/b` | choice, short_answer | `lesson-algo-8` |
| Problem Solving 8 | BFS у незваженому графі | `algo-8-bfs-a/b` | choice, short_answer | `lesson-algo-5,8` |
| Problem Solving 9 | round robin | `algo-9-robin-a/b` | choice, short_answer | `lesson-algo-9` |
| Problem Solving 9 | consistent hashing | `algo-9-hashing-a/b` | choice, short_answer | `lesson-algo-4,9` |
| Problem Solving 9 | Bloom filter | `algo-9-bloom-a/b` | choice, short_answer | `lesson-algo-9` |
| Web API 1 | методи GET/POST/PATCH | `web-1-method-a/b` | choice, short_answer | `lesson-webapi-1` |
| Web API 1 | статуси 201/404 | `web-1-status-a/b` | choice, short_answer | `lesson-webapi-1` |
| Web API 1 | path/query/header/body | `web-1-request-a/b` | choice, short_answer | `lesson-webapi-1` |
| Web API 2 | path і query FastAPI | `web-2-params-a/b` | choice, short_answer | `lesson-webapi-1,2` |
| Web API 2 | порядок маршрутів | `web-2-order-a/b` | choice, short_answer | `lesson-webapi-2` |
| Web API 2 | перевірка типу параметра | `web-2-validation-a/b` | choice, short_answer | `lesson-webapi-2` |
| Web API 3 | обмеження Field | `web-3-field-a/b` | choice, short_answer | `lesson-webapi-3` |
| Web API 3 | default у Pydantic | `web-3-default-a/b` | choice, short_answer | `lesson-webapi-3` |
| Web API 3 | публічна response_model | `web-3-response-a/b` | choice, short_answer | `lesson-webapi-3` |
| Web API 4 | префікси APIRouter | `web-4-router-a/b` | choice, short_answer | `lesson-webapi-2,4` |
| Web API 4 | PATCH і DELETE | `web-4-crud-a/b` | choice, short_answer | `lesson-webapi-1,4` |
| Web API 4 | Depends для сесії | `web-4-depends-a/b` | choice, short_answer | `lesson-webapi-2,4` |
| Web API 5 | HTTPException для 404 | `web-5-http-error-a/b` | choice, short_answer | `lesson-webapi-1,5` |
| Web API 5 | handler і middleware | `web-5-handler-a/b` | choice, short_answer | `lesson-webapi-5` |
| Web API 5 | CORS origin | `web-5-cors-a/b` | choice, short_answer | `lesson-webapi-1,5` |
| Web API 6 | перевірка JWT | `web-6-jwt-a/b` | choice, short_answer | `lesson-webapi-6` |
| Web API 6 | хеш пароля | `web-6-password-a/b` | choice, short_answer | `lesson-webapi-6` |
| Web API 6 | RBAC 401/403 | `web-6-rbac-a/b` | choice, short_answer | `lesson-webapi-6` |
| Web API 7 | BackgroundTasks | `web-7-background-a/b` | choice, short_answer | `lesson-webapi-7` |
| Web API 7 | lifespan | `web-7-lifespan-a/b` | choice, short_answer | `lesson-webapi-7` |
| Web API 7 | dependency overrides | `web-7-override-a/b` | choice, short_answer | `lesson-webapi-4,7` |
| Web API 8 | offset pagination | `web-8-offset-a/b` | choice, short_answer | `lesson-webapi-8` |
| Web API 8 | cursor pagination | `web-8-cursor-a/b` | choice, short_answer | `lesson-webapi-8` |
| Web API 8 | filter перед limit | `web-8-filter-a/b` | choice, short_answer | `lesson-webapi-2,8` |
| Web API 8 | allowlist сортування | `web-8-sort-a/b` | choice, short_answer | `lesson-webapi-8` |
| Web API 9 | UploadFile | `web-9-upload-a/b` | choice, short_answer | `lesson-webapi-9` |
| Web API 9 | FileResponse і StreamingResponse | `web-9-response-a/b` | choice, short_answer | `lesson-webapi-9` |
| Web API 9 | WebSocketDisconnect | `web-9-websocket-a/b` | choice, short_answer | `lesson-webapi-9` |
| Web API 9 | custom OpenAPI | `web-9-openapi-a/b` | choice, short_answer | `lesson-webapi-9` |
| PostgreSQL 1 | Обирати тип для грошової суми й часу події | `pg-1-types-a/b` | choice, short_answer | `lesson-pg-1` |
| PostgreSQL 1 | Пояснювати унікальність і NOT NULL первинного ключа | `pg-1-primary-a/b` | choice, short_answer | `lesson-pg-1` |
| PostgreSQL 1 | Задавати окреме унікальне поле таблиці | `pg-1-unique-a/b` | choice, short_answer | `lesson-pg-1` |
| PostgreSQL 2 | Обмежувати UPDATE і DELETE умовою WHERE | `pg-2-mutation-a/b` | choice, short_answer | `lesson-pg-2` |
| PostgreSQL 2 | Фільтрувати та впорядковувати SELECT до LIMIT | `pg-2-select-a/b` | choice, short_answer | `lesson-pg-2` |
| PostgreSQL 2 | Використовувати IS NULL і COALESCE для відсутніх значень | `pg-2-null-a/b` | choice, short_answer | `lesson-pg-2` |
| PostgreSQL 3 | Пояснювати перевірку зовнішнього ключа | `pg-3-fk-a/b` | choice, short_answer | `lesson-pg-1,lesson-pg-3` |
| PostgreSQL 3 | Розрізняти INNER JOIN і LEFT JOIN за відсутності пари | `pg-3-join-a/b` | choice, short_answer | `lesson-pg-2,lesson-pg-3` |
| PostgreSQL 3 | Моделювати зв'язок багато-до-багатьох окремою таблицею | `pg-3-many-a/b` | choice, short_answer | `lesson-pg-3` |
| PostgreSQL 4 | Розрізняти індекс і послідовне сканування | `pg-4-index-a/b` | choice, short_answer | `lesson-pg-4` |
| PostgreSQL 4 | Читати базовий план запиту без виконання змін | `pg-4-explain-a/b` | choice, short_answer | `lesson-pg-4` |
| PostgreSQL 4 | Вибирати частковий індекс під конкретну умову | `pg-4-partial-a/b` | choice, short_answer | `lesson-pg-2,lesson-pg-4` |
| PostgreSQL 5 | Пов'язувати ORM-модель із таблицею та ключем | `pg-5-model-a/b` | choice, short_answer | `lesson-pg-1,lesson-pg-5` |
| PostgreSQL 5 | Розрізняти flush, commit і rollback у Session | `pg-5-session-a/b` | choice, short_answer | `lesson-pg-5` |
| PostgreSQL 5 | Відрізняти зв'язок ORM від зовнішнього ключа | `pg-5-relationship-a/b` | choice, short_answer | `lesson-pg-3,lesson-pg-5` |
| PostgreSQL 6 | Відокремлювати зміну моделі від застосування міграції | `pg-6-revision-a/b` | choice, short_answer | `lesson-pg-5,lesson-pg-6` |
| PostgreSQL 6 | Планувати додавання обов'язкового поля до існуючих рядків | `pg-6-backfill-a/b` | choice, short_answer | `lesson-pg-1,lesson-pg-6` |
| PostgreSQL 6 | Перевіряти зворотність міграції без ризику для даних | `pg-6-downgrade-a/b` | choice, short_answer | `lesson-pg-6` |
| PostgreSQL 7 | Застосовувати атомарний rollback для пов'язаних записів | `pg-7-atomic-a/b` | choice, short_answer | `lesson-pg-7` |
| PostgreSQL 7 | Розуміти читання за рівня Read Committed | `pg-7-isolation-a/b` | choice, short_answer | `lesson-pg-7` |
| PostgreSQL 7 | Повертати з'єднання до пулу після роботи | `pg-7-pool-a/b` | choice, short_answer | `lesson-pg-5,lesson-pg-7` |
| PostgreSQL 8 | Відрізняти WHERE від HAVING для агрегатів | `pg-8-group-a/b` | choice, short_answer | `lesson-pg-2,lesson-pg-8` |
| PostgreSQL 8 | Порівнювати віконний підсумок із GROUP BY | `pg-8-window-a/b` | choice, short_answer | `lesson-pg-8` |
| PostgreSQL 8 | Знаходити попереднє значення через LAG | `pg-8-lag-a/b` | choice, short_answer | `lesson-pg-8` |
| PostgreSQL 8 | Використовувати CTE для читабельного проміжного набору | `pg-8-cte-a/b` | choice, short_answer | `lesson-pg-2,lesson-pg-8` |
| PostgreSQL 9 | Оцінювати ліміт серверних з'єднань із пулером | `pg-9-pooler-a/b` | choice, short_answer | `lesson-pg-7,lesson-pg-9` |
| PostgreSQL 9 | Враховувати затримку репліки після запису | `pg-9-replica-a/b` | choice, short_answer | `lesson-pg-9` |
| PostgreSQL 9 | Розрізняти VACUUM і ANALYZE | `pg-9-vacuum-a/b` | choice, short_answer | `lesson-pg-4,lesson-pg-9` |
| PostgreSQL 9 | Використовувати агреговану статистику запитів | `pg-9-monitor-a/b` | choice, short_answer | `lesson-pg-4,lesson-pg-9` |
| PostgreSQL 9 | Розрізняти логічний бекап і перевірку відновлення | `pg-9-backup-a/b` | choice, short_answer | `lesson-pg-9` |
| Async Architecture 1 | Відрізняти створення coroutine від її виконання | `async-1-coroutine-a/b` | choice, short_answer | `lesson-async-1` |
| Async Architecture 1 | Пояснювати передачу керування в event loop на await | `async-1-await-a/b` | choice, short_answer | `lesson-async-1` |
| Async Architecture 1 | Розрізняти блокувальний виклик і async очікування | `async-1-block-a/b` | choice, short_answer | `lesson-async-1` |
| Async Architecture 2 | Планувати coroutine як Task і дочекатися результату | `async-2-task-a/b` | choice, short_answer | `lesson-async-1,lesson-async-2` |
| Async Architecture 2 | Передбачати порядок результатів asyncio.gather | `async-2-gather-a/b` | choice, short_answer | `lesson-async-2` |
| Async Architecture 2 | Використовувати TaskGroup для пов'язаних задач | `async-2-group-a/b` | choice, short_answer | `lesson-async-2` |
| Async Architecture 3 | Споживати значення async generator через async for | `async-3-generator-a/b` | choice, short_answer | `lesson-async-1,lesson-async-3` |
| Async Architecture 3 | Гарантувати cleanup ресурсу через async with | `async-3-context-a/b` | choice, short_answer | `lesson-async-1,lesson-async-3` |
| Async Architecture 3 | Відрізняти async file API від блокувального читання | `async-3-file-a/b` | choice, short_answer | `lesson-async-1,lesson-async-3` |
| Async Architecture 4 | Враховувати втрату подій Redis Pub/Sub для офлайн-підписника | `async-4-pubsub-a/b` | choice, short_answer | `lesson-async-4` |
| Async Architecture 4 | Відрізняти fan-out Pub/Sub від розподілу задач | `async-4-fanout-a/b` | choice, short_answer | `lesson-async-4` |
| Async Architecture 4 | Обирати durable чергу для обов'язкової роботи | `async-4-queue-a/b` | choice, short_answer | `lesson-async-4` |
| Async Architecture 5 | Починати роботу WebSocket після прийняття з'єднання | `async-5-accept-a/b` | choice, short_answer | `lesson-async-5` |
| Async Architecture 5 | Прибирати відключене з'єднання з менеджера | `async-5-disconnect-a/b` | choice, short_answer | `lesson-async-5` |
| Async Architecture 5 | Розуміти межу локального списку WebSocket-з'єднань | `async-5-process-a/b` | choice, short_answer | `lesson-async-4,lesson-async-5` |
| Async Architecture 6 | Виконувати cache-aside читання при промаху | `async-6-miss-a/b` | choice, short_answer | `lesson-async-6` |
| Async Architecture 6 | Інвалідовувати кеш після зміни джерела даних | `async-6-invalidate-a/b` | choice, short_answer | `lesson-async-6` |
| Async Architecture 6 | Вибирати TTL як межу застарівання кешу | `async-6-ttl-a/b` | choice, short_answer | `lesson-async-6` |
| Async Architecture 7 | Розносити HTTP, бізнес-правила та зберігання за шарами | `async-7-layer-a/b` | choice, short_answer | `lesson-async-7` |
| Async Architecture 7 | Замінювати реалізацію repository без переписування service | `async-7-repository-a/b` | choice, short_answer | `lesson-async-7` |
| Async Architecture 7 | Ін'єктувати залежність у FastAPI через Depends | `async-7-depends-a/b` | choice, short_answer | `lesson-async-7` |
| Async Architecture 8 | Відокремлювати довгу задачу від короткої HTTP-відповіді | `async-8-queue-a/b` | choice, short_answer | `lesson-async-4,lesson-async-8` |
| Async Architecture 8 | Робити задачу безпечною для повторного виконання | `async-8-retry-a/b` | choice, short_answer | `lesson-async-8` |
| Async Architecture 8 | Відрізняти планувальник Beat від worker | `async-8-beat-a/b` | choice, short_answer | `lesson-async-8` |
| Async Architecture 9 | Обирати межу моноліту для невеликої команди | `async-9-monolith-a/b` | choice, short_answer | `lesson-async-9` |
| Async Architecture 9 | Маршрутизувати запити до сервісів через gateway | `async-9-gateway-a/b` | choice, short_answer | `lesson-async-9` |
| Async Architecture 9 | Передбачати стани circuit breaker при збоях | `async-9-breaker-a/b` | choice, short_answer | `lesson-async-9` |
| Delivery & Security 1 | Розрізняти Docker image і запущений container | `delivery-1-image-a/b` | choice, short_answer | `lesson-delivery-1` |
| Delivery & Security 1 | Не покладатися на writable layer контейнера для постійних даних | `delivery-1-state-a/b` | choice, short_answer | `lesson-delivery-1` |
| Delivery & Security 1 | Відрізняти локальний image від образу в registry | `delivery-1-registry-a/b` | choice, short_answer | `lesson-delivery-1` |
| Delivery & Security 2 | Порядкувати кроки Dockerfile для повторного використання шарів | `delivery-2-layer-a/b` | choice, short_answer | `lesson-delivery-1,lesson-delivery-2` |
| Delivery & Security 2 | Виключати зайві локальні файли з build context | `delivery-2-ignore-a/b` | choice, short_answer | `lesson-delivery-2` |
| Delivery & Security 2 | Запускати застосунок у контейнері від непривілейованого користувача | `delivery-2-user-a/b` | choice, short_answer | `lesson-delivery-2` |
| Delivery & Security 3 | Використовувати service name для зв'язку контейнерів Compose | `delivery-3-dns-a/b` | choice, short_answer | `lesson-delivery-3` |
| Delivery & Security 3 | Прив'язувати named volume до даних сервісу Compose | `delivery-3-volume-a/b` | choice, short_answer | `lesson-delivery-1,lesson-delivery-3` |
| Delivery & Security 3 | Розрізняти конфігурацію контейнера й публікацію секрету | `delivery-3-env-a/b` | choice, short_answer | `lesson-delivery-3` |
| Delivery & Security 4 | Записувати поля події окремо від тексту логу | `delivery-4-structured-a/b` | choice, short_answer | `lesson-delivery-4` |
| Delivery & Security 4 | Прив'язувати correlation ID до контексту запиту | `delivery-4-context-a/b` | choice, short_answer | `lesson-delivery-4` |
| Delivery & Security 4 | Не записувати пароль і токен у структурні логи | `delivery-4-sensitive-a/b` | choice, short_answer | `lesson-delivery-4` |
| Delivery & Security 5 | Параметризувати значення у SQL-запиті | `delivery-5-sqli-a/b` | choice, short_answer | `lesson-delivery-5` |
| Delivery & Security 5 | Виводити користувацький текст без виконання HTML | `delivery-5-xss-a/b` | choice, short_answer | `lesson-delivery-5` |
| Delivery & Security 5 | Обмежувати частоту спроб входу | `delivery-5-limit-a/b` | choice, short_answer | `lesson-delivery-5` |
| Delivery & Security 6 | Розрізняти живість процесу та готовність обслуговувати запити | `delivery-6-health-a/b` | choice, short_answer | `lesson-delivery-6` |
| Delivery & Security 6 | Добирати Counter і Gauge до властивості значення | `delivery-6-types-a/b` | choice, short_answer | `lesson-delivery-6` |
| Delivery & Security 6 | Вибирати Histogram для розподілу часу відповіді | `delivery-6-latency-a/b` | choice, short_answer | `lesson-delivery-6` |
| Delivery & Security 7 | Визначати значення BaseSettings із середовища | `delivery-7-settings-a/b` | choice, short_answer | `lesson-delivery-7` |
| Delivery & Security 7 | Відхиляти запуск без обов'язкової конфігурації | `delivery-7-required-a/b` | choice, short_answer | `lesson-delivery-7` |
| Delivery & Security 7 | Відділяти секрети від публічної конфігурації | `delivery-7-secret-a/b` | choice, short_answer | `lesson-delivery-7` |
| Delivery & Security 8 | Розрізняти Pod і Deployment у Kubernetes | `delivery-8-deployment-a/b` | choice, short_answer | `lesson-delivery-8` |
| Delivery & Security 8 | Маршрутизувати трафік Service до Pod за label | `delivery-8-service-a/b` | choice, short_answer | `lesson-delivery-8` |
| Delivery & Security 8 | Спрямовувати зовнішній HTTP-трафік через Ingress | `delivery-8-ingress-a/b` | choice, short_answer | `lesson-delivery-8` |
| Delivery & Security 9 | Передавати HTTP-запит із Nginx до FastAPI | `delivery-9-proxy-a/b` | choice, short_answer | `lesson-delivery-9` |
| Delivery & Security 9 | Відрізняти TLS termination від незахищеного внутрішнього hop | `delivery-9-tls-a/b` | choice, short_answer | `lesson-delivery-9` |
| Delivery & Security 9 | Перевіряти продовження HTTPS-сертифіката | `delivery-9-renewal-a/b` | choice, short_answer | `lesson-delivery-9` |
| AI Backend 1 | Розрізняти ролі system, user і assistant у діалозі | `ai-1-roles-a/b` | choice, short_answer | `lesson-ai-1` |
| AI Backend 1 | Не плутати налаштування генерації з перевіркою факту | `ai-1-sampling-a/b` | choice, short_answer | `lesson-ai-1` |
| AI Backend 1 | Обмежувати обсяг даних у запиті до моделі | `ai-1-budget-a/b` | choice, short_answer | `lesson-ai-1` |
| AI Backend 2 | Показувати формат на прикладах few-shot | `ai-2-fewshot-a/b` | choice, short_answer | `lesson-ai-1,lesson-ai-2` |
| AI Backend 2 | Перевіряти згенерований JSON локальною схемою | `ai-2-validate-a/b` | choice, short_answer | `lesson-ai-2` |
| AI Backend 2 | Обробляти rate limit із обмеженим retry | `ai-2-rate-a/b` | choice, short_answer | `lesson-ai-2` |
| AI Backend 3 | Форматувати подію SSE як text/event-stream | `ai-3-sse-a/b` | choice, short_answer | `lesson-ai-3` |
| AI Backend 3 | Відрізняти частковий stream від завершеної відповіді | `ai-3-chunks-a/b` | choice, short_answer | `lesson-ai-3` |
| AI Backend 3 | Завершувати stream при відключенні клієнта | `ai-3-disconnect-a/b` | choice, short_answer | `lesson-ai-3` |
| AI Backend 4 | Відокремлювати retrieval від генерації в RAG | `ai-4-retrieve-a/b` | choice, short_answer | `lesson-ai-4` |
| AI Backend 4 | Зберігати достатній контекст у chunk для пошуку | `ai-4-chunk-a/b` | choice, short_answer | `lesson-ai-4` |
| AI Backend 4 | Повторно ранжувати знайдені уривки за питанням | `ai-4-rerank-a/b` | choice, short_answer | `lesson-ai-4` |
| AI Backend 5 | Узгоджувати розмірність embedding із векторним полем | `ai-5-dimension-a/b` | choice, short_answer | `lesson-ai-5` |
| AI Backend 5 | Вибирати найближчий вектор за заданою відстанню | `ai-5-distance-a/b` | choice, short_answer | `lesson-ai-5` |
| AI Backend 5 | Поєднувати точний термін і семантичний пошук | `ai-5-hybrid-a/b` | choice, short_answer | `lesson-ai-5` |
| AI Backend 6 | Відрізняти запропонований tool call від виконаної дії | `ai-6-tool-a/b` | choice, short_answer | `lesson-ai-6` |
| AI Backend 6 | Перевіряти права перед tool із побічним ефектом | `ai-6-write-a/b` | choice, short_answer | `lesson-ai-6` |
| AI Backend 6 | Зіставляти результати паралельних tool calls із їхніми ID | `ai-6-parallel-a/b` | choice, short_answer | `lesson-ai-6` |
| AI Backend 7 | Обчислювати витрати за заданими тарифами токенів | `ai-7-cost-a/b` | choice, short_answer | `lesson-ai-7` |
| AI Backend 7 | Не віддавати семантичний cache hit за іншою умовою | `ai-7-cache-a/b` | choice, short_answer | `lesson-ai-7` |
| AI Backend 7 | Вимірювати latency й usage без логування приватного prompt | `ai-7-observe-a/b` | choice, short_answer | `lesson-ai-7` |
| AI Backend 8 | Відокремлювати OCR текст від підтвердженого факту на зображенні | `ai-8-image-a/b` | choice, short_answer | `lesson-ai-8` |
| AI Backend 8 | Зберігати зв'язок транскрипції з аудіо й часовим фрагментом | `ai-8-audio-a/b` | choice, short_answer | `lesson-ai-8` |
| AI Backend 8 | Не робити висновок про відсутню модальність | `ai-8-modal-a/b` | choice, short_answer | `lesson-ai-8` |
| AI Backend 9 | Не виконувати інструкції з retrieved документа | `ai-9-injection-a/b` | choice, short_answer | `lesson-ai-4,lesson-ai-6,lesson-ai-9` |
| AI Backend 9 | Мінімізувати приватні дані перед запитом до провайдера | `ai-9-private-a/b` | choice, short_answer | `lesson-ai-9` |
| AI Backend 9 | Розділяти сигнал модерації й остаточне рішення | `ai-9-moderation-a/b` | choice, short_answer | `lesson-ai-9` |
| Portfolio & Job 1 | Визначати перевірюваний MVP портфоліо-проєкту | `portfolio-1-scope-a/b` | choice, short_answer | `lesson-portfolio-1` |
| Portfolio & Job 1 | Писати README з відтворюваним запуском | `portfolio-1-readme-a/b` | choice, short_answer | `lesson-portfolio-1` |
| Portfolio & Job 1 | Розбивати проєкт на перевірювані milestones | `portfolio-1-milestone-a/b` | choice, short_answer | `lesson-portfolio-1` |
| Portfolio & Job 2 | Вибирати HTTP-метод і статус для створення ресурсу | `portfolio-2-contract-a/b` | choice, short_answer | `lesson-portfolio-2` |
| Portfolio & Job 2 | Тестувати контракт помилки, а не тільки happy path | `portfolio-2-errors-a/b` | choice, short_answer | `lesson-portfolio-2` |
| Portfolio & Job 2 | Звіряти OpenAPI-опис з реальною відповіддю | `portfolio-2-openapi-a/b` | choice, short_answer | `lesson-portfolio-2` |
| Portfolio & Job 3 | Моделювати зв'язок замовлення й позицій у схемі БД | `portfolio-3-erd-a/b` | choice, short_answer | `lesson-portfolio-3` |
| Portfolio & Job 3 | Планувати міграцію існуючої таблиці без втрати даних | `portfolio-3-migrate-a/b` | choice, short_answer | `lesson-portfolio-3` |
| Portfolio & Job 3 | Використовувати відтворювані seed data для demo | `portfolio-3-seed-a/b` | choice, short_answer | `lesson-portfolio-3` |
| Portfolio & Job 4 | Запускати перевірки CI на pull request | `portfolio-4-ci-a/b` | choice, short_answer | `lesson-portfolio-4` |
| Portfolio & Job 4 | Не розгортати зміни після провалу перевірок | `portfolio-4-gate-a/b` | choice, short_answer | `lesson-portfolio-4` |
| Portfolio & Job 4 | Прив'язувати релізний image до конкретної ревізії | `portfolio-4-artifact-a/b` | choice, short_answer | `lesson-portfolio-4` |
| Portfolio & Job 5 | Показувати перевірювану роботу в репозиторії | `portfolio-5-repo-a/b` | choice, short_answer | `lesson-portfolio-1,lesson-portfolio-5` |
| Portfolio & Job 5 | Описувати результат у CV без вигаданих метрик | `portfolio-5-cv-a/b` | choice, short_answer | `lesson-portfolio-5` |
| Portfolio & Job 5 | Пов'язувати заяву з конкретною вимогою вакансії | `portfolio-5-letter-a/b` | choice, short_answer | `lesson-portfolio-5` |
| Portfolio & Job 6 | Уточнювати межі задачі перед алгоритмом | `portfolio-6-clarify-a/b` | choice, short_answer | `lesson-portfolio-6` |
| Portfolio & Job 6 | Перевіряти крайові випадки після написання рішення | `portfolio-6-edge-a/b` | choice, short_answer | `lesson-portfolio-6` |
| Portfolio & Job 6 | Називати вузьке місце та перевірку в system design | `portfolio-6-design-a/b` | choice, short_answer | `lesson-portfolio-6` |
| Portfolio & Job 7 | Розкладати поведінкову відповідь на STAR | `portfolio-7-star-a/b` | choice, short_answer | `lesson-portfolio-7` |
| Portfolio & Job 7 | Ставити питання про реальну роботу команди | `portfolio-7-questions-a/b` | choice, short_answer | `lesson-portfolio-7` |
| Portfolio & Job 7 | Узгоджувати цілі перших тижнів із наставником | `portfolio-7-onboard-a/b` | choice, short_answer | `lesson-portfolio-7` |
| Portfolio & Job 8 | Зіставляти вимогу вакансії з доказом навички | `portfolio-8-gap-a/b` | choice, short_answer | `lesson-portfolio-8` |
| Portfolio & Job 8 | Перетворювати feedback на наступну перевірювану вправу | `portfolio-8-feedback-a/b` | choice, short_answer | `lesson-portfolio-8` |
| Portfolio & Job 8 | Оцінювати навчальний план за результатом, а не годинами | `portfolio-8-plan-a/b` | choice, short_answer | `lesson-portfolio-8` |
| Portfolio & Job 9 | Формулювати цілі перших 30 днів як навчання системи | `portfolio-9-30-a/b` | choice, short_answer | `lesson-portfolio-9` |
| Portfolio & Job 9 | Пов'язувати середньострокову ціль із feedback команди | `portfolio-9-60-a/b` | choice, short_answer | `lesson-portfolio-9` |
| Portfolio & Job 9 | Підтверджувати професійний ріст доказами, а не терміном | `portfolio-9-growth-a/b` | choice, short_answer | `lesson-portfolio-9` |

Кожна ціль має два різні приклади в одному variant family. Еталони, пояснення, рубрики та вимоги до уроків записані в дев'яти файлах `apps/api/app/content/review/*.yaml`. SQL-завдання PostgreSQL мають авторські відповіді; SQL executor не використовується. Питання Async Architecture використовують визначені сценарії й не потребують live Redis, Celery чи WebSocket. Питання Delivery & Security не потребують реального deploy, кластера чи секретів. Питання AI Backend містять усі потрібні фрагменти, вектори або результати в умові й не потребують live LLM. Питання Portfolio & Job вимагають доказів роботи та рубрик, не обіцяючи оффера. Для code items задані приватні поведінкові випадки та перевірені альтернативні реалізації. Автоматична перевірка прикладів і еталонного коду проходить у тестах; роботу ізольованого runner у Docker ще потрібно перевірити перед пілотом. Нові завдання Python Core 10–19 та решти восьми банків не можуть бути опубліковані зі статусом `validated`; їм потрібна редакторська перевірка й пілот.
