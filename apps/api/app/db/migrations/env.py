from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool
from sqlalchemy.engine import make_url

from app.core.config import get_settings
from app.db import models  # noqa: F401 — imports all metadata
from app.db.base import Base

config = context.config
# Callers rehearsing a migration may pass an explicit URL.  Normal CLI use still
# takes the configured application URL; an async driver is never used by Alembic.
database_url = make_url(config.attributes.get("database_url") or get_settings().database_url)
sync_driver = {
    "postgresql": "postgresql+psycopg",
    "postgresql+asyncpg": "postgresql+psycopg",
    "sqlite+aiosqlite": "sqlite+pysqlite",
}.get(database_url.drivername)
if sync_driver:
    database_url = database_url.set(drivername=sync_driver)
# Keep the parsed URL out of ConfigParser: percent-escaped credentials and
# socket paths are valid SQLAlchemy URLs, not interpolation directives.

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = create_engine(database_url, poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
