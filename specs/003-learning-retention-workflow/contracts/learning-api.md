# Learning API Contract v1

Проектируемый контракт; endpoints ещё не реализованы. Canonical prefix `/retention`. JWT/demo identity берётся из существующей зависимости; user_id нельзя задавать чужой в body. UTC ISO timestamps. Все answer types — Pydantic discriminated unions с matching TypeScript. История legacy endpoints доступна через read-only adapters.

## Shared protocol

Mutations: `Idempotency-Key: UUID`, `expected_version` для изменения session/source. Same user/key/business body возвращает тот же persisted результат; иной business body→409. Transient AI connection не включается в persisted body/hash. Cross-user IDs→404; invalid inputs→422; session/source conflict→409 с code и актуальной version. Gateway/runner outage после сохранения попытки — штатный `evaluation_status=unavailable`, не потеря submitted answer. DB failure до сохранения —503 `attempt_not_saved`, UI сохраняет локальный draft и повторяет тот же key.

Envelope errors: `{code,message,retryable,session_version?}`. Secrets/external raw errors не выдаются. GET не синхронизирует, не мигрирует и не удаляет legacy rows.

`SessionSnapshot`: id/mode/status/version/budget_seconds, initial_count/unique_answered_count/retry_count, predicted_seconds, next_step, pending_attempts, summary?; только next_step prompt/response_spec/options shuffled/source label/estimated duration/selection_reason. Reference/correct IDs/explanation/tests скрыты до feedback. Session route IDs допустимы, скрытые answers недопустимы.

AI operations (short_answer attempt, retry-evaluation, note generation) принимают transient `ai_connection` из текущего useMentorStore: api_base_url AnyHttpUrl, model≤160 chars, api_key≤512 chars, fallback_models≤1. Frontend hydrates уже настроенные значения; новые hardcoded default keys не добавляются. Connection передаётся только в transport, никогда в Attempt/request logs/telemetry; если настройка отсутствует, явный unavailable и self-check/manual path. Credentials не включаются в idempotent business hash. API validates endpoints и суммарный15sec budget.

## Daily and practice sessions

| Method/path | Request | Response / semantics |
| --- | --- | --- |
| GET `/retention/home` | none | counts due/new, next_due_at, active session ID, coverage limitations; без answers |
| POST `/retention/sessions` | mode=daily, budget_seconds=600\|900, optional module filter | 201 snapshot либо 200 existing daily; forecast+120 ≤budget, ≤12 initial, ≤2 new, one code |
| POST `/retention/sessions` | mode=practice, objective_id/module_id, limit=1..12 | snapshot, только learned prerequisites, no early schedule advancement |
| GET `/retention/sessions/{id}` | none | snapshot для владельца, resume state |
| PATCH `/retention/sessions/{id}` | action=pause\|resume\|finish, expected_version | updated snapshot; finish finalizes evaluated cycles, pending сохраняются и отмечены в summary |
| PATCH `/retention/sessions/{id}/steps/{step_id}/draft` | expected_version, answer_payload, active_duration_seconds=0..3600 | saved draft + new version; mutable draft не attempt |
| POST `/retention/sessions/{id}/steps/{step_id}/attempts` | expected_version, attempt_kind=answer\|dont_remember\|skip, typed payload, active_duration_seconds | persisted attempt + evaluation state + snapshot; обязательный ownership/eligibility/version check |
| POST `/retention/attempts/{id}/retry-evaluation` | expected_version | та же attempt, новый evaluation revision только при unavailable; лимиты AI15/check8 |
| POST `/retention/attempts/{id}/self-check` | criterion decisions by ID, effort=hard\|good\|easy optional | evaluation.method=self_check; не verified/XP, schedule preview |
| POST `/retention/attempts/{id}/effort` | hard\|good\|easy | only after feedback, не меняет objective correctness, влияет на cycle preview |
| POST `/retention/attempts/{id}/disputes` | reason=1..1000 chars | disputed evaluation, no new reward; post-finalization correction по plan |
| GET `/retention/attempts/{id}/feedback` | none | 409 before saved valid attempt; затем attempt answer+criterion result+reference+short explanation+lesson link |
| POST `/retention/attempts/{id}/hints` | hint_level=1..3, expected_version | hint, assisted flag persisted; reveal full solution тоже assistance, не успех |

Answer payloads: short_answer `{kind:'short_answer',text:1..4000}`; predict_output `{kind:'predict_output',stdout:1..4000}` либо `{kind:'predict_output',no_output:true}` (явный ответ «ничего не напечатает», не пустой recall); choice `{kind:'choice',option_id}`; code `{kind:'code',code:1..12000 UTF-8 bytes}`. Type соответствует item response_spec. dont_remember/skip без answer payload. Непустой текст только из whitespace не принимается.

Feedback до финализации содержит `schedule_preview` и `xp_pending`, не выдуманный final reward. На finish/cycle finalization возвращаются `next_due_at`, `rating`, `xp_awarded`. Если cycle содержит lapse/assistance, ceiling Hard и reward0; technical-only/skip не меняют срок. Retries после двух других завершённых steps и максимум два; last-item failure deferred when gap/budget impossible.

## Code run and check

POST `/retention/sessions/{id}/steps/{step_id}/run`: code/stdin; output `{execution_status:'executed|syntax_error|runtime_error|code_timeout|runner_unavailable|policy_blocked',stdout,stderr,elapsed_ms}`. Run не создаёт verified success/reward, не ставит completion. Размеры code≤12000 bytes, stdin≤4000 chars, stdout/stderr≤8000 chars each с ограничением накопления на стороне runner.

POST attempts с code вызывает check: trusted server resolves item_version and private tests; `{evaluation_status,check:{status:'passed|failed|unavailable',passed_count,total_count,cases:[{label,expected?,actual?,explanation}],runtime_version}}`. Для private cases раскрывается безопасный диагностический контрпример без полного скрытого test source. Не полагаться на JSON/stdout ученика. Checker identity/request binding проверяются сервисом. Сбой harness не есть knowledge failure; retries той же attempt.

## Quiz sessions

POST `/retention/quizzes`: `{mode:'learning|diagnostic',module_id?,limit:1..50}` →quiz_run_id/assigned_count/items with immutable option order, без correct keys. Learning только learned, diagnostic unknown allowed без enrolment.

POST `/retention/quizzes/{id}/submit`: `{answers:[{item_id,option_id}],expected_version}`. Duplicate/unknown option/item→422, чужой run404; assigned unanswered incorrect. `{score:0..1,correct_count,assigned_count,feedback_per_item,session_snapshot}`. Result persists common attempts and compatible aggregate QuizAttempt.score. Same key does not create XP twice. Lesson completion prerequisites не выводятся из diagnostic.

## Notes

POST `/notes/{id}/recall-drafts`: `{source_revision,selection:{start,end}?}` →`status:'ready|insufficient_material|generation_unavailable',drafts≤5`. Фрагмент проверяется по сохранённому тексту, output includes source excerpt/prompt/reference/rubric для владельца. Generation обходит free-text mentor fallback и соблюдает AI15 sec.

POST `/notes/{id}/recall-drafts/manual`: source revision, prompt/reference/rubric →draft. PATCH `/notes/{id}/recall-drafts/{draft_id}` редактирует поля. POST `…/{draft_id}/publish`: expected source revision →published owner item/state. Source changed→409, unreviewed draft не enrolled. POST `/notes/{id}/recall-items/{item_id}/reconcile` сверяет source и публикует новую version после confirmation. DELETE existing note endpoint теперь redacts linked private text/suspends items в одной транзакции; не удаляет numeric history.

## Stats and compatibility

GET `/retention/stats`: verified independent first-attempt correct, assisted, self_verified, delayed_recall (eligible denominator defined in ux doc), transfer, unavailable_count, duration distribution, coverage; отсутствие выборки `{value:null,sample_size:0}`. Не называть rating mastery.

При новом feature flag: `/review/session`, `/review/today`, `/review/stats` read-only legacy adapters с origin; `/review/sync` delegates published catalog enrolment POST. Старые `/review/submit` и `/reinforcement/{id}/submit` →409 `use_new_attempt_flow`. `/tasks/{id}/progress` пишет legacy course completion, не creates/grades new states; `/assessment` writes delegates assigned QuizRun. Чтение старой истории сохраняется. Текущие raw index frontend calls заменяются canonical option IDs.
