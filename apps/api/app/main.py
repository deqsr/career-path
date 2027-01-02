from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.db.models  # noqa: F401
from app.api.routes import (
    ai_connection,
    analytics,
    assessment,
    auth,
    interview,
    learning,
    lessons,
    mentor,
    notes,
    profile,
    reinforcement,
    review,
    review_priorities,
    roadmap,
    tasks,
    xp,
)
from app.content.seed import seed_if_empty
from app.core.config import get_settings
from app.core.validation_errors import request_validation_error
from app.db.base import Base
from app.db.ensure_schema import ensure_schema
from app.db.schema_revision import require_current_migration
from app.db.session import SessionLocal, engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            # Do not create or alter tables implicitly on runtime startup.
            await conn.run_sync(require_current_migration)
        else:
            # Explicit disposable SQLite tests retain their existing fixture path.
            legacy_tables = [
                table for table in Base.metadata.sorted_tables if not table.info.get("retention")
            ]
            await conn.run_sync(
                lambda sync_conn: Base.metadata.create_all(sync_conn, tables=legacy_tables)
            )
            await conn.run_sync(ensure_schema)
    async with SessionLocal() as session:
        await seed_if_empty(session)
    yield
    await engine.dispose()


settings = get_settings()
app = FastAPI(title="Career Path API", version="0.1.0", lifespan=lifespan)
app.add_exception_handler(RequestValidationError, request_validation_error)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(
        set(settings.allowed_origins + ["http://localhost:3000", "http://127.0.0.1:3000"])
    ),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


@app.get("/health", tags=["system"])
async def health() -> JSONResponse:
    return JSONResponse({"status": "ok", "service": "career-path-api"})


app.include_router(auth.router, prefix="/api/v1")
app.include_router(roadmap.router, prefix="/api/v1")
app.include_router(lessons.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(learning.router, prefix="/api/v1")
app.include_router(assessment.router, prefix="/api/v1")
app.include_router(assessment.canonical_router, prefix="/api/v1")
app.include_router(review.router, prefix="/api/v1")
app.include_router(review_priorities.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(interview.router, prefix="/api/v1")
app.include_router(notes.router, prefix="/api/v1")
app.include_router(mentor.router, prefix="/api/v1")
app.include_router(xp.router, prefix="/api/v1")
app.include_router(reinforcement.router, prefix="/api/v1")
app.include_router(profile.router, prefix="/api/v1")

app.include_router(ai_connection.router, prefix="/api/v1")
