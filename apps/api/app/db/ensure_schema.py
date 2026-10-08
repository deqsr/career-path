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
        if "target_lesson_id" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN target_lesson_id VARCHAR(64)"))
        if "solution_code" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN solution_code TEXT"))
        if "solution_explanation" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN solution_explanation TEXT"))
        if "bonus_xp" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN bonus_xp INTEGER DEFAULT 50"))
        if "decomposition_steps" not in task_cols:
            conn.execute(text("ALTER TABLE learning_tasks ADD COLUMN decomposition_steps JSON DEFAULT '[]'"))

        # Ensure user_task_progress columns
        utp_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(user_task_progress)")).fetchall()
        }
        if "submitted_code" not in utp_cols:
            conn.execute(text("ALTER TABLE user_task_progress ADD COLUMN submitted_code TEXT"))

        # Ensure user_lesson_progress table and columns
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS user_lesson_progress (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL,
                lesson_id VARCHAR(64) NOT NULL,
                is_completed BOOLEAN DEFAULT 0,
                completed_at TIMESTAMP,
                step_data JSON,
                CONSTRAINT uq_user_lesson_progress UNIQUE (user_id, lesson_id),
                FOREIGN KEY (lesson_id) REFERENCES lessons(id)
            )
        """
            )
        )
        ulp_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(user_lesson_progress)")).fetchall()
        }
        if "step_data" not in ulp_cols:
            conn.execute(text("ALTER TABLE user_lesson_progress ADD COLUMN step_data JSON"))

        # Ensure student_evaluations table
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS student_evaluations (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL,
                evaluator_type VARCHAR(32) DEFAULT 'human_mentor',
                evaluator_name VARCHAR(128) DEFAULT 'Tech Lead & AI Mentor',
                version_title VARCHAR(200) NOT NULL,
                overall_score FLOAT NOT NULL,
                current_level_label VARCHAR(64) NOT NULL,
                summary TEXT NOT NULL,
                radar_competencies JSON DEFAULT '[]',
                strengths JSON DEFAULT '[]',
                bottlenecks JSON DEFAULT '[]',
                theory_mastery JSON DEFAULT '{}',
                action_plan JSON DEFAULT '[]',
                full_report_markdown TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """
            )
        )
        # Ensure review_cards columns
        rc_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(review_cards)")).fetchall()
        }
        if "card_kind" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN card_kind VARCHAR(32) DEFAULT 'task'"))
        if "node_id" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN node_id VARCHAR(64)"))
        if "prompt" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN prompt TEXT DEFAULT ''"))
        if "model_answer" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN model_answer TEXT"))
        if "explanation" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN explanation TEXT"))
        if "options" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN options JSON"))
        if "key_points" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN key_points JSON"))
        if "lapses" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN lapses INTEGER DEFAULT 0"))
        if "last_reviewed_at" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN last_reviewed_at TIMESTAMP"))
        if "challenge_type" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN challenge_type VARCHAR(32)"))
        if "code_starter" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN code_starter TEXT"))
        if "code_test" not in rc_cols:
            conn.execute(text("ALTER TABLE review_cards ADD COLUMN code_test TEXT"))

        # Ensure review_logs table
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS review_logs (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL,
                card_id VARCHAR(36) NOT NULL,
                rating INTEGER NOT NULL,
                old_interval_days INTEGER NOT NULL DEFAULT 0,
                new_interval_days INTEGER NOT NULL DEFAULT 0,
                review_duration_seconds INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """
            )
        )



