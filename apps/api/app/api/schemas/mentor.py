from typing import Literal

from pydantic import AnyHttpUrl, BaseModel, Field


class AIConnectionInput(BaseModel):
    api_base_url: AnyHttpUrl = Field(default="http://127.0.0.1:20128/v1")
    model: str = Field(default="auto/best-coding", max_length=160)
    api_key: str = Field(default="sk-sillytavern-key", max_length=512)
    fallback_models: list[str] = Field(default_factory=list, max_length=5)


class MentorInput(AIConnectionInput):
    mode: Literal["mentor", "socratic"] = "mentor"
    explanation_style: Literal["example", "steps", "conceptual"] | None = None
    response_locale: Literal["en", "uk"] | None = None
    message: str = Field(min_length=1, max_length=8_000)
    node_id: str | None = Field(default=None, max_length=64)
    code: str | None = Field(default=None, max_length=12_000)
    task_title: str | None = Field(default=None, max_length=200)
    task_prompt: str | None = Field(default=None, max_length=8_000)
    step_title: str | None = Field(default=None, max_length=200)
    theory_context: str | None = Field(default=None, max_length=8_000)
    code_output: str | None = Field(default=None, max_length=8_000)


class TaskReviewInput(AIConnectionInput):
    task_id: str = Field(min_length=1, max_length=64)
    code: str = Field(min_length=1, max_length=12_000)


class RunCodeInput(BaseModel):
    code: str = Field(min_length=1, max_length=12_000)
    stdin: str = Field(default="", max_length=4_000)


class MentorMessageOut(BaseModel):
    content: str
    model: str
    conversation_id: str
