# Оновлений Python Backend roadmap для України, 2026

Оригінальний roadmap 2023 року має сильну базу: практика, Git, SQL, Docker,
тести й pet-проєкти. У 2026 році його недостатньо пройти лінійно: вакансії для
початківців обмежені, тому потрібні помітні докази вміння працювати з сучасним
бекендом та AI-інструментами. Перевіряйте вакансії щотижня на
[DOU First Job](https://jobs.dou.ua/first-job/?category=Python), Djinni та LinkedIn:
програма не підміняє живий ринок застарілим переліком технологій.

## Послідовність

1. **Python і інженерна база.** Python 3.14+, типи, `uv`, Ruff, pytest,
   віртуальні середовища, debugging, читання документації.
2. **Мислення через код.** Структури даних, складність, 3–5 задач на тиждень,
   але кожна з поясненням рішення й тестами, а не «стрик» на LeetCode.
3. **Web/API.** HTTP, REST, FastAPI, Pydantic v2, OpenAPI, Django, async-основи,
   authentication/authorization, idempotency, логи й помилки.
5. **Дані.** PostgreSQL, SQL, індекси, `EXPLAIN`, транзакції, рівні ізоляції,
   SQLAlchemy 2, Alembic, міграції й резервні копії.
6. **Інженерний delivery.** Git/GitHub flow, Linux/термінал, Docker Compose,
   CI, environment variables, secrets, threat modelling, unit/integration/e2e
   тести, code review.
7. **Production і AI.** кеш/черги тільки після реальної потреби, observability,
   rate limits; OpenAI-compatible API, tool calling, RAG із локальними
   embeddings, evaluation та захист від prompt injection.
8. **Портфоліо й найм.** Три завершені проєкти з реальними обмеженнями,
   документацією, тестами й deploy; CV, GitHub, англійська, mock interviews,
   регулярні відгуки на вакансії.

`Django` варто знати, якщо цього вимагають цільові вакансії, але для цього
продукту поглибленим фреймворком обрано FastAPI. Flask достатньо оглянути;
Celery/RabbitMQ/Redis не є стартовою вимогою й вводяться через задачі, де без
них вже є вимірювана проблема.
