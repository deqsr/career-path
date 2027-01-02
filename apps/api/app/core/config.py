from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

LOCAL_DATABASE_URL = "postgresql+asyncpg://career:career@127.0.0.1:5432/career"
LOCAL_JWT_SECRET = "career-path-local-jwt-secret-key-32chars-minimum!"
LOCAL_SANDBOX_TOKEN = "local-development-sandbox-token"
# Keep this known-default list aligned with scripts/check_production_config.py.
KNOWN_INSECURE_SECRETS = {
    LOCAL_JWT_SECRET,
    LOCAL_SANDBOX_TOKEN,
    "change-me-before-production",
    "replace-with-a-long-random-secret-before-production",
    "replace-with-a-long-random-sandbox-token-before-production",
}


def nondefault_production_secret(value: str) -> bool:
    """Necessary length/default check, not a guarantee of randomness."""
    return len(value) >= 32 and value == value.strip() and value not in KNOWN_INSECURE_SECRETS


class Settings(BaseSettings):
    app_name: str = "Career Path API"
    environment: str = "development"
    database_url: str = LOCAL_DATABASE_URL
    jwt_secret: str = LOCAL_JWT_SECRET
    jwt_algorithm: str = "HS256"
    allow_demo_user: bool = True
    # Account that /auth/restore-dev-session signs into; falls back to the
    # oldest user. The endpoint only works while ALLOW_DEMO_USER is true.
    dev_session_email: str | None = None
    cors_origins: str = "http://localhost:3000"
    sandbox_url: str = "http://localhost:8001"
    sandbox_uds_path: str | None = None
    sandbox_shared_token: str = LOCAL_SANDBOX_TOKEN
    embedding_model: str = "intfloat/multilingual-e5-small"
    ai_allow_private_endpoints: bool = True
    retention_enabled: bool = False
    retention_ai_grading_enabled: bool = False
    retention_code_enabled: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def reject_unsafe_production_defaults(self) -> "Settings":
        if self.environment == "production":
            if self.allow_demo_user:
                raise ValueError("ALLOW_DEMO_USER має бути false у production")
            if not nondefault_production_secret(self.jwt_secret):
                raise ValueError("JWT_SECRET потребує не менше 32 символів, без крайніх пробілів і відомих шаблонів")
            if not nondefault_production_secret(self.sandbox_shared_token):
                raise ValueError("SANDBOX_SHARED_TOKEN потребує не менше 32 символів, без крайніх пробілів і відомих шаблонів")
            if self.ai_allow_private_endpoints:
                raise ValueError("AI_ALLOW_PRIVATE_ENDPOINTS має бути false у production")
        try:
            url = make_url(self.database_url)
            driver = url.drivername
        except (ArgumentError, ValueError):
            raise ValueError("DATABASE_URL must be a valid database URL") from None
        if driver not in {"postgresql+asyncpg", "postgresql+psycopg"} and not (
            self.environment == "test" and driver == "sqlite+aiosqlite"
        ):
            raise ValueError(
                "DATABASE_URL requires PostgreSQL with an async driver. "
                "SQLite is supported only in isolated test mode; preserve the legacy database for migration."
            )
        if self.environment == "production" and url == make_url(LOCAL_DATABASE_URL):
            raise ValueError("DATABASE_URL must not use the default development database in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
