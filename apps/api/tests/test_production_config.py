import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_insecure_defaults_are_rejected_in_production() -> None:
    with pytest.raises(ValidationError, match="ALLOW_DEMO_USER"):
        Settings(environment="production", allow_demo_user=True)


def test_production_accepts_non_demo_safe_settings() -> None:
    settings = Settings(
        environment="production",
        jwt_secret="a" * 48,
        sandbox_shared_token="b" * 48,
        allow_demo_user=False,
        ai_allow_private_endpoints=False,
    )

    assert settings.environment == "production"
