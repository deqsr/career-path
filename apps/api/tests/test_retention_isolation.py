from pathlib import Path

import pytest

from app.db.session import engine


def test_engine_targets_disposable_database(isolated_database_path: Path) -> None:
    assert engine.url.database == isolated_database_path.as_posix()
    assert isolated_database_path.name != "career.db"
    assert "career-path-pytest-" in str(isolated_database_path)


@pytest.mark.asyncio
async def test_sqlite_allows_readers_while_another_tab_writes() -> None:
    async with engine.connect() as connection:
        journal_mode = (await connection.exec_driver_sql("PRAGMA journal_mode")).scalar_one()
        busy_timeout = (await connection.exec_driver_sql("PRAGMA busy_timeout")).scalar_one()
    assert journal_mode.lower() == "wal"
    assert busy_timeout >= 30_000
