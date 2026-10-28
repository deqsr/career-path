# Tasks: Практичное повторение и закрепление Python

**Input**: spec.md, plan.md, research.md, data-model.md, contracts/learning-api.md, ux-and-content.md, quickstart.md.
**Status**: Реализация начата; отмечены только полностью проверенные задачи.
**Tests**: Обязательны для алгоритмов/API/схем по конституции V и FR-031; failure tests до соответствующей реализации. Автотесты не используют рабочую career.db; локальный rollout проведён отдельно по прямому запросу владельца после backup и rehearsal на копии.
**Format**: `- [ ] T### [P?] [US#?] описание с путями`. [P] означает потенциальное параллельное выполнение после зависимостей, не разрешение запускать агентов сейчас.

## Phase 1: Setup and baseline

- [X] T001 Изолировать pytest engine/session до импорта app и добавить запрет production/default career.db в apps/api/tests/conftest.py; проверить temporary SQLite и overrides без записи в рабочую DB (FR-031).
- [X] T002 [P] Добавить browser harness на disposable data и сценарии 360/1280 px в apps/web/playwright.config.ts, apps/web/package.json и apps/web/tests/retention.spec.ts; читать локальные Next.js docs согласно apps/web/AGENTS.md (FR-030–031).
- [ ] T003 Написать failing clean/legacy/repeated migration tests в apps/api/tests/test_retention_migration.py для SQLite и isolated PostgreSQL, включая текущую неверную Alembic revision chain (FR-027, FR-031).
- [ ] T004 Исправить revision chain, dialect-specific vector и DB drivers, документировать verified baseline в apps/api/app/db/migrations/versions/0001_initial.py, apps/api/app/db/migrations/versions/0002_extended_models.py, apps/api/app/db/migrations/env.py и docs/retention-migrations.md; никакого blind stamp (FR-027).
- [X] T005 Написать failing typed-contract/limits tests в apps/api/tests/test_retention_api.py: answer unions, hidden reference, cross-user404, conflict409, invalid422, outage vs attempt_not_saved (FR-008–010, FR-029–031).
- [X] T006 Создать canonical schemas/types/client skeleton в apps/api/app/api/schemas/retention.py, apps/web/lib/types.ts и apps/web/lib/api.ts: `short_answer: 1..4000 символов для answer`, `code: 1..12000 UTF-8 bytes`, `active_duration_seconds: 0..3600`, daily600|900, version>=1; option IDs вместо positional indices; transient ai_connection по контракту без persist/log/default secret (FR-009–010, FR-029).

## Phase 2: Foundational — blocks user stories

- [ ] T007 Написать failing catalog schema/prerequisite/semantic-version/publication tests в apps/api/tests/test_retention_catalog.py, включая неизвестные уроки, empty reference, invalid rubrics/runtime и note-only exception (FR-003, FR-024–026, FR-031).
- [X] T008 Реализовать apps/api/app/content/review_schema.py и scripts/validate_review_content.py: `title: 1..200 символов`, `prompt_markdown: 1..8000 символов`, `reference_answer: 1..8000 символов`, `rubric: 1..5 критериев с уникальными criterion_id`, estimates30..180 daily/30..2400 practice, version>=1, choice3..5 unique options, все lesson IDs существующие (FR-007, FR-014, FR-018, FR-024–025).
- [ ] T009 Написать failing constraints/state-transition tests для tables, identity, revisions и legacy refs в apps/api/tests/test_retention_models.py до новой schema migration (FR-004, FR-009, FR-027, FR-029, FR-031).
- [X] T010 Добавить objectives/items/publications/states/sessions/steps/attempts/evaluations/cycle/rewards/drafts/quiz/import models и новую migration apps/api/app/db/migrations/versions/0003_retention_workflow.py в apps/api/app/db/models.py; убрать competing patches новых tables из apps/api/app/db/ensure_schema.py и startup apps/api/app/main.py. Constraints: unique(item,version), unique(user,objective), unique(user,key), unique(state,cycle), unique(user,objective,cycle), EF1.3..3, counters>=0, missed0..10, session version>=1 (FR-004, FR-009, FR-023, FR-027, FR-029).
- [X] T011 Расширить apps/api/tests/test_retention_migration.py failing assertions сохранности IDs/completions/notes/XP/logs, deterministic mapping/quarantine и повторного импорта без дублирования (FR-027, FR-031).
- [X] T012 Реализовать scripts/migrate_retention.py с explicit database, dry-run/apply и import-map; не угадывать связи по title и не создавать verified evidence из rating; сформировать rehearsal report в docs/retention-migrations.md (FR-027).
- [ ] T013 Подготовить авторский pilot bank уроков1–3 в apps/api/app/content/review/python-core.yaml и матрицу docs/retention-content-matrix.md: 3–5 goals/lesson, ≥2 different items/goal, sources/prerequisites/rubrics, output/reference tests и alternate variants для слабых мест; редакторская проверка каждого item (FR-007, FR-014, FR-018, FR-024–026).
- [ ] T014 Написать failing enrolment/update/quarantine/ownership tests в apps/api/tests/test_retention_catalog.py: completion только конкретного урока, diagnostic не unlocks module, stale versions сохраняют историю (FR-003, FR-025, FR-027).
- [ ] T015 Реализовать published catalog/enrolment в apps/api/app/services/review_catalog.py, заменить generation/sanitize GET в apps/api/app/services/card_generator.py и интеграции apps/api/app/content/seed.py, apps/api/app/api/routes/lessons.py, apps/api/app/api/routes/tasks.py; no raw task cards/new verified state from legacy progress (FR-003, FR-024–027, FR-029).
- [ ] T016 Написать failing cycle/reward/scheduler tests в apps/api/tests/test_retention_rewards.py: assistance/skip/self/outage0XP, retry ceilingHard, repeated/concurrent submit, dispute correction/reaward и deterministic explicit clock (FR-006, FR-022–023, FR-029, FR-031).
- [ ] T017 Реализовать cycle finalization, ledger/schedule adapter в apps/api/app/services/review_progress.py, apps/api/app/services/spaced_repetition.py и apps/api/app/services/xp.py: schedule once/cycle, claim unique(user,objective,cycle), reward10 максимум, no early advancement, previous snapshot и append-only dispute correction (FR-006, FR-022–023, FR-029).
- [ ] T018 Написать failing transport timeout/invalid-response/redirection/key-redaction tests в apps/api/tests/test_retention_gateway.py; общий budget15 sec, максимум2 transport-попытки, никакого free-text successful fallback (FR-011–012, FR-020, FR-029–031).
- [ ] T019 Вынести транспорт в apps/api/app/services/ai_gateway.py из apps/api/app/services/mentor.py с existing authorised settings/model/base URL, resolved-address/redirect validation и redacted logs; grading/generation failures явные, наставник сохраняет conversational behavior (FR-011–012, FR-020, FR-029).

Checkpoint: temporary data, pilot content и общие правила готовы; никакая публикация рабочего банка не выполняется автоматически.

## Phase 3: US1 — ежедневная сессия (P1)

**Goal**: ограниченный и сохраняемый маршрут. **Independent test**: budget/prerequisites/reload/last failure на fixture lessons1–3, evaluator stub допустим для независимой проверки маршрута.

- [ ] T020 [US1] Написать failing budget/selection/fairness/retry/abandoned tests в apps/api/tests/test_retention_session.py: forecast+120≤600/900, ≤12 unique, ≤2 new, code≤1, overdue>7days без new, gap≥2, ≤2 retries (FR-002–006, FR-031).
- [ ] T021 [US1] Реализовать scoring/route/resume/pause/defer в apps/api/app/services/review_session.py по plan, stable ties и missed counter0..10 один раз в день, abandoned7days; counters unique/retries отдельно (FR-002–006).
- [ ] T022 [US1] Написать session/draft/idempotency/conflict API tests в apps/api/tests/test_retention_api.py, включая две вкладки и server eligibility at submit (FR-004, FR-008–009, FR-029).
- [ ] T023 [US1] Реализовать home/session/snapshot/draft/action endpoints в apps/api/app/api/routes/review.py и подключить router в apps/api/app/main.py, initial payload без reference/correct/test fields (FR-001–004, FR-007–009, FR-029).
- [ ] T024 [US1] Подключить snapshot/version/idempotency/attempt_not_saved handling в apps/web/lib/api.ts и apps/web/lib/types.ts, сохранять draft и конфликт вместо catch→empty queue (FR-004, FR-009, FR-029–030).
- [ ] T025 [US1] Создать apps/web/components/review/SessionStart.tsx, apps/web/components/review/SessionPlayer.tsx и заменить apps/web/app/(platform)/reviews/page.tsx: 10/15мин, причины отбора, resume, learned labels, явные errors/empty/coverage states, убрать EF из основного UX (FR-001–007, FR-030).
- [X] T026 [US1] Обновить apps/web/components/review/SessionSummary.tsx с unique/retry/assisted/pending/deferred и final schedule/reward, без раздувания знаменателя и fake100% (FR-004, FR-006, FR-028).
- [X] T027 [US1] Добавить reload/pause/two-tabs/last-item-failure/no-data E2E в apps/web/tests/retention.spec.ts на disposable profile (FR-004, FR-006, FR-029–030).

## Phase 4: US2 — попытка, проверка, разбор (P1)

**Goal**: проверяется ответ, а не уверенность. **Independent test**: один item каждого deterministic/open типа через API с known rubric и unavailable gateway.

- [ ] T028 [US2] Написать failing answer/reveal/output-normalization/choice validation tests в apps/api/tests/test_retention_evaluation.py; wrong+Easy остаётся incorrect, dont_remember failed, skip no schedule (FR-008–010, FR-013, FR-031).
- [ ] T029 [US2] Реализовать deterministic evaluation/feedback в apps/api/app/services/review_evaluation.py: option IDs, declared output normalization, no whitespace-only recall, explanation chosen misconception, optional lesson-step link (FR-007–010, FR-013, FR-018).
- [X] T030 [US2] Создать ≥30 labelled pilot answers и failing criterion-validation/dispute tests в apps/api/tests/fixtures/retention_grading.json и apps/api/tests/test_retention_grader.py: перефразы/Unicode/injection, invalid JSON/IDs/evidence, correct/partial/incorrect10 каждого (FR-011–012, FR-031).
- [ ] T031 [US2] Реализовать apps/api/app/services/recall_grader.py: серверная version/rubric, criterion IDs/evidence, service-derived verdict, unknown/invalid→unavailable; калибровочный gate90%, self-check explicit без mastery/XP (FR-011–013).
- [ ] T032 [US2] Добавить attempt/check/feedback/hints/effort/self-check/dispute/retry endpoints и failing→passing API tests в apps/api/app/api/routes/review.py и apps/api/tests/test_retention_api.py; persist-before-external-call, append evaluation revisions, conflict/ownership guards, schedule_preview до finish (FR-008–013, FR-022–023, FR-029).
- [ ] T033 [US2] Создать apps/web/components/review/RecallInput.tsx и apps/web/components/review/ReviewFeedback.tsx, заменить monolithic behavior apps/web/components/review/ActiveRecallCard.tsx: typed inputs, explicit submit, own answer/rubric/reference после попытки, assistance/dispute/self-check states (FR-007–013, FR-030).
- [ ] T034 [US2] Добавить keyboard/editor/wrong+confidence/AIoutage/dispute E2E в apps/web/tests/retention.spec.ts, active timer reset/pause, Ctrl+Enter guard без случайного reveal (FR-009–013, FR-030–031).

## Phase 5: US3 — проверяемая практика (P1)

**Goal**: новая короткая задача и объективное поведение. **Independent test**: reference и alternate solution pass; неверное получает контрпример; runner outage не knowledge error.

- [ ] T035 [US3] Написать failing sandbox harness/isolation/output-limit/timeout/forged-stdout tests в apps/sandbox/tests/test_checker.py; trusted request binding, no host credentials/network, cancellation (FR-014–016, FR-029–031).
- [ ] T036 [US3] Реализовать trusted checker в apps/sandbox/app/checker.py, расширить apps/sandbox/app/main.py и container limits apps/sandbox/Dockerfile/docker-compose.yml; verdict не берётся из student stdout, runtime version explicit, execution≤3sec (FR-014–016, FR-029).
- [ ] T037 [US3] Написать failing checker adapter/run-vs-check/alternative solution/transport-vs-code timeout tests в apps/api/tests/test_retention_checker.py (FR-014–017, FR-031).
- [ ] T038 [US3] Реализовать apps/api/app/services/practice_checker.py и code run/check endpoints apps/api/app/api/routes/review.py; общий8sec, code1..12000bytes/stdin≤4000/output≤8000, normalize ok/success, no API-host fallback, preserved same attempt retry (FR-014–017).
- [ ] T039 [US3] Создать apps/web/components/review/PracticePanel.tsx с apps/web/components/ui/CodeEditor.tsx, run/check/examples/case feedback; apps/web/app/(platform)/reinforcement/page.tsx ведёт в canonical practice learned topics без bonus-only workflow (FR-001, FR-014–017, FR-030).
- [X] T040 [US3] Убрать ложные criteria/completion/lapse по run/transport в точках интеграции apps/web/app/(platform)/tasks/[id]/page.tsx, apps/web/hooks/useLessonProgression.ts и apps/api/app/api/routes/mentor.py; legacy progress не меняет verified state; добавить регрессионные проверки в apps/api/tests/test_retention_checker.py (FR-015–016, FR-027–029).
- [ ] T041 [US3] Добавить practice/assistance/new-variant/runner-outage E2E в apps/web/tests/retention.spec.ts; новый пример не повторяет старый полный brief, no early schedule advancement (FR-014–017, FR-022, FR-030).

## Phase 6: US5 — квизы, покрытие, прогресс (P1)

**Goal**: ясные границы знаний и качественный банк всего курса. **Independent test**: assigned quiz, честные denominators, legacy import и полная lesson coverage matrix.

- [X] T042 [US5] Написать failing assigned-quiz/duplicate/unknown/shuffle/partial denominator/diagnostic-no-enrolment tests в apps/api/tests/test_retention_quiz.py; assigned_count1..50, score0..1 (FR-003, FR-018–019, FR-023, FR-031).
- [X] T043 [US5] Реализовать QuizRun assignment/submit и per-item common attempts в apps/api/app/services/review_quiz.py, apps/api/app/api/routes/assessment.py и apps/api/app/api/schemas/assessment.py; unknown/duplicate422, unanswered incorrect, no doubleXP (FR-003, FR-018–019, FR-023, FR-029).
- [X] T044 [US5] Обновить assigned/learning/diagnostic quiz UX в apps/web/app/(platform)/modules/[id]/page.tsx и apps/web/lib/api.ts, option IDs/order snapshot, per-error feedback и learned prerequisite labels (FR-003, FR-018–019, FR-030).
- [X] T045 [US5] Написать failing metric units/denominator/legacy/no-data/immediate-retry exclusion tests в apps/api/tests/test_retention_metrics.py: verified/assisted/self/transfer отдельно, no attempts=null/sample0 (FR-028, FR-031–032).
- [ ] T046 [US5] Реализовать evidence metrics/telemetry в apps/api/app/services/review_progress.py, apps/api/app/services/analytics.py и apps/api/app/api/routes/learning.py, apps/api/app/api/routes/analytics.py; QuizAttempt.score display×100, delayed≥24h, active vs waiting duration, no secret/full-note logs (FR-028, FR-032).
- [X] T047 [US5] Обновить отображение честных метрик в apps/web/app/(platform)/dashboard/page.tsx, apps/web/components/review/SessionSummary.tsx и docs/LEARNING_MODEL.md; lesson completion и legacy rating не verified mastery, no universal multiplier (FR-028, FR-032).
- [X] T048 [US5] Составить полный objective/prerequisite/source/format/coverage план для lessons Python Core4–19 и остальных72 в docs/retention-content-matrix.md; 3–5 целей/урок с явными editorial exceptions (FR-024–026).
- [X] T049 [US5] Отредактировать bank Python Core4–8 в apps/api/app/content/review/python-core.yaml: ≥2 items/goal, альтернативы, misconceptions, рубрики, code contracts/reference/alternate checks (FR-014, FR-017–018, FR-024–026).
- [X] T050 [US5] Отредактировать bank Python Core9–13 в apps/api/app/content/review/python-core.yaml с теми же content gates, включая исправление неверных общих утверждений и runtime ограничения (FR-014, FR-017–018, FR-024–026).
- [X] T051 [US5] Отредактировать bank Python Core14–19 в apps/api/app/content/review/python-core.yaml с теми же gates; проверить advanced prerequisites вместо unlock после одного урока (FR-003, FR-014, FR-017–018, FR-024–026).
- [ ] T052 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/engineering-habits.yaml с источниками/rubrics/prerequisites/двумя items на цель и runtime gates (FR-024–026).
- [ ] T053 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/problem-solving.yaml с теми же gates и новыми application examples (FR-024–026).
- [ ] T054 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/web-api.yaml с теми же gates; не требовать live инфраструктуру в daily item (FR-024–026).
- [ ] T055 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/postgresql.yaml с теми же gates; SQL проверять как авторские short_answer/choice/predict items; code только Python, без добавления SQL executor в этот scope (FR-014, FR-024–026).
- [ ] T056 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/async-architecture.yaml с теми же gates и детерминированными примерами concurrency (FR-024–026).
- [ ] T057 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/delivery-security.yaml с теми же gates; daily вопросы не требуют реального deploy/секретов (FR-024–026).
- [ ] T058 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/ai-backend.yaml с теми же gates; no live LLM dependency для deterministic concept items (FR-024–026).
- [ ] T059 [P] [US5] Подготовить проверенный bank всех9 lessons в apps/api/app/content/review/portfolio-job.yaml с теми же gates; разбор решений по рубрикам без обещаний оффера (FR-024–026).
- [ ] T060 [US5] Проверить весь bank через scripts/validate_review_content.py и apps/api/tests/test_retention_catalog.py; зафиксировать all91 lesson coverage и редакторские исключения в docs/retention-content-matrix.md, не publish damaged items (FR-024–027, FR-031).
- [ ] T061 [US5] Провести после готовности US1–US3 пять pilot sessions владельца и запланированные наблюдения7/21день, записать минуты/неясные условия/AI ошибки/transfer в docs/retention-pilot.md; корректировать items до расширения публикации, SC-001/003/008 не объявлять выполненными заранее (FR-026, FR-032).

## Phase 7: US4 — вопросы из заметок (P2)

**Goal**: личные проверенные вопросы вместо fake quiz. **Independent test**: draft/edit/publish/change/delete source, история сохраняется без удалённого текста.

- [X] T062 [US4] Написать failing notes generation/manual/publish/ownership/stale/delete tests в apps/api/tests/test_retention_notes.py, включая insufficient material и no AI fallback (FR-020–021, FR-029, FR-031).
- [X] T063 [US4] Реализовать apps/api/app/services/note_recall.py: saved source revision/hash/excerpt, 1–5 drafts/request, prompt/reference/rubric, manual path, no auto enrolment; проверять owner и inherited prerequisites (FR-020–021).
- [X] T064 [US4] Добавить draft/edit/publish/reconcile endpoints и note update/delete transactional suspension/redaction в apps/api/app/api/routes/notes.py и apps/api/app/api/schemas/notes.py; obsolete `/notes/quiz` явно заменён, source mismatch409, numeric history retained (FR-020–021, FR-027, FR-029).
- [X] T065 [US4] Создать apps/web/components/notes/NoteRecallDrafts.tsx и apps/web/components/notes/NoteRecallEditor.tsx, интегрировать apps/web/app/(platform)/notes/page.tsx и заменить apps/web/components/notes/NoteQuizModal.tsx: save-before-generation, source/answer editing, confirmation, manual fallback, убрать обещанные +15XP (FR-020–021, FR-030).
- [X] T066 [US4] Добавить notes draft/unpublished/stale/source-delete/private-text-redaction E2E в apps/web/tests/retention.spec.ts (FR-020–021, FR-029–031).

## Phase 8: Cross-cutting and readiness

- [ ] T067 Проверить canonical flag/legacy read/write compatibility, migration apply/repeat/restore на копиях и cross-user/double-submit E2E в apps/api/tests/test_retention_api.py, apps/api/tests/test_retention_migration.py и apps/web/tests/retention.spec.ts; canonical mode старые unsafe submits409 (FR-001, FR-027, FR-029–031).
- [X] T068 Написать performance/load fixtures и failing start/resume p95≤2sec на1000 items/10000 logs в apps/api/tests/test_retention_performance.py; проверить15sec AI/8sec check budgets (FR-002, FR-012, FR-016, FR-031–032).
- [X] T069 Оптимизировать только измеренные bottlenecks query/indexes в apps/api/app/services/review_session.py и apps/api/app/db/migrations/versions/0003_retention_workflow.py до acceptance T068; повторить targeted tests (FR-002, FR-031–032).
- [X] T070 Зафиксировать rollout/flag/rollback/coverage/legacy definitions и будущую процедуру live миграции в docs/LEARNING_MODEL.md, docs/retention-migrations.md и README.md; не менять рабочую DB без отдельной команды на этапе реализации (FR-026–028, FR-032).
- [ ] T071 Выполнить targeted verification из specs/003-learning-retention-workflow/quickstart.md после реализации и записать результаты/ограничения в docs/retention-validation.md: backend/contracts/content/frontend/E2E, keyboard и360/1280px; непрошедшие gate блокируют публикацию (FR-030–032).

## Dependencies & Execution Order

Setup: T001→T003→T004; T005→T006. T002 независим от backend после изучения AGENTS.
Foundations: T007→T008; T009→T010→T011→T012; T008→T013; T010+T013+T014→T015; T010+T016→T017; T018→T019. Тесты и model schema используют T001/T006/T004. T014 после T010, до T015. Общий foundation checkpoint — T001–T019.

US1: T020→T021; T022→T023→T024→T025→T026→T027. T023 использует T021/T017. US2: T028→T029, T030→T031, затем T032→T033→T034; T032 использует US1 endpoints, T029/T031/T017/T019. US3: T035→T036; T037→T038→T039→T040→T041, T038 использует T036 и US2 attempts. US4: T062→T063→T064→T065→T066, uses US2 feedback and T019.

US5 core: T042→T043→T044, T045→T046→T047, после общих attempts. Контент: T048→T049→T050→T051; T052–T059 независимы по файлам после T048 и content schema, но **публикация** этих модулей ждёт успешного пилота/полного Python Core. T060 после T049–T059. T061 выполняется пилотной частью сразу после US1–US3 **до расширения публикации**, а7/21-day observations позднее; редактуру остальных банков можно готовить без публикации.

Cross-cutting T067 после реализованных stories; T068→T069; T070→T071. T071 проверяет code readiness, но не подменяет ещё не наступившие7/21-day observations.

## Parallel Examples

US1: после foundations можно отдельно готовить T020 session tests и frontend skeleton T025 на фиксированном mock contract; интеграция T025 ждёт T024. US2: T028 deterministic tests и T030 AI fixtures — разные файлы, затем сервисы последовательно. US3: T035 sandbox tests и T037 API adapter tests после общих contracts. US4: manual UI skeleton T065 на mock drafts и T062 API tests, integration после T064. US5: T052–T059 разные module files; T049–T051 один файл и строго последовательно. Изменения models.py/routes/shared tests не выполнять параллельно без выделения владельца файла.

## Implementation Strategy

MVP для настоящего пилота: setup+foundations+US1+US2+US3 и пилотная часть T061. US1 самостоятельно проверяет сессию со stub evaluator, но полноценное обучение требует US2; code часть требует US3. Затем notes и assigned quizzes/metrics, Python Core expansion, остальные модули. Никакие content tasks не считаются завершёнными только по количеству строк или generated drafts.

Кодовые проверки и редакторские gates выполнять по мере этапов. Все schema/algorithm/API tasks завершать только после failure→passing checks. Поставка может остановиться на полностью готовых уроках с честной coverage limitation; это не completion полного scope. Перед реализацией пользователь даёт отдельную команду.


