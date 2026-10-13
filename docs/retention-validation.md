# Перевірка реалізації сценарію 003

Стан: реалізація триває. Локальний SQLite додаток увімкнено на прохання власника; це не дозвіл на production-публікацію.

## Перевірено локально

| Перевірка | Результат |
| --- | --- |
| `apps/api/.venv/Scripts/python.exe -m pytest apps/api/tests -q --disable-warnings` | 108 passed на одноразовій SQLite; видалення нотатки прибирає приватний текст із чернеток, attempts, feedback і title, залишаючи числову історію; перевірено видалення під час AI-оцінки. Окремо перевірено курсова перевірка коду при `RETENTION_ENABLED=true`, відповідь ізольованого runner та заборона локального fallback у production |
| `apps/api/.venv/Scripts/python.exe scripts/validate_review_content.py --module python-core --lessons 1,2,3` | 9 цілей, 18 завдань пройшли структурну перевірку |
| `apps/api/.venv/Scripts/python.exe scripts/calibrate_retention_grader.py` | 30 позначених відповідей і 60 критеріїв пройшли перевірку схеми та збалансованості |
| `apps/api/.venv/Scripts/python.exe scripts/validate_review_content.py --module python-core` | 57 цілей, 117 завдань (уроки 1–19) пройшли структурну перевірку |
| `apps/api/.venv/Scripts/python.exe scripts/publish_review_catalog.py --module python-core --lessons 1,2,3 --dry-run` | пілот обмежений 9 цілями та 18 завданнями; запису до БД немає |
| `ruff check` для змінених retention Python файлів | пройшло |
| `npx tsc --noEmit` у `apps/web` | пройшло |
| `npx eslint` для змінених retention UI/client файлів | пройшло |
| `npm run build` у `apps/web` | пройшло |
| `npm run test:retention` у `apps/web` | 14 сценаріїв на 360/1280 px пройшли, включно з pause/reload, двома вкладками, feedback, відображенням коду, тематичним квізом, пробілами в назві нотатки і публікацією власного питання лише після підтвердження |

Тести використовують окремі тимчасові бази. Робоча `apps/api/career.db` окремо мігрована після backup та rehearsal на копії. У ній опубліковано Python Core 1–9: 27 цілей, 55 завдань, з яких 21 choice-квіз за пройденими уроками. Живі `/retention/home`, запуск квізу і практики перевірено HTTP та через локальний браузер. AI-квіз перевірено mocked gateway для всіх нотаток модуля, включно з прив'язаними до його уроків; реальний провайдер власника не викликався.

Курсові мікрозавдання та модульні завдання використовують спільний `/mentor/run-code`. Для локального `development` відновлено попередній запуск Python, коли контейнер недоступний, навіть за `RETENTION_ENABLED=true`. Живий запит до `localhost:8000` з тестом `safe_divide` повернув `status=success`, `exit_code=0`. Статус `ok` від контейнерного runner тепер перетворюється на очікуваний UI `success`. Цей локальний запуск не є ізольованим контейнером і не використовується для нових retention code checks або у production.

## Не пройдені або не проведені gates

- У новому банку є Python Core 1–19; уроки 10–19 ще очікують редакторського підпису, а 72 уроки залишаються без авторського покриття. Локальна публікація обмежена пройденими уроками 1–9.
- PostgreSQL migration rehearsal на копії робочої бази ще не проведено: локальний Docker CLI недоступний.
- Реальний sandbox container, live AI calibration (`scripts/calibrate_retention_grader.py --live`) на 30 позначених відповідях, п'ять пілотних сесій і спостереження через 7/21 день ще не проведені. Наявність fixture не доводить точність реальної моделі.
- Локальний sandbox не запущено; `RETENTION_CODE_ENABLED=false` прибирає кодові завдання з нових сесій практики і повторення. Це не впливає на запитання з вибором або передбаченням виводу. Вже розпочаті сесії можуть мати закріплений кодовий крок.
- Браузерні тести наразі покривають три маршрути, але не всі сценарії note recall, quiz, dispute та runner outage із quickstart.
- При видаленні нотатки з уже опублікованими питаннями очищення приватного тексту відбувається і після вимкнення `RETENTION_ENABLED`, якщо схема retention присутня. Конкурентне видалення під час AI-оцінки перевірено на SQLite; PostgreSQL rehearsal ще потрібен.
- Загальний lint проєкту має помилки в старих файлах поза новим retention UI; для змінених файлів цільовий ESLint пройшов.

`RETENTION_ENABLED=false` лишається типовим значенням для нових інсталяцій; локальний `.env` власника вже має `true`. Production-публікація потребує завершення gates вище.
