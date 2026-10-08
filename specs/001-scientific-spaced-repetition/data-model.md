# Phase 1 Data Model: Scientific Spaced Repetition

## Entities & Schemas

### 1. `ReviewCard` (Updated)

Table: `review_cards`

| Field | Type | Constraints / Defaults | Description |
|---|---|---|---|
| `id` | `String(36)` | PK, UUID | Unique identifier |
| `user_id` | `String(36)` | Index, NOT NULL | Foreign key / reference to learner |
| `card_kind` | `String(32)` | Default `"theory"`, Index | `"theory"`, `"quiz"`, `"micro_task"`, `"interview"`, `"task"` |
| `source_id` | `String(64)` | Index, NOT NULL | Reference to original curriculum element ID |
| `node_id` | `String(64)` | Nullable, Index | Module/roadmap node for topic filtering |
| `prompt` | `Text` | NOT NULL | Question / retrieval cue |
| `model_answer` | `Text` | Nullable | Canonical reference answer revealed on review |
| `explanation` | `Text` | Nullable | Educational rationale and context |
| `options_json` | `JSON` | Nullable, list of strings | Options list for quiz-type cards |
| `key_points_json` | `JSON` | Nullable, list of strings | Self-assessment rubric criteria |
| `ease_factor` | `Float` | Default `2.50` | Cognitive ease factor multiplier |
| `interval_days` | `Integer` | Default `0` | Spaced interval in days |
| `repetitions` | `Integer` | Default `0` | Consecutive successful reviews count |
| `lapses` | `Integer` | Default `0` | Total review failures counter |
| `due_at` | `DateTime(tz=True)` | Index, default `now()` | Next scheduled review datetime |
| `last_reviewed_at` | `DateTime(tz=True)` | Nullable | Timestamp of most recent rating |

Constraints:
- `UniqueConstraint("user_id", "source_id", "card_kind", name="uq_user_card_source_kind")`

---

### 2. `ReviewLog` (New)

Table: `review_logs`

| Field | Type | Constraints / Defaults | Description |
|---|---|---|---|
| `id` | `String(36)` | PK, UUID | Unique review log identifier |
| `user_id` | `String(36)` | Index, NOT NULL | Learner ID |
| `card_id` | `String(36)` | Index, FK to `review_cards.id` | Card reviewed |
| `rating` | `Integer` | NOT NULL | 1 (Again), 2 (Hard), 3 (Good), 4 (Easy) |
| `old_interval_days` | `Integer` | NOT NULL | Interval before review |
| `new_interval_days` | `Integer` | NOT NULL | New scheduled interval |
| `review_duration_seconds` | `Integer` | Default `0` | Time spent on card retrieval |
| `created_at` | `DateTime(tz=True)` | Index, default `now()` | Exact timestamp of the review action |

---

## SQLite Idempotent Migration (`ensure_schema.py`)

```python
# Add missing columns to review_cards
columns_to_add = [
    ("card_kind", "TEXT DEFAULT 'task'"),
    ("node_id", "TEXT"),
    ("prompt", "TEXT DEFAULT ''"),
    ("model_answer", "TEXT"),
    ("explanation", "TEXT"),
    ("options_json", "TEXT"),
    ("key_points_json", "TEXT"),
    ("lapses", "INTEGER DEFAULT 0"),
    ("last_reviewed_at", "DATETIME"),
]
for col_name, col_type in columns_to_add:
    if col_name not in existing_card_cols:
        conn.execute(text(f"ALTER TABLE review_cards ADD COLUMN {col_name} {col_type}"))

# Create review_logs table
conn.execute(text("""
    CREATE TABLE IF NOT EXISTS review_logs (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        card_id VARCHAR(36) NOT NULL,
        rating INTEGER NOT NULL,
        old_interval_days INTEGER NOT NULL,
        new_interval_days INTEGER NOT NULL,
        review_duration_seconds INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
"""))
```
