from pydantic import AnyHttpUrl, BaseModel, Field


class AIConnectionInput(BaseModel):
    api_base_url: AnyHttpUrl
    model: str = Field(min_length=1, max_length=160)
    api_key: str = Field(min_length=1, max_length=512)
    fallback_models: list[str] = Field(default_factory=list, max_length=5)


class MentorInput(AIConnectionInput):
    message: str = Field(min_length=1, max_length=8_000)
    node_id: str | None = Field(default=None, max_length=64)
    code: str | None = Field(default=None, max_length=12_000)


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
