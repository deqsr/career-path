from pydantic import BaseModel, Field


class DiagnosticAnswer(BaseModel):
    question_id: str
    selected_index: int = Field(ge=0, le=10)


class DiagnosticInput(BaseModel):
    answers: list[DiagnosticAnswer] = Field(min_length=1, max_length=30)


class QuizSubmissionInput(BaseModel):
    answers: list[DiagnosticAnswer] = Field(min_length=1, max_length=50)


class RetentionQuizAnswer(BaseModel):
    item_id: str = Field(min_length=1, max_length=64)
    option_id: str = Field(min_length=1, max_length=64)


class RetentionQuizSubmit(BaseModel):
    answers: list[RetentionQuizAnswer] = Field(default_factory=list, max_length=50)


class InterviewQuestionOut(BaseModel):
    id: str
    category: str
    question: str
    model_answer: str
    difficulty: int
