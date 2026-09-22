from pydantic import AnyHttpUrl, BaseModel, Field


class RegisterInput(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=12, max_length=128)


class LoginInput(RegisterInput):
    pass


class TokenOutput(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ProgressInput(BaseModel):
    status: str = Field(pattern="^(not_started|in_progress|completed)$")
    self_rating: int | None = Field(default=None, ge=0, le=5)


class DiagnosticAnswer(BaseModel):
    question_id: str
    selected_index: int = Field(ge=0, le=10)


class DiagnosticInput(BaseModel):
    answers: list[DiagnosticAnswer] = Field(min_length=1, max_length=30)


class QuizSubmissionInput(BaseModel):
    answers: list[DiagnosticAnswer] = Field(min_length=1, max_length=10)


class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_markdown: str = Field(min_length=1, max_length=20_000)
    node_id: str | None = Field(default=None, max_length=64)


class MentorInput(BaseModel):
    message: str = Field(min_length=1, max_length=8_000)
    api_base_url: AnyHttpUrl
    model: str = Field(min_length=1, max_length=160)
    api_key: str = Field(min_length=1, max_length=512)
    fallback_models: list[str] = Field(default_factory=list, max_length=5)
    node_id: str | None = Field(default=None, max_length=64)
    code: str | None = Field(default=None, max_length=12_000)


class RunCodeInput(BaseModel):
    code: str = Field(min_length=1, max_length=12_000)
    stdin: str = Field(default="", max_length=4_000)
