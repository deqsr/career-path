# Data Model: Evidence-Based Review System

**Feature**: `002-evidence-based-review-system`
**Date**: 2026-10-07

## 1. Entities

### ReviewCard (Extended)
Represents an atomic spaced repetition card in SQLite.

| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | VARCHAR(36) | NO | UUID primary key | Unique card ID |
| `user_id` | VARCHAR(36) | NO | | Owner user ID |
| `source_id` | VARCHAR(128) | NO | | Original curriculum source identifier |
| `card_kind` | VARCHAR(32) | NO | 'theory' | Kind: `theory`, `quiz`, `interview`, `micro_task`, `practice` |
| `challenge_type` | VARCHAR(32) | YES | NULL | Sub-type: `concept`, `bug_hunt`, `refactor`, `micro_katana`, `diagnostic_quiz`, `interview_scenario` |
| `node_id` | VARCHAR(64) | YES | NULL | Module slug (e.g. `python-core`, `web-api`) |
| `prompt` | TEXT | NO | | Clean question / challenge statement |
| `model_answer` | TEXT | NO | | Model solution / reference explanation / correct answer |
| `explanation` | TEXT | YES | NULL | In-depth breakdown, underlying mechanism, why alternative options are wrong |
| `options` | JSON | YES | NULL | Array of multiple-choice strings (for quiz cards) |
| `key_points` | JSON | YES | NULL | Array of key conceptual takeaways |
| `code_starter` | TEXT | YES | NULL | Starter code snippet for practice cards |
| `code_test` | TEXT | YES | NULL | Assertion / test runner code for practice cards |
| `ease_factor` | FLOAT | NO | 2.5 | SM-2 ease factor (1.3 to 3.0) |
| `interval_days` | INTEGER | NO | 1 | Current repetition interval in days |
| `repetitions` | INTEGER | NO | 0 | Consecutive successful reviews |
| `lapses` | INTEGER | NO | 0 | Total recall failures |
| `due_at` | TIMESTAMP | NO | CURRENT_TIMESTAMP | Next review timestamp |
| `last_reviewed_at` | TIMESTAMP | YES | NULL | Timestamp of last review submission |

### ReviewLog
Audit record for spaced repetition telemetry.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | NO | UUID primary key |
| `user_id` | VARCHAR(36) | NO | User ID |
| `card_id` | VARCHAR(36) | NO | ReviewCard foreign key |
| `rating` | INTEGER | NO | Grade: 1 (Again), 2 (Hard), 3 (Good), 4 (Easy) |
| `interval_days` | INTEGER | NO | New interval after review |
| `ease_factor` | FLOAT | NO | New ease factor after review |
| `duration_ms` | INTEGER | YES | Time spent on card in milliseconds |
| `reviewed_at` | TIMESTAMP | NO | Review timestamp |

---

## 2. Relationships & Integrity

- **User -> ReviewCard**: One-to-Many (`cascade="all, delete-orphan"`).
- **ReviewCard -> ReviewLog**: One-to-Many.
- **UserLessonProgress -> ReviewCard**: `ReviewCard` generation is gated by `UserLessonProgress.is_completed == True`.
- **Ordering**: Queries order by `CASE card_kind WHEN 'theory' THEN 1 WHEN 'quiz' THEN 2 WHEN 'interview' THEN 3 ELSE 4 END, due_at ASC`.
