import asyncio

from app.content.seed import sync_curriculum
from app.db.base import Base
from app.db.ensure_schema import ensure_schema
from app.db.session import SessionLocal, engine


async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_schema)
    async with SessionLocal() as session:
        await sync_curriculum(session)
    print("DATABASE_SYNC_SUCCESSFUL")


if __name__ == "__main__":
    asyncio.run(main())
