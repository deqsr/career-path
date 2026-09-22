import pytest
from pydantic import ValidationError

from app.api.schemas import (
    MentorInput,
    ProgressInput,
    RegisterInput,
    ReviewSubmitInput,
    RunCodeInput,
)


def test_progress_input_validation() -> None:
    # Valid
    p = ProgressInput(status="completed", self_rating=5)
    assert p.status == "completed"
    assert p.self_rating == 5

    # Valid with None self_rating
    p2 = ProgressInput(status="in_progress")
    assert p2.self_rating is None

    # Invalid status
    with pytest.raises(ValidationError):
        ProgressInput(status="unknown_status")

    # Invalid self_rating out of range (ge=0, le=5)
    with pytest.raises(ValidationError):
        ProgressInput(status="completed", self_rating=6)

    with pytest.raises(ValidationError):
        ProgressInput(status="completed", self_rating=-1)


def test_review_submit_input_validation() -> None:
    # Valid
    r = ReviewSubmitInput(card_id="card-123", quality=4)
    assert r.quality == 4

    # Invalid quality
    with pytest.raises(ValidationError):
        ReviewSubmitInput(card_id="card-123", quality=6)

    with pytest.raises(ValidationError):
        ReviewSubmitInput(card_id="card-123", quality=-1)


def test_run_code_input_validation() -> None:
    # Valid
    r = RunCodeInput(code="print('Hello, Ukraine!')")
    assert "print" in r.code

    # Empty code is invalid
    with pytest.raises(ValidationError):
        RunCodeInput(code="")


def test_mentor_input_validation() -> None:
    # Valid
    m = MentorInput(
        api_base_url="http://localhost:20128/v1",
        model="auto/claude-opus",
        api_key="sk-test",
        message="Поясни як працює GIL в Python",
    )
    assert m.model == "auto/claude-opus"
    assert m.message.startswith("Поясни")

    # Invalid URL
    with pytest.raises(ValidationError):
        MentorInput(
            api_base_url="not-a-valid-url",
            model="test",
            api_key="sk-test",
            message="Hi",
        )


def test_register_input_validation() -> None:
    # Valid
    reg = RegisterInput(email="developer@example.com", password="SecurePassword123!")
    assert reg.email == "developer@example.com"

    # Invalid email
    with pytest.raises(ValidationError):
        RegisterInput(email="not-an-email", password="123")

    # Password too short
    with pytest.raises(ValidationError):
        RegisterInput(email="test@example.com", password="short")
