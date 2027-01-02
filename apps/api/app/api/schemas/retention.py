"""Canonical, versioned retention request contracts.

The AI connection is a transient transport setting.  Services must exclude it
from stored attempts, business hashes, and logs.
"""

from typing import Annotated, Literal

from pydantic import (
    AnyHttpUrl,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StringConstraints,
    model_validator,
)


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


NonBlank4000 = Annotated[str, StringConstraints(min_length=1, max_length=4000, strip_whitespace=True)]
NonBlankId = Annotated[str, StringConstraints(min_length=1, max_length=64, strip_whitespace=True)]


class ShortAnswer(StrictModel):
    kind: Literal["short_answer"]
    text: NonBlank4000


class PredictOutput(StrictModel):
    kind: Literal["predict_output"]
    stdout: NonBlank4000 | None = None
    no_output: Literal[True] | None = None

    @model_validator(mode="after")
    def exactly_one_response(self) -> "PredictOutput":
        if (self.stdout is None) == (self.no_output is None):
            raise ValueError("Provide either stdout or no_output=true")
        return self


class ChoiceAnswer(StrictModel):
    kind: Literal["choice"]
    option_id: NonBlankId


class CodeAnswer(StrictModel):
    kind: Literal["code"]
    code: str

    @model_validator(mode="after")
    def valid_utf8_size(self) -> "CodeAnswer":
        if not 1 <= len(self.code.encode("utf-8")) <= 12000 or not self.code.strip():
            raise ValueError("code must contain 1..12000 UTF-8 bytes and non-whitespace content")
        return self


class PracticeRunInput(StrictModel):
    code: str
    stdin: str = Field(default="", max_length=4000)

    @model_validator(mode="after")
    def valid_utf8_size(self) -> "PracticeRunInput":
        if not 1 <= len(self.code.encode("utf-8")) <= 12000 or not self.code.strip():
            raise ValueError("code must contain 1..12000 UTF-8 bytes and non-whitespace content")
        return self


AnswerPayload = Annotated[
    ShortAnswer | PredictOutput | ChoiceAnswer | CodeAnswer,
    Field(discriminator="kind"),
]


class AIConnection(StrictModel):
    api_base_url: AnyHttpUrl
    model: Annotated[str, StringConstraints(min_length=1, max_length=160)]
    api_key: Annotated[str, StringConstraints(min_length=1, max_length=512)]
    fallback_models: list[Annotated[str, StringConstraints(min_length=1, max_length=160)]] = Field(
        default_factory=list, max_length=1
    )


class DailySessionCreate(StrictModel):
    mode: Literal["daily"]
    budget_seconds: Literal[600, 900]
    module_id: NonBlankId | None = None


class PracticeSessionCreate(StrictModel):
    mode: Literal["practice"]
    objective_id: NonBlankId | None = None
    module_id: NonBlankId | None = None
    objective_ids: list[NonBlankId] | None = Field(default=None, min_length=2, max_length=5)
    limit: int = Field(default=5, ge=1, le=12)

    @model_validator(mode="after")
    def scope_required(self) -> "PracticeSessionCreate":
        if self.objective_ids is not None:
            if self.objective_id is not None or self.module_id is not None:
                raise ValueError("Selected objectives cannot be combined with another practice scope")
            if len(set(self.objective_ids)) != len(self.objective_ids):
                raise ValueError("Selected objectives must be distinct")
            if self.limit < len(self.objective_ids):
                raise ValueError("Practice limit must include every selected objective")
        elif self.objective_id is None and self.module_id is None:
            raise ValueError("Practice requires objective_id, objective_ids or module_id")
        return self


SessionCreate = Annotated[
    DailySessionCreate | PracticeSessionCreate, Field(discriminator="mode")
]


class DraftUpdate(StrictModel):
    expected_version: int = Field(ge=1)
    answer_payload: AnswerPayload
    active_duration_seconds: int = Field(ge=0, le=3600)


class AttemptCreate(StrictModel):
    expected_version: int = Field(ge=1)
    attempt_kind: Literal["answer", "dont_remember", "skip"]
    answer_payload: AnswerPayload | None = None
    active_duration_seconds: int = Field(ge=0, le=3600)
    effort: Literal["hard", "good", "easy"] = "good"
    ai_consent: StrictBool = Field(default=False, exclude=True)
    ai_connection: AIConnection | None = Field(default=None, exclude=True)

    @model_validator(mode="after")
    def payload_matches_kind(self) -> "AttemptCreate":
        if (self.attempt_kind == "answer") != (self.answer_payload is not None):
            raise ValueError("answer requires a payload; skip/dont_remember forbid it")
        return self


class SessionAction(StrictModel):
    action: Literal["pause", "resume", "finish"]
    expected_version: int = Field(ge=1)


class CriterionDecision(StrictModel):
    criterion_id: NonBlankId
    status: Literal["met", "partial", "missed"]


class SelfCheckInput(StrictModel):
    expected_version: int = Field(ge=1)
    decisions: list[CriterionDecision] = Field(min_length=1, max_length=5)
    effort: Literal["hard", "good", "easy"] = "good"


class EffortInput(StrictModel):
    expected_version: int = Field(ge=1)
    effort: Literal["hard", "good", "easy"]


class DisputeInput(StrictModel):
    expected_version: int = Field(ge=1)
    reason: Annotated[str, StringConstraints(min_length=5, max_length=2000, strip_whitespace=True)]


class ReevaluateInput(StrictModel):
    expected_version: int = Field(ge=1)
    ai_consent: StrictBool = Field(default=False, exclude=True)
    ai_connection: AIConnection = Field(exclude=True)
