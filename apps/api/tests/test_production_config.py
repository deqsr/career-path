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


@pytest.mark.parametrize("secret", ["career-path-local-jwt-secret-key-32chars-minimum!", "short"])
def test_production_rejects_known_or_short_jwt_secret(secret: str) -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(
            environment="production",
            jwt_secret=secret,
            sandbox_shared_token="b" * 48,
            allow_demo_user=False,
            ai_allow_private_endpoints=False,
        )


@pytest.mark.parametrize("field", ["jwt_secret", "sandbox_shared_token"])
@pytest.mark.parametrize("candidate", [
    "",
    "x" * 31,
    " " + "x" * 32,
    "x" * 32 + " ",
    "career-path-local-jwt-secret-key-32chars-minimum!",
    "local-development-sandbox-token",
    "change-me-before-production",
    "replace-with-a-long-random-secret-before-production",
    "replace-with-a-long-random-sandbox-token-before-production",
])
def test_production_rejects_short_whitespace_or_known_placeholder_secrets(field, candidate):
    values = {"jwt_secret": "synthetic-jwt-" * 4,
              "sandbox_shared_token": "synthetic-token-" * 4}
    values[field] = candidate
    with pytest.raises(ValidationError, match=field.upper()):
        Settings(environment="production", allow_demo_user=False,
                 ai_allow_private_endpoints=False, _env_file=None, **values)


def test_production_accepts_exact_minimum_and_development_defaults_remain_available():
    settings = Settings(environment="production", jwt_secret="a" * 32,
                        sandbox_shared_token="b" * 32, allow_demo_user=False,
                        ai_allow_private_endpoints=False, _env_file=None)
    assert settings.environment == "production"
    local = Settings(environment="development", jwt_secret="development-fixture",
                     sandbox_shared_token="local-development-sandbox-token", _env_file=None)
    assert local.environment == "development"


def test_settings_validation_message_does_not_render_secret_inputs():
    jwt = " private-synthetic-jwt-marker-" * 3
    token = "private-synthetic-token-marker-" * 3
    with pytest.raises(ValidationError) as exc:
        Settings(environment="production", jwt_secret=jwt, sandbox_shared_token=token,
                 allow_demo_user=False, ai_allow_private_endpoints=False, _env_file=None)
    rendered = str(exc.value)
    assert "JWT_SECRET" in rendered
    assert "private-synthetic-jwt-marker" not in rendered
    assert "private-synthetic-token-marker" not in rendered
