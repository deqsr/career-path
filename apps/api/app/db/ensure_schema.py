from sqlalchemy import text
from sqlalchemy.engine import Connection


def ensure_schema(conn: Connection) -> None:
    """Ensures that newly added columns exist in existing database tables."""
    dialect = conn.dialect.name
    if dialect == "sqlite":
        # Ensure notes columns
        notes_cols = {
            row[1] for row in conn.execute(text("PRAGMA table_info(notes)")).fetchall()
        }
        if "lesson_id" not in notes_cols:
            conn.execute(text("ALTER TABLE notes ADD COLUMN lesson_id VARCHAR(64)"))
        if "task_id" not in notes_cols:
            conn.execute(text("ALTER TABLE notes ADD COLUMN task_id VARCHAR(64)"))
        if "tags" not in notes_cols:
            conn.execute(text("ALTER TABLE notes ADD COLUMN tags JSON DEFAULT '[]'"))
        if "is_pinned" not in notes_cols:
            conn.execute(text("ALTER TABLE notes ADD COLUMN is_pinned BOOLEAN DEFAULT 0"))

        # Ensure interview_questions columns
        iq_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(interview_questions)")).fetchall()
        }
        if "grade" not in iq_cols:
            conn.execute(
                text(
                    "ALTER TABLE interview_questions ADD COLUMN grade VARCHAR(32) DEFAULT 'Junior'"
                )
            )
        if "company_type" not in iq_cols:
            conn.execute(
                text("ALTER TABLE interview_questions ADD COLUMN company_type VARCHAR(64)")
            )
        if "key_points" not in iq_cols:
            conn.execute(
                text("ALTER TABLE interview_questions ADD COLUMN key_points JSON DEFAULT '[]'")
            )
        if "red_flags" not in iq_cols:
            conn.execute(
                text("ALTER TABLE interview_questions ADD COLUMN red_flags JSON DEFAULT '[]'")
            )
        if "star_example" not in iq_cols:
            conn.execute(text("ALTER TABLE interview_questions ADD COLUMN star_example JSON"))

        # Ensure user_activities columns
        act_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(user_activities)")).fetchall()
        }
        if "metadata_json" not in act_cols:
            conn.execute(
                text("ALTER TABLE user_activities ADD COLUMN metadata_json JSON DEFAULT '{}'")
            )

        # Ensure users columns
        user_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()
        }
        if "xp" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN xp INTEGER DEFAULT 0"))
        if "level" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN level INTEGER DEFAULT 1"))

        # Ensure lesson_steps columns
        step_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(lesson_steps)")).fetchall()
        }
        if "micro_task" not in step_cols:
            conn.execute(text("ALTER TABLE lesson_steps ADD COLUMN micro_task JSON"))

        # Ensure learning_tasks columns
        task_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(learning_tasks)")).fetchall()
        }
        if "prerequisites" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN prerequisites JSON DEFAULT '[]'"))


