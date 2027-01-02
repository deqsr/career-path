"""Run retention browser tests against a disposable SQLite profile only."""

import asyncio
import os
import sys
import tempfile
from pathlib import Path

from alembic import command
from alembic.config import Config

sys.path.insert(0, str(Path(__file__).parents[1]))


async def prepare() -> None:
    from app.content.seed import seed_if_empty
    from app.db.base import Base
    from app.db.session import SessionLocal, engine
    from app.services.review_catalog import publish_module

    async with engine.begin() as connection:
        legacy = [table for table in Base.metadata.sorted_tables if not table.info.get("retention")]
        await connection.run_sync(lambda sync_connection: Base.metadata.create_all(
            sync_connection, tables=legacy))
    async with SessionLocal() as session:
        await seed_if_empty(session)
        await publish_module(session, "python-core", lesson_numbers={1, 2, 3})
    await engine.dispose()


def main() -> None:
    if os.getenv("DATABASE_URL"):
        raise RuntimeError("E2E bootstrap refuses an inherited DATABASE_URL")
    with tempfile.TemporaryDirectory(prefix="career-retention-e2e-") as directory:
        database = Path(directory) / "e2e.db"
        url = f"sqlite+aiosqlite:///{database.as_posix()}"
        os.environ["DATABASE_URL"] = url
        os.environ["ENVIRONMENT"] = "test"
        os.environ["RETENTION_ENABLED"] = "true"
        os.environ["RETENTION_CODE_ENABLED"] = "true"
        os.environ["SANDBOX_URL"] = "http://127.0.0.1:1"  # deterministic runner outage
        os.environ["SANDBOX_UDS_PATH"] = ""
        os.environ["ALLOW_DEMO_USER"] = "false"
        os.environ["CORS_ORIGINS"] = "http://127.0.0.1:3019"
        config = Config()
        config.set_main_option("script_location", str(Path(__file__).parents[1] / "app/db/migrations"))
        config.attributes["database_url"] = url
        command.upgrade(config, "head")
        asyncio.run(prepare())
        import uvicorn

        from app.main import app

        uvicorn.run(app, host="127.0.0.1", port=8019, log_level="warning")


if __name__ == "__main__":
    main()
