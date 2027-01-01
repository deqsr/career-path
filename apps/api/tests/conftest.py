"""Keep every pytest import of app.db.session away from the working database.

This module is loaded before test modules are imported.  app.db.session creates its
engine at import time, so a function-scoped fixture would be too late.
"""

import asyncio
import os
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlsplit

import pytest


def _is_unsafe_database_url(url: str) -> bool:
    parsed = urlsplit(url)
    if parsed.scheme.startswith("postgresql"):
        return True  # A shared server must never be an implicit pytest target.
    if not parsed.scheme.startswith("sqlite"):
        return True
    path = unquote(parsed.path).replace("\\", "/")
    if path in ("", "/:memory:"):
        return False
    return Path(path).name.lower() == "career.db"


_inherited_url = os.environ.get("DATABASE_URL")
if _inherited_url and _is_unsafe_database_url(_inherited_url):
    raise RuntimeError("pytest refuses a working or shared DATABASE_URL")

_test_database_dir = tempfile.TemporaryDirectory(prefix="career-path-pytest-")
TEST_DATABASE_PATH = Path(_test_database_dir.name) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DATABASE_PATH.as_posix()}"
os.environ["ENVIRONMENT"] = "test"
# Tests opt into the new workflow explicitly. The developer's local .env must
# not change expectations for unrelated legacy endpoint tests.
os.environ["RETENTION_ENABLED"] = "false"
os.environ["RETENTION_CODE_ENABLED"] = "true"


@pytest.fixture(scope="session")
def isolated_database_path() -> Path:
    """Expose the temporary file for isolation assertions without live DB access."""
    return TEST_DATABASE_PATH


@pytest.fixture(autouse=True)
def refuse_database_url_switch() -> None:
    """Catch accidental attempts to retarget the process after collection."""
    if os.environ.get("DATABASE_URL") != f"sqlite+aiosqlite:///{TEST_DATABASE_PATH.as_posix()}":
        raise RuntimeError("pytest DATABASE_URL changed after isolated engine initialization")


def pytest_sessionstart(session: pytest.Session) -> None:
    """Populate only the disposable database so legacy tests see real curriculum."""
    from app.content.seed import seed_if_empty
    from app.db.base import Base
    from app.db.ensure_schema import ensure_schema
    from app.db.session import SessionLocal, engine

    async def prepare() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
            await connection.run_sync(ensure_schema)
        async with SessionLocal() as db:
            await seed_if_empty(db)

    asyncio.run(prepare())


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    from app.db.session import engine

    asyncio.run(engine.dispose())
    _test_database_dir.cleanup()
