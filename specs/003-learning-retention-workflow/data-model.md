# Data Model: версии, попытки и повторение

Дата: 2026-10-12. Предлагаемая схема, ещё не создана. UUID str(36) для новых rows, content IDs str(64). UTC storage; due-day по timezone профиля (для владельца Europe/Moscow). Legacy timestamps без зоны нормализуются только после проверки исходного соглашения.

## Catalog

**LearningObjective**: id, lesson_id FK, title, priority, prerequisite_lesson_ids, content_revision. `title: 1..200 символов`; `prerequisite_lesson_ids: непустой список существующих lesson IDs, включает свой lesson_id`; 3–5 целей/опубликованный урок либо recorded editorial exception.

**ReviewItemVersion**: item_id, version, objective_id, kind=`short_answer|predict_output|choice|code`, variant_family_id, prompt_markdown, response_spec, rubric, reference_answer, explanation, misconceptions, required_lesson_ids, estimated_seconds, publication_status=`draft|validated|published|suspended|retired`, semantic_hash, runtime_version, source_type/id/revision/excerpt, owner_user_id nullable, verified_by/reviewed_at.

`prompt_markdown: 1..8000 символов`; `reference_answer: 1..8000 символов`; `rubric: 1..5 критериев с уникальными criterion_id`; `estimated_seconds: 30..180 для daily, 30..2400 для practice-only`; `version: целое >=1`; unique(item_id,version). Prerequisites item наследуют objective и могут расширяться. Личный note objective owner-scoped, lesson_id nullable; пустые prerequisites допустимы лишь для личного standalone-вопроса, не банка курса.

choice: 3–5 option_id/text, один correct_option_id, explanation каждого заблуждения, unique texts/ids. predict_output: expected stdout, нормализация только CRLF→LF и конечный newline согласно response_spec; внутренние пробелы значимы; пустой expected stdout требует явного answer no_output=true. code: starter, callable/IO contract, examples, private_tests, reference_solution, runtime, limits; `code: 1..12000 UTF-8 bytes`. Initial payload скрывает эталон/correct IDs/private tests.

**CatalogLessonPublication**: lesson_id, catalog_revision, editorial_status, published_at; урок публикуется атомарно после валидации всех objective/item pairs. Retired version остаётся в истории. Published semantic contents immutable.

## Learner State

**ReviewState**: id, user_id, objective_id, active_content_revision, due_at, due_cycle UUID, ease_factor, interval_days, repetitions, lapses, consecutive_failures, missed_selection_count, last_reviewed_at, status=`new|scheduled|relearning|suspended`, reason, origin=`native|legacy`. unique(user_id,objective_id); `ease_factor: 1.3..3.0`; `interval_days: >=0`; `repetitions/lapses/consecutive_failures: >=0`; `missed_selection_count: 0..10`. Разные варианты цели не создают независимые долги.

**ReviewSession**: id, user_id, mode=`daily|practice|quiz|diagnostic`, budget_seconds (daily 600|900), timezone, status=`active|paused|completed|abandoned`, version, timestamps. Один active/paused daily на user через transactional guard; `version: целое >=1`. Abandoned после 7 дней без активности, attempts сохранены.

**SessionStep**: id, session_id, ordinal, review_state_id nullable для diagnostic, item_id/version, due_cycle snapshot, variant_id, expected_seconds, retry_of_step_id nullable, status=`queued|answering|pending_evaluation|feedback|finished|skipped|deferred`. unique(session_id,ordinal); initial distinct≤12; retries≤2/initial step, gap≥2 других завершённых steps. Eligibility повторно проверяется при submit.

**Attempt**: id, user_id, session_id, step_id, item_id/version, attempt_kind=`answer|dont_remember|skip`, answer_payload nullable, answer_hash, active_duration_seconds, hinted, revealed_before_answer, submitted_at, idempotency_key, request_hash, evaluation_status. `active_duration_seconds: 0..3600`; `short_answer: 1..4000 символов для answer`; choice один assigned option_id; `code: 1..12000 UTF-8 bytes`; dont_remember/skip без answer. unique(user_id,idempotency_key); одинаковый key/hash возвращает existing, иной hash→409. Draft mutable отдельно, same limits.

**Evaluation**: id, attempt_id, revision, method=`deterministic|ai_rubric|self_check|legacy`, status=`correct|partial|incorrect|unavailable|disputed`, criteria_results, feedback, checker_details, rubric_version, model_id nullable, evaluated_at. unique(attempt_id,revision); AI criteria ровно известные IDs, evidence цитирует answer. Итог вычисляет сервис; переоценка append-only. Self-check не меняет method без новой evaluation.

**CycleFinalization / ReviewEvent**: user_id, state_id, due_cycle, first_attempt_id, final_evaluation_id, previous/new_schedule_snapshot, policy_version, elapsed_seconds, evidence_kind, occurred_at. unique(state_id,due_cycle) для finalization; events для каждой attempt. Lapse cycle после немедленного retry не выше Hard; pending технический cycle не финализируется до valid retry/self-check. Legacy log не получает выдуманного answer.

**RewardClaim**: id, user_id, objective_id, due_cycle, finalization_id, amount, xp_transaction_id, status=`awarded|corrected|reawarded`. unique(user_id,objective_id,due_cycle); amount=10 только independent verified. Correction при dispute append ledger минус один раз, reaward максимум компенсирует correction. Existing legacy balance не пересчитывается; finalization/claim/transaction/balance atomic.

## Notes, Quizzes, Import

**NoteRecallDraft**: id, owner_user_id, note_id nullable after deletion, source_revision/hash/excerpt, prompt, reference, rubric, status=`draft|published|stale|deleted`, created_at; `drafts: максимум 5 на один generation request`; optimistic source_revision at publish. Изменение note →stale/suspend. Delete redacts sources/draft/item/answer texts, numeric events сохраняются без материалов заметки.

**QuizRun**: session_id, user_id, mode, assigned item/version + option-order snapshot, submitted_at, assigned_count, correct_count. `assigned_count: 1..50`; `score: 0..1 = correct_count/assigned_count`; ≤1 answer/assigned question. Unknown/duplicate/invalid option→422; unanswered=false. Diagnostic может спрашивать неизвестное, не creates ReviewState для него.

**LegacyImportMap**: legacy_table/id, target_type/id, resolution=`mapped|quarantined|legacy_only`, reason, imported_at; unique(legacy_table,legacy_id,target_type). Dry-run read-only. Неоднозначные связи не угадываются по похожим заголовкам.

## State Transitions

```text
draft item → validated → published → suspended/retired
new state → scheduled → relearning → scheduled/suspended
active session ↔ paused → completed/abandoned
queued step → answering → pending_evaluation → feedback → finished
                         ↘ unavailable → retry evaluation/self_check
answering → skip → skipped (no schedule/reward)
answering → dont_remember → feedback (Again, no reward)
evaluation → disputed → new evaluation (append-only correction)
```

Cross-user returns404. Смена публикации блокирует новые attempts, разрешает чтение сохранённого feedback. Delete note redacts даже historical texts, сохраняет version identity/numeric audit. GET не меняет схему, не очищает и не удаляет rows.
