from pathlib import Path

from app.db.session import engine


def test_engine_targets_disposable_database(isolated_database_path: Path) -> None:
    assert engine.url.database == isolated_database_path.as_posix()
    assert isolated_database_path.name != "career.db"
    assert "career-path-pytest-" in str(isolated_database_path)
