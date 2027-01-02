# Retention pilot runbook: first 7- and 21-day observations

**Status: proposed procedure, not a completed pilot.** No participants have
been recruited and no result is recorded here. This runbook operationalizes the
existing [learning model](LEARNING_MODEL.md) and [pilot gates in scenario 003](../specs/003-learning-retention-workflow/quickstart.md#pilot-and-release-gates).
It does not authorize changing a live database, publishing draft content or
making claims about learning effectiveness.

## 1. Before inviting learners

1. Choose a named build (commit SHA), a private, isolated pilot environment,
   an approved facilitator and a deletion date for the pilot records. Use
   individual pilot accounts, not the owner's account or a shared login.
2. Start with the owner-only usability run: Python Core lessons 1–3, five
   daily review sessions using the 10- or 15-minute budget. Use only
   editorially approved published items. The catalogue's published status is
   not itself proof that the database has been seeded on this installation.
3. Prefer a **new dedicated PostgreSQL + pgvector database** for the closed
   pilot, rather than migrating a working account database to start testing.
   Follow the Day 0 preparation below and [PostgreSQL setup](SELF_HOSTING.md#postgresql-database).
   If migrating existing learner records, follow the separate
   [SQLite-to-PostgreSQL handoff](SQLITE_TO_POSTGRES.md) and
   [retention migration and rollback guidance](retention-migrations.md); do not
   assume that a fresh installation proves a live migration safe. Keep the
   default rollout disabled outside the explicitly approved pilot rehearsal and
   pilot instance. Keep `RETENTION_AI_GRADING_ENABLED=false` and
   `RETENTION_CODE_ENABLED=false` until their separate calibration and isolated
   runner gates pass. The [validation report](retention-validation.md) lists
   outstanding gates.
4. These are **read-only catalogue checks** from the repository root; they
   do not enrol a user or publish a bank:

   ```sh
   git rev-parse HEAD
   uv run --project apps/api python scripts/validate_review_content.py --module python-core
   uv run --project apps/api python scripts/publish_review_catalog.py --module python-core --lessons 1,2,3 --dry-run
   ```

   Record the reported lesson slice, objective/item counts and pending
   editorial count, rather than copying counts from this document. Check the
   actual pilot account can sign in, complete the intended lesson and see
   eligible items in `/reviews`. If there are no eligible items, investigate
   the installation instead of manufacturing answers or publishing drafts.

### Day 0: prepare a private pilot candidate (no participants needed yet)

The smallest initial slice is Python Core lessons 1–3, starting with **lesson 1**
for a no-key deterministic review. Lesson 1 has choice and predict-output
items; later lessons include code and short answers. With AI and code checking disabled, self-checks and technical
unavailability remain separate from independent verified outcomes. This is
closed-pilot preparation, not public release or retention evidence.

**Fresh learner STOP if the required runner is unavailable:** the current
Python Core lesson 1 has mandatory verified microtasks before every step can
be completed. Disabling code review grading does not remove that curriculum
requirement. A no-runner profile is suitable only for backend/UI rehearsal of
already-eligible review material, not fresh learner Day 0 enrollment. The
intended host must supply an approved, verified isolated lesson sandbox or a
separately reviewed authored prerequisite path that works without a runner.
Never use synthetic fixture completion, direct API/database progress edits,
local host code execution or a self-check in place of actual learner exercise
verification. Synthetic backend fixture completion may be used only to test
post-prerequisite mechanics in disposable accounts, explicitly labelled and
excluded from real pilot Day 0 and cohort evidence.

1. Pin the exact build and allocate a **fresh empty private PostgreSQL database**
   with pgvector and a dedicated restricted operator/application role. Keep the
   existing working database, backups and secrets out of this operation. Set
   `ALLOW_DEMO_USER=false`, `AI_ALLOW_PRIVATE_ENDPOINTS=false`,
   `RETENTION_ENABLED=true`, `RETENTION_AI_GRADING_ENABLED=false`, and
   `RETENTION_CODE_ENABLED=false` only in the candidate's configuration. No model
   key is required. A loopback-only preview is suitable for an owner rehearsal;
   for remote participants first approve a private host with restricted admission,
   HTTPS, access and backup/restore checks. The [production preflight](production-preflight.md)
   is a necessary configuration check for a deployed instance, not launch approval.
   Never expose a development server or rely on an unlisted link to limit signup.
2. Before opening the candidate to learners, set `DATABASE_URL` for the intended
   **new pilot database** in the private operator environment, verify its identity,
   then migrate and seed the curriculum once. From the repository root:

   ```sh
   cd apps/api
   uv sync --all-extras
   uv run alembic upgrade head
   uv run alembic check
   uv run python -m app.content.seed
   cd ../..
   ```

   The API requires the shipped Alembic head. Curriculum seeding alone does not
   install the review bank. Run the read-only validation/dry-run in step 4 above;
   require `editorial_pending: 0` for the intended slice. Only after explicit
   approval to install the already-published items in **this pilot database**,
   run the existing catalog installer. For a credentialless, private local Unix
   socket connection, with the previously verified `DATABASE_URL` exported:

   ```sh
   uv run --project apps/api python scripts/publish_review_catalog.py --module python-core --lessons 1,2,3 --apply --database-url "$DATABASE_URL"
   ```

   This command exposes its URL as a process argument: use the credentialless
   private socket form only, not a password-bearing URL. Other installations
   need an approved credential-safe invocation of the existing service. Repeat
   the approved install and require `created_rows: 0`; record counts, not secrets.
   No draft is promoted. Start the candidate API/web after the bank is installed.
3. Exercise the real candidate (not a mocked API) before invitations: use two
   disposable, clearly synthetic accounts. Sign up and sign in with demo access
   disabled; before completing lesson 1, reviews must show no eligible lesson 1
   objectives. Complete that lesson explicitly, confirm eligible lesson 1
   items (the daily planner caps new items at two; eligible count is not the
   assigned count), answer deterministic questions, inspect saved grading and
   finish. Re-login after restart: session summary, schedule and counters must
   persist; the other account must not see that session, feedback or progress.
   Synthetic fixture grading and replay checks are not human observations:
   exclude these accounts from cohort records. Check the actual browser/mobile
   path on the intended build, not just API health or the schema revision.
4. Record a private go/no-go receipt, before sharing access:

   ```text
   Candidate build / host / responsible facilitator:
   Fresh DB revision + pgvector / backup-restore / catalogue count + repeat install:
   Demo off / model + runner grading off / access boundary verified:
   Day 0 real signup → lesson → review → finish → re-login / two-account isolation:
   Actual mobile/desktop UI / blockers and responsible owner:
   Owner approval for owner-only rehearsal:
   Five real owner sessions (pending until observed) / cohort expansion approval:
   Participant briefing + withdrawal/deletion plan (prepared, not consent received):
   ```

   **GO for owner-only pilot rehearsal:** approved private access, migrated DB,
   published bank, successful Day 0 and no integrity blocker. A local synthetic
   backend run does not prove the intended host, browser, backup restoration or
   real owner usability. **STOP:** wrong/unknown DB, missing eligible bank,
   misleading grades, broken persistence, cross-account access or open/unapproved
   deployment. Cohort access still requires the owner gate below, separate owner
   approval and actual participant consent. Prepare now; do not claim adoption
   until it occurs.

For the first five **owner** sessions, the existing usability gate is at least
four completed within the chosen budget, without a mandatory large task, and
all pilot items understood without external explanation. Record interruptions
and unclear items even if a session is otherwise successful. Fix material
problems and repeat the affected check before expanding. See
[SC-001, SC-003 and SC-008](../specs/003-learning-retention-workflow/spec.md)
for the original goals.

Once that run passes and the owner approves a private cohort, choose a small
voluntary group (for example, three to five learners). Set the planned number
and start date before looking at results. This is a usability and observational
pilot, not a statistically powered experiment.

## 2. Participant instructions and schedule

Use the current interface: complete the assigned Python Core lesson through
the lesson viewer, then open **Reviews** (`/reviews`). Select 10 or 15 minutes
and answer before showing help or reference text. Pausing, forgetting and
skipping are legitimate outcomes; do not coach the answer. Use **Dashboard**
(`/dashboard`) and **Learner profile** (`/profile`) to inspect the actual
metrics; do not treat lesson completion, XP or the legacy readiness score as
verified knowledge.

| When | What to do | What to record |
| --- | --- | --- |
| Day 0 | Finish an approved lesson; attempt the eligible review without outside help. | Actual starting exposure, selected budget, observed outcomes and inconvenience. |
| Days 1–6 | Continue ordinary due reviews when available. No required artificial extra sessions. | Same session fields; note outside practice optionally as yes/no/unknown. |
| Around day 7 | Open ordinary review and profile; use an unseen authored variant if assigned and eligible. | Actual elapsed time since previous feedback/exposure; outcome, whether the variant was unseen, or why not observed. |
| Days 8–20 | Continue ordinary scheduling. Do not postpone needed practice to create a clean gap. | Interruptions, helpfulness and any further logged or reported exposure. |
| Around day 21 | Repeat the same observation procedure, if eligible. | Actual gap, verified outcome or missing reason, then a short voluntary usability summary. |

Days refer to the participant's actual start; log the real observation date
and gap even when a check occurs late. Never move system clocks, edit
timestamps, reuse a memorized item as a fresh variant, withhold scheduled review
or bypass prerequisites. If no eligible unseen task appears, record
**not observed**: this is a useful limitation, not a failure or a zero score.

**Participant briefing, Ukrainian (copy-ready):**

> Це добровільний тест зручності, а не іспит і не оцінка готовності до роботи.
> Виберіть 10 або 15 хвилин і працюйте у звичайному режимі. Спочатку відповідайте
> самостійно; якщо не пам’ятаєте, так і зазначте. Не надсилайте паролі, ключі,
> тексти приватних нотаток або відповіді. Зафіксуйте лише фактичний час та
> показники, які бачите; ви можете припинити участь у будь-який момент.

## 3. Minimal records (private, no learner content)

Explain the purpose, what is recorded, who can see it, the deletion date and
how to withdraw **before** an opt-in. Assign random pilot codes (P01, P02...);
do not publish identities or tie the shared record to emails. The facilitator
may gather learner-reported counters or view the learner's own screen with
consent; never ask for account tokens, credentials or a database export.
Do not record answer text, private notes, model prompts, code, screenshots,
IP addresses or request/log bodies. No additional analytics or external
service is required. Keep any necessary code-to-contact mapping restricted
and separate; erase it and participant-level records on the agreed date
or on withdrawal, subject to the explained retention policy.

Use one row per session, with a short issue category instead of free-text
personal details:

```text
pilot_code | cohort_day | budget_min | wall_min | active_min_if_available
finished_yes_no | interruption_category | unclear_item_count
feedback_helpful_yes_no_unknown | technical_failure_count | return_tomorrow_yes_no_unknown
```

Measure elapsed session time with a stopwatch if no timer is shown; active
answer time and waiting for network/evaluation are distinct. Do not infer
active minutes from wall time. Record unavailable fields as unknown.

For the two checkpoints, use a separate row:

```text
pilot_code | planned_day | actual_day | hours_since_last_feedback_or_exposure
objective_or_public_item_ref_if_available | unseen_variant_yes_no_unknown
outcome_correct_partial_incorrect_assisted_self_check_pending_technical_skip_not_observed
outside_practice_yes_no_unknown | interruption_or_missing_reason
```

### Checkpoint accounting receipt (private, local)

For a reproducible debrief, use the optional standard-library-only helper. It
reads one explicit local JSON file, validates its minimal records, prints an
aggregate receipt, and does not modify files, query Career Path or call a model:

```sh
# Synthetic demonstration only: no real learners or observations
python3 scripts/pilot_checkpoint_receipt.py --demo
# After approved observation collection, from a private facilitator directory:
python3 /path/to/career-path/scripts/pilot_checkpoint_receipt.py --input /private/pilot-checkpoints.json
```

Keep the input outside the repository and delete it according to the agreed
retention/withdrawal procedure. The helper requires exactly these JSON fields:

| Object | Fields and constraints |
| --- | --- |
| Root | `schema_version: 1`, `build_sha` (the chosen 40-character Git SHA), `planned`, `opted_in`, `withdrawn` (integer cohort counts; up to 100 planned), `participants` and `observations` (arrays). The SHA is format-checked, not independently verified. |
| Participant | `code` (random pseudonym like P01; no identity/email), `as_of_day` (whole elapsed pilot days since that person's actual start, starting at 0). Include exactly the active opted-in minus withdrawn participants; keep only the aggregate withdrawn count, not withdrawn codes or rows. |
| Observation | `code`, `planned_day` (7 or 21), `actual_day` (actual relative day, or null only if not observed), `gap_hours` (measured hours from a logged prior pilot exposure/feedback, or null if unknown), `unseen_variant` and `outside_practice` (`yes`, `no`, `unknown`), `outcome`, `missing_reason`. No raw reference text, account IDs, answers, notes, dates, URLs or free text. |

Record one **predesignated checkpoint observation** per active participant per
planned day. If more than one exercise is offered, use the first eligible
observation under the agreed rule, not the best result; other attempts remain
in the separately reported platform metrics. Record the actual day even when
it is early or late. If the prior exposure was before the recorded pilot or its
time is unknown, use `gap_hours: null`; do not invent a gap. `actual_day` cannot
exceed `as_of_day`, and a recorded gap must fit the elapsed pilot days.

Use `independent_correct`, `independent_partial`, `independent_incorrect` only
when the existing verification/evidence rules actually confirm independent
outcomes. Otherwise record `assisted`, `self_check`, `pending`, `technical`,
`skip`, `unverified` (including unknown independent status) or `not_observed`.
For `not_observed`, require `missing_reason` from `no_eligible_variant`,
`not_returned`, `technical_failure`, `interrupted`, `unknown`; use a null gap
and unknown unseen status. Other outcomes require null `missing_reason`.
Do not mark a future no-record checkpoint as not observed in advance.

The receipt separates not-yet-due checkpoints, due checkpoints without a row,
explicit not-observed records, and recorded attempts. It totals only the
explicit independent outcome categories for their denominator, shows recorded
variant/external-practice uncertainty and actual elapsed-gap bands, and rejects
duplicate code/day records, unknown/withdrawn codes, impossible times, extra
fields and duplicate JSON keys. It prints no participant codes or individual
answers. The recorded gap bands are **not** the Profile's delayed-recall
metrics, and an early check or short/unknown gap is not day-7 or day-21 retention.
A structurally valid receipt cannot verify human attribution, independent
correctness, unseen exposure, recruitment, the five owner sessions, or pilot
completion; do not claim any of these from it. `--demo` is explicitly labelled
synthetic. Real input is labelled operator-supplied and not independently
verified. Keep even the aggregate private and suppress identifying small
subgroups before any separately approved reporting.

Only record a public bank/item reference if it is visible and useful to
editorial follow-up. Use the non-sensitive question identifier and a category
(e.g. unclear wording, wrong key, grading discrepancy); do not attach the
learner's response. A reported incorrect/unclear item is reason to review that
item, not to privately inspect more learner data.

## 4. Interpret the existing metrics, not invented ones

| Observation | How to read it |
| --- | --- |
| First independent accuracy | In Dashboard's retention card: correct first evaluated attempts without hint/reveal / all such attempts. Record the displayed denominator and percentage, or **no data** when the denominator is zero. Do not infer a learner's score from page clicks. |
| Assisted, partial, self-check and unavailable | Keep the platform's displayed categories separate; identify assistance and failures in the checkpoint record. Do not turn hints, reattempts or self-check into independent success. |
| New practical variant/transfer | Only the independent correct response to a new authored application item, not a reworded question or a memorized example. Record exposure unknown if it cannot be established. |
| Delayed ≥24 h | Dashboard's general delayed-observation count, not a day-7/day-21 cohort result. |
| 7–20 and 21+ days | Profile → **What remains in memory** displays correct/partial/incorrect counts and sample sizes for independent daily answers after a correct eligible prior attempt. This uses the previous logged feedback/exposure timestamp; intervening logged attempts reset the gap. External study is unknown. These windows are descriptive, not fixed-day assignments; use the actual checkpoint record for timing and unseen status. |
| Completion within budget | Number of completed sessions within their chosen wall-clock budget / number of observed planned sessions, with missing/interrupted count reported separately. The owner five-session criterion remains a usability gate, not a cohort-learning statistic. |

Never average participant percentages without accounting for their different
denominators. Report the total numerator/denominator only when the observation
definitions match, distinguish learners from attempts, and count each eligible
attempt once rather than summing cumulative dashboard snapshots.

## 5. Private debrief and next decision

Fill in only after collection; leave unavailable data explicitly missing:

```text
Build/slice:
Planned participants / opted in / withdrew:
Observed owner sessions / finished in budget:
Day-7 observed learners and attempts / missing + reasons:
Day-21 observed learners and attempts / missing + reasons:
Independent verified outcomes (counts and denominators):
Observed unseen application variants (counts; unknown exposure separate):
Profile delayed windows (counts and denominators; not cohort assignments):
Interruptions / technical failures / unclear content (categories):
Actions for next iteration, owner and follow-up:
```

Report aggregate observations with sample sizes; suppress identifying
individuals or small subgroups. Treat a participant who chooses not to return
as attrition, not a wrong answer. Pause onboarding if account isolation fails,
data is exposed, grading is misleading or repeated technical failures prevent
valid observation. Review unclear bank items before expanding publication;
keep AI calibration and runner reliability as separate release gates. A clean
browser rehearsal, this runbook or a few observed successes cannot establish that
Career Path improves retention versus another system or guarantees a job.
