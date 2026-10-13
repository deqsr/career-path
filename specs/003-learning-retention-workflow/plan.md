# Implementation Plan: Практичное повторение Python

**Branch**: фактическая Git-ветка `main`; feature ID в Spec Kit — `003-learning-retention-workflow`, не созданная ветка.
**Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)
**Status**: План готов к ревью; реализация и миграции рабочей БД сейчас не выполняются.

## Summary

Переиспользуем FastAPI/Next.js, уроки, CodeEditor, AI gateway и четырёхступенчатый планировщик. Добавляем авторский банк целей/версий заданий, серверные сессии и попытки, проверку поведения, отдельный AI-разбор, вопросы из заметок после подтверждения и честные показатели. Сервис выводит успех из попытки и критериев, а не принимает рейтинг как правильность.

Основания: [current-state-audit.md](current-state-audit.md), [research.md](research.md), [ux-and-content.md](ux-and-content.md). Старые specs/001 и specs/002 остаются историей; конфликтующие правила заменены этой спецификацией для будущей реализации.

## Technical Context

**Language/Version**: Python 3.12+; TypeScript 5.8, Next.js 16.3.5, React 19.2.4 по package.json. Sandbox сейчас Python 3.12; code item указывает runtime. Поведение только Python 3.14 не публикуется для среды 3.12.
**Primary Dependencies**: FastAPI, Pydantic v2, SQLAlchemy async, Alembic, YAML, CodeMirror 6, react-markdown/remark-gfm, httpx, текущий OpenAI-compatible gateway.
**Storage**: локальный SQLite и Docker PostgreSQL 16+pgvector. Новые таблицы рядом с legacy, версионированный перенос.
**Testing**: pytest/pytest-asyncio с временной БД и stub gateway/runner; потребуется Playwright. Банк: schema lint, эталонные проверки и редактор.
**Target Platform**: браузер desktop/mobile, Windows local dev, контейнерный Linux sandbox/API.
**Project Type**: монорепозиторий веб-приложения.
**Performance Goals**: start/resume p95 ≤2 сек на 1000 items/10000 legacy logs; deterministic feedback ≤2 сек без runner; AI общий бюджет 15 сек, максимум две transport-попытки; check code ≤8 сек, выполнение ≤3 сек. Это будущие критерии, не измеренные результаты.
**Constraints**: прогноз 600/900 сек, резерв 120 сек, ≤12 разных items, ≤2 новых целей, ≤1 code item до 180 сек; ≤2 дополнительных повтора с gap≥2. Attempt сохранена до проверки. Нет fallback исполнения нового check на API-хосте. Ключи и полные заметки не логируются.
**Scale/Scope**: 91 урок / 9 модулей, ориентировочно 546–910 основных элементов; этапы 3 урока → 19 → 72 остальных. Лимиты уточняются на пилоте.

## Constitution Check

| Принцип | До/после design | Свидетельство дизайна |
| --- | --- | --- |
| I Retrieval | PASS / PASS как план | Attempt до feedback; reveal/skip не успех; don't_remember — неудача |
| II Atomic/diverse | PASS / PASS как план | 3–5 целей/урок, два задания/цель, явные предпосылки, версии |
| III Schedule/logs | PASS / PASS как план | ReviewState, session_id, attempts, ограниченный relearn и справедливый отбор |
| IV Feedback/anti-exploit | PASS / PASS как план | Конкретная ошибка, уникальная atomic reward, помощь/сбой не дают mastery/XP |
| V TDD/data integrity | PASS / PASS как план | Failure tests до сервисов/схем; rehearsal SQLite+PostgreSQL; typed contracts |

Это согласованность дизайна, не утверждение выполнения. Конституция не меняется; нарушения текущего кода закрываются задачами.

## Project Structure

### Documentation (this feature)

```text
specs/003-learning-retention-workflow/
  spec.md, brainstorm.md, current-state-audit.md, research.md
  plan.md, data-model.md, ux-and-content.md, quickstart.md, tasks.md
  contracts/learning-api.md
  checklists/requirements.md
```

### Source Code (планируемые изменения)

```text
apps/api/app/content/review/{module_id}.yaml             # новые банки
apps/api/app/content/review_schema.py, seed.py
apps/api/app/db/models.py, ensure_schema.py, migrations/
apps/api/app/services/review_catalog.py, review_session.py
apps/api/app/services/review_evaluation.py, review_progress.py
apps/api/app/services/ai_gateway.py, recall_grader.py, practice_checker.py
apps/api/app/services/note_recall.py, spaced_repetition.py, card_generator.py
apps/api/app/api/schemas/retention.py
apps/api/app/api/routes/{review,reinforcement,assessment,notes}.py
apps/api/app/api/routes/{lessons,tasks,learning,analytics,mentor}.py
apps/api/tests/{test_retention_*.py,conftest.py}
apps/sandbox/app/{main,checker}.py
apps/web/app/(platform)/{reviews,reinforcement,notes}/page.tsx
apps/web/app/(platform)/modules/[id]/page.tsx
apps/web/components/review/{SessionStart,SessionPlayer,RecallInput,ReviewFeedback,SessionSummary,PracticePanel}.tsx
apps/web/components/notes/{NoteRecallDrafts,NoteRecallEditor}.tsx
apps/web/components/ui/CodeEditor.tsx
apps/web/lib/{api,types}.ts, tests/retention.spec.ts
scripts/{validate_review_content,migrate_retention}.py
docs/{LEARNING_MODEL,retention-content-matrix,retention-pilot}.md
```

**Structure Decision**: целевые сервисы в существующем API, новые доменные таблицы рядом с legacy, один player с типизированными inputs. До frontend-кода читать локальные Next.js docs согласно AGENTS.md. Кодовые paths в tasks конкретизируют новые файлы, не утверждают их наличие.

## Architecture and Behavior

### Catalog and prerequisites

Objective — один навык, ItemVersion — конкретный immutable prompt/check. Все required_lesson_ids проверяются при start и submit. Публикация полного урока атомарна после редакторской проверки. В v1 исполняется только Python code; SQL, shell/deploy и внешние API изучаются через авторские short_answer/choice/predict items без live инфраструктуры. Новый SQL/shell executor не входит в scope. Существенное изменение рубрики/поведения создаёт новую version и ставит affected state на новую проверку, сохраняя историю; косметика не сбрасывает знания.

`sync_user_cards` становится sync опубликованных objective states, вызывается после completion и смены catalog revision; не только при пустой базе. Diagnostic attempt не открывает неизвестные темы. Старый `tasks/progress` сохраняет legacy completion, но не создаёт новые raw cards и не меняет новые verified states/метрики. Автоматическое criteria=true после run в точках интеграции отключается; большие задачи не переписываются целиком.

### Session planning

Forecast=sum(answer+feedback estimates)+120 ≤600/900. Сначала due states, затем ≤2 new; если due старше 7 дней, новых нет. Один objective один раз в первоначальном маршруте; вариант по возможности не виденный 7 дней. Score=4×overdue_days(capped30)+8×consecutive_failures(capped3)+3×missed_selection_count(capped10). Ties: due_at, stable objective_id. Не больше двух одинаковых типов подряд при наличии подходящей альтернативы в бюджете. Missed count растёт один раз в день при завершении/прерывании новой сессии, reset при выборе; тип задания не даёт вечного приоритета.

Server route содержит первоначальные steps и отдельные retries. Повтор после ошибки: gap≥2 других завершённых steps, ≤2 additional, в остатке резерва; иначе tomorrow. Счётчики planned unique / answered unique / retries раздельны, знаменатель прогресса не растёт. Version conflict двух вкладок — 409 и fresh snapshot. Пауза/отмена не заставляет отвечать; abandoned после 7 дней без активности сохраняет attempts, новая сессия строится заново.

### Attempt and evaluation

Initial payload не содержит correct IDs, reference, explanation или private tests. POST answer сначала сохраняет immutable attempt с idempotency key, затем проверяет. Same key/body возвращает existing response, different body — 409. Pending answer сохраняется перед внешней проверкой; retry evaluation относится к той же attempt.

AI транспорт вынести из ask_mentor без его free-text fallback. Использовать existing authorised settings/model/base URL; ключ живёт только в транспорте; transient ai_connection берётся из hydrated useMentorStore и передаётся по контракту, без новых hardcoded keys и без сохранения в Attempt. Передавать prompt/rubric/reference/answer, не весь конспект/профиль. Валидировать resolved destination и redirects с явной поддержкой разрешённого local gateway в development. Общий budget 15 сек, ≤2 transport-попытки. Criterion IDs, met/partial/missed и evidence from answer обязательны; итог выводит сервис. Missing IDs, invalid JSON, несуществующая цитата → unavailable. Self-check method отдельный, без verified mastery/XP. Dispute создаёт append-only reevaluation и блокирует новый reward.

### Schedule and reward

| Событие | Schedule | Evidence / XP |
| --- | --- | --- |
| incorrect / don't_remember | Again=1, lapse/retry | failed / 0 |
| partial / помощь | Hard=2 | partial/assisted / 0 |
| independent verified correct | 2/3/4 по effort | verified / максимум 10 за objective/due cycle |
| self_verified correct | 2/3/4 по самопроверке | self, не verified / 0 |
| skip / outage / dispute | Не менять | нет подтверждения / 0 |
| free practice до due | Не продвигать; ошибку учитывать в следующем отборе | transfer отдельно / 0 |

Cycle UUID фиксируется при назначении; retry использует тот же cycle. Schedule финализируется один раз при завершении группы/сессии, все attempts логируются. Если был lapse/помощь — итог cycle не выше Hard, немедленный успех не стирает lapse. Effort optional: default Good при verified correct. Planning использует scheduler adapter с explicit clock, policy_version; старый sm2 перестаёт записывать новую очередь.

Если dispute до финализации — schedule/reward ждут. После финализации: corrective ledger entry один раз, previous_schedule snapshot восстановлен на pending; исходный ledger сохраняется. Regrade при подтверждении компенсирует correction до ранее допустимого reward, не даёт второго бонуса. Legacy balance не пересчитывается. RewardClaim unique(user,objective,cycle), finalization/XP/balance атомарны.

### Code checker

Run только показывает stdout/stderr. Check выбирает серверные private tests по item_version, принимает альтернативные корректные реализации. Stylistic constraint только если объявлен. Checker verdict возвращает доверенный harness bound к attempt/request, stdout ученика не присваивает passed. Нормализовать нынешние sandbox `ok` и fallback `success` в adapter.

Контейнер: resource/output limits, cancellation, отсутствие host credentials/внешней сети, изолированный workspace. Для новых checks никакого API-host fallback. Timeout пользовательского кода при здоровой среде — code_timeout; неопределённый transport timeout — technical failure, не lapse. Reuse CodeEditor; run не ставит completion/criteria/mastery.

### Notes and quizzes

Notes сначала save текущего текста, затем source revision/hash/excerpt + ownership. Drafts 1–5, short_answer default; choice только с правдоподобными misconceptions. Пользователь видит prompt/reference/rubric/source, правит и подтверждает. Publish revision mismatch →409; изменение note suspends item, reconcile создаёт new version. Delete redacts источник, draft/item text и связанные текстовые answers; численные события сохраняются, содержимое AI больше не отправляется.

QuizRun фиксирует assigned items/options order. POST uses option_id, unknown/duplicate/invalid→422; denominator assigned_count, unanswered incorrect. Учебный mode только learned prerequisites; диагностический mode отдельно без enrolment. Per-question result → common attempts; legacy QuizAttempt.score=0..1, display×100. Смена терминов/старых показателей согласуется в learning/analytics/dashboard.

### Migrations and rollout

Baseline перед новой migration: исправить `0002.down_revision='0001'` при `0001_initial`; dialect-specific vector extension; sync/async SQLite driver в env. Legacy создавался startup create_all/ensure_schema, поэтому stamp только после schema сравнения, не слепо. Для новых доменных tables один migration path, не competing startup patches.

`migrate_retention.py --dry-run` выдаёт mapping/quarantine/counts; apply сначала на копии. Import unique(old_table,old_id), никаких выдуманных verified ответов. Старые logs/tasks/lessons/notes/XP остаются. Sanitization/deletion из GET прекращается.

Feature flag: новый player/canonical writes. Legacy GET read-only adapters; старые submit review/reinforcement при включённом новом режиме возвращают 409 `use_new_attempt_flow`. При flag off старое поведение остаётся legacy, не попадает в verified metrics. Rollback flag возвращает старый UI, таблицы/история сохраняются; restore backup rehearsed на копии.

## Delivery Phases and Gates

0. Тестовая изоляция, migration baseline, контракты/runtime. Без этого мигратор live не запускается.
1. Foundations: банк/версии, schema/attempts/states/ledger, dry-run перенос.
2. US1+US2: управляемая ежедневная сессия и реальная проверка на уроках 1–3.
3. US3: code checker + добровольная практика. Минимальный полноценный пилот включает US1–US3 и short code item.
4. US5: квизы/метрики и редактура Python Core 4–19, затем остальных8 модулей; публикация ждёт пилота.
5. US4: заметки, confirmation/revision/delete; независимые черновики можно готовить после US2, интеграция по зависимостям.
6. Browser/accessibility/performance/rehearsal/docs, readiness к будущей публикации.

Publication gates относятся к будущей реализации, не требуют разрешения на текущие документы. Не оценивать готовность контента только по build.

## Validation Strategy

Failure tests до algorithm/API/schema code; targeted regression после реализации. DB fixture до global engine import и dependency overrides; рабочая career.db не участвует. SQLite clean/legacy/repeat и PostgreSQL clean/migration отдельно. Content validator: IDs/prerequisites/rubric/runtime/examples/reference/alternative solutions.

AI calibration: ≥30 размеченных ответов пилота, по 10 correct/partial/incorrect, перефразы, Unicode, prompt injection. При <90% совпадения обязательных критериев verified short_answer mode не публикуется; доступна честная self-check. Это operational gate данного пилота, не обещание точности на всём курсе.

Browser: before reveal, wrong+high confidence, pause/reload, last failure, two tabs, outages, notes delete, keyboard editor; 360/1280 px. Pilot: пять сессий владельца и редактура непонятных условий. Delayed checks 7/21 день нужны для наблюдений об обучении, не блокируют готовность кода к первому пилоту.

## Complexity Tracking

Исключения из конституции не требуются. Новые таблицы нужны для attempts/version/method/session, отсутствующих в ReviewLog; runner не равен checker. Не добавляем новый framework, внешнюю task queue или scheduler dependency: сохраняемые pending/retry состояния достаточны.
