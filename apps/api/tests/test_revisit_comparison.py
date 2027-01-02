import asyncio
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

from sqlalchemy.dialects import postgresql

from app.services.revisit_comparison import compare_revisits, objective_revisit_comparison


def row(day, status="correct", **overrides):
    submitted = datetime(2026, 1, 1, tzinfo=UTC) + timedelta(days=day)
    fields = dict(
        objective_id="objective", title="Authored skill", lesson_id="lesson",
        item_id="item", item_version=1, session_id=f"session-{day}",
        submitted_at=submitted, evaluated_at=submitted,
        current_authored_item=True, attempt_kind="answer",
        hinted=False, revealed=False, retry=None, mode="daily",
        attempt_status=status, status=status, method="deterministic", rubric_version=1,
    )
    fields.update(overrides)
    return SimpleNamespace(**fields)


def test_nonoverlapping_pairs_and_exact_windows():
    result = compare_revisits([
        row(0, "partial"), row(7), row(14), row(35, "incorrect"),
        row(56), row(62),  # 6 days is too short
    ])
    objective = result["objectives"][0]
    first, second = objective["windows"]
    assert objective["pair_count"] == 2
    assert first["pair_count"] == first["improved"] == 1
    assert first["baseline_correct_percent"] == 0
    assert first["revisit_correct_percent"] == 100
    assert second["pair_count"] == second["declined"] == 1
    assert second["baseline_correct_percent"] == 100
    assert second["revisit_correct_percent"] == 0


def test_intervening_exposures_versions_and_unverified_reset():
    for exposure in (
        row(3, hinted=True),
        row(3, retry="earlier"),
        row(3, attempt_status="disputed"),
        row(3, current_authored_item=False),
        row(3, rubric_version=2),
        row(3, method="self_check"),
        row(3, mode="quiz"),
        row(3, item_id="other"),
    ):
        result = compare_revisits([row(0), exposure, row(8)])
        assert result["status"] == "insufficient_comparable_revisits"
        assert result["objectives"][0]["windows"][0]["baseline_correct_percent"] is None
    assert compare_revisits([row(0), row(8, item_version=2, rubric_version=2)])["status"] != "observed"


def test_feedback_overlap_and_same_session_excluded():
    late = datetime(2026, 1, 20, tzinfo=UTC)
    assert compare_revisits([row(0, evaluated_at=late), row(8), row(16)])["status"] != "observed"
    assert compare_revisits([row(0), row(8, session_id="session-0")])["status"] != "observed"
    assert compare_revisits([row(0), row(8, mode="practice")])["status"] != "observed"


def test_no_evidence_and_objective_separation():
    assert compare_revisits([])["objectives"] == []
    result = compare_revisits([row(0), row(8, objective_id="different")])
    assert result["status"] == "insufficient_comparable_revisits"
    assert len(result["objectives"]) == 2


def test_query_is_metadata_only_and_account_scoped():
    class Empty:
        def all(self):
            return []

    class Mock:
        async def execute(self, statement):
            compiled = statement.compile(dialect=postgresql.dialect())
            sql = str(compiled)
            assert "retention_attempts.user_id" in sql
            assert "review_sessions.user_id" in sql
            assert "review_states.user_id" in sql
            assert "answer_payload" not in sql
            assert "reference_answer" not in sql
            assert "retention_evaluations.revision" in sql
            assert "review_item_versions.source_id" in sql
            assert "synthetic" in compiled.params.values()
            return Empty()

    result = asyncio.run(objective_revisit_comparison(Mock(), "synthetic"))
    assert result["objectives"] == []
