from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Career Path API"
    environment: str = "development"
    database_url: str = "sqlite+aiosqlite:///career.db"
    jwt_secret: str = "career-path-local-jwt-secret-key-32chars-minimum!"
    jwt_algorithm: str = "HS256"
    allow_demo_user: bool = True
    cors_origins: str = "http://localhost:3000"
    sandbox_url: str = "http://localhost:8001"
    sandbox_uds_path: str | None = None
    sandbox_shared_token: str = "local-development-sandbox-token"
    embedding_model: str = "intfloat/multilingual-e5-small"
    ai_allow_private_endpoints: bool = True
    retention_enabled: bool = False
    retention_ai_grading_enabled: bool = False
    retention_code_enabled: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def reject_unsafe_production_defaults(self) -> "Settings":
        if self.environment == "production":
            if self.allow_demo_user:
                raise ValueError("ALLOW_DEMO_USER має бути false у production")
            if self.jwt_secret == "change-me-before-production" or len(self.jwt_secret) < 32:
                raise ValueError("JWT_SECRET має бути випадковим значенням від 32 символів")
            if self.sandbox_shared_token == "local-development-sandbox-token":
                raise ValueError("SANDBOX_SHARED_TOKEN має бути випадковим у production")
            if self.ai_allow_private_endpoints:
                raise ValueError("AI_ALLOW_PRIVATE_ENDPOINTS має бути false у production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
