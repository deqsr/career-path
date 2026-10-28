from collections.abc import AsyncGenerator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings

settings = get_settings()
sqlite_database = settings.database_url.startswith("sqlite")
engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,
    connect_args={"timeout": 30.0} if sqlite_database else {},
)

if sqlite_database and engine.url.database not in (None, ":memory:"):
    @event.listens_for(engine.sync_engine, "first_connect")
    def _enable_sqlite_wal(dbapi_connection, _connection_record) -> None:
        # Applied once before the pool serves concurrent tab requests.
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA journal_mode=WAL")
        finally:
            cursor.close()

SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session
