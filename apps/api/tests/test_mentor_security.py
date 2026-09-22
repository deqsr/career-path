import pytest
from fastapi import HTTPException

from app.core.config import Settings
from app.services.mentor import validate_ai_endpoint


def test_local_endpoint_allowed_for_local_development() -> None:
    settings = Settings(ai_allow_private_endpoints=True)
    assert (
        validate_ai_endpoint("http://localhost:20128/v1", settings) == "http://localhost:20128/v1"
    )


def test_private_endpoint_rejected_for_production_policy() -> None:
    settings = Settings(ai_allow_private_endpoints=False)
    with pytest.raises(HTTPException):
        validate_ai_endpoint("http://localhost:20128/v1", settings)
