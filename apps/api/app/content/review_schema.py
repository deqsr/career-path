"""Validation gate for authored review banks; never reads or writes a user DB."""

from collections import Counter, defaultdict
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Title = Annotated[str, StringConstraints(min_length=1, max_length=200, strip_whitespace=True)]
Prompt = Annotated[str, StringConstraints(min_length=1, max_length=8000, strip_whitespace=True)]
Reference = Annotated[str, StringConstraints(min_length=1, max_length=8000, strip_whitespace=True)]
ContentId = Annotated[str, StringConstraints(min_length=1, max_length=64, strip_whitespace=True)]


class ReviewModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RubricCriterion(ReviewModel):
    criterion_id: ContentId
    description: Prompt


class ChoiceOption(ReviewModel):
    option_id: ContentId
    text: Prompt
    misconception: str | None = None


class PrivateCase(ReviewModel):
    label: ContentId
    args: list[object] = Field(max_length=20)
    expected: object


class Objective(ReviewModel):
    id: ContentId
    lesson_id: ContentId | None
    owner_user_id: ContentId | None = None
    title: Title
    priority: int = Field(ge=0)
    prerequisite_lesson_ids: list[ContentId] = Field(default_factory=list)


class ItemVersion(ReviewModel):
    item_id: ContentId
    version: int = Field(ge=1)
    objective_id: ContentId
    kind: Literal["short_answer", "predict_output", "choice", "code"]
    variant_family_id: ContentId
    prompt_markdown: Prompt
    reference_answer: Reference
    explanation: Reference
    rubric: list[RubricCriterion] = Field(min_length=1, max_length=5)
    required_lesson_ids: list[ContentId] = Field(default_factory=list)
    estimated_seconds: int = Field(ge=30, le=2400)
    practice_only: bool = False
    publication_status: Literal["draft", "validated", "published", "suspended", "retired"]
    source_type: Literal["lesson", "note"]
    source_id: ContentId
    owner_user_id: ContentId | None = None
    options: list[ChoiceOption] | None = None
    correct_option_id: ContentId | None = None
    expected_stdout: str | None = None
    runtime_version: str | None = None
    function_name: ContentId | None = None
    starter_code: str | None = None
    private_tests: list[PrivateCase] | None = None

    @model_validator(mode="after")
    def validate_format(self) -> "ItemVersion":
        criterion_ids = [criterion.criterion_id for criterion in self.rubric]
        if len(criterion_ids) != len(set(criterion_ids)):
            raise ValueError("rubric criterion_id values must be unique")
        if not self.practice_only and self.estimated_seconds > 180:
            raise ValueError("daily item must be 30..180 seconds")
        if self.kind == "choice":
            options = self.options or []
            if not 3 <= len(options) <= 5:
                raise ValueError("choice needs 3..5 options")
            ids = [option.option_id for option in options]
            texts = [option.text.casefold() for option in options]
            if len(set(ids)) != len(ids) or len(set(texts)) != len(texts):
                raise ValueError("choice option IDs and texts must be unique")
            if self.correct_option_id not in ids:
                raise ValueError("correct_option_id must identify a choice option")
            correct_text = next(option.text for option in options if option.option_id == self.correct_option_id)
            if self.reference_answer != correct_text:
                raise ValueError("choice reference_answer must match the correct option text")
            if self.publication_status == "published" and any(
                option.option_id != self.correct_option_id and
                (not option.misconception or not option.misconception.strip()) for option in options
            ):
                raise ValueError("published distractors require an authored misconception")
        elif self.options is not None or self.correct_option_id is not None:
            raise ValueError("choice fields are valid only for choice items")
        if self.kind == "predict_output" and self.expected_stdout is None:
            raise ValueError("predict_output requires expected_stdout")
        if self.kind == "code":
            if self.runtime_version not in {"3.12", "3.13", "3.14"}:
                raise ValueError("code item must declare a supported Python runtime")
            if not self.private_tests or not self.function_name:
                raise ValueError("code item requires a function name and private tests")
            if not self.function_name.isidentifier() or not self.starter_code:
                raise ValueError("code item needs an identifier and starter code")
            if not 1 <= len(self.private_tests) <= 20:
                raise ValueError("code item needs 1..20 private cases")
        elif self.runtime_version is not None or self.private_tests is not None or self.function_name is not None:
            raise ValueError("runtime/private tests are valid only for code items")
        return self


class ReviewCatalog(ReviewModel):
    module_id: ContentId
    catalog_revision: int = Field(ge=1)
    objectives: list[Objective]
    items: list[ItemVersion]


def validate_catalog(data: dict, known_lesson_ids: set[str]) -> ReviewCatalog:
    """Return a parsed catalog or raise ValueError before anything is published."""
    catalog = ReviewCatalog.model_validate(data)
    objective_ids = [objective.id for objective in catalog.objectives]
    if len(objective_ids) != len(set(objective_ids)):
        raise ValueError("duplicate objective ID")
    objective_by_id = {objective.id: objective for objective in catalog.objectives}
    lesson_objectives: dict[str, set[str]] = defaultdict(set)
    for objective in catalog.objectives:
        if objective.lesson_id is None:
            if objective.owner_user_id is None or objective.prerequisite_lesson_ids:
                raise ValueError("only an owner-scoped standalone note may omit prerequisites")
        elif objective.lesson_id not in known_lesson_ids:
            raise ValueError(f"unknown lesson {objective.lesson_id}")
        elif objective.lesson_id not in objective.prerequisite_lesson_ids:
            raise ValueError("objective prerequisites must include its own lesson")
        if not set(objective.prerequisite_lesson_ids) <= known_lesson_ids:
            raise ValueError("objective uses unknown prerequisite")
        if objective.lesson_id is not None:
            lesson_objectives[objective.lesson_id].add(objective.id)
    item_versions = [(item.item_id, item.version) for item in catalog.items]
    if len(item_versions) != len(set(item_versions)):
        raise ValueError("duplicate item version")
    authored_counts: Counter[str] = Counter()
    for item in catalog.items:
        objective = objective_by_id.get(item.objective_id)
        if objective is None:
            raise ValueError(f"unknown objective {item.objective_id}")
        if not set(item.required_lesson_ids) <= known_lesson_ids:
            raise ValueError("item uses unknown prerequisite")
        if not set(objective.prerequisite_lesson_ids) <= set(item.required_lesson_ids):
            raise ValueError("item prerequisites cannot weaken objective prerequisites")
        if item.source_type == "lesson" and item.source_id not in known_lesson_ids:
            raise ValueError("item references unknown source lesson")
        if objective.lesson_id is None and (
            item.source_type != "note" or item.owner_user_id != objective.owner_user_id
        ):
            raise ValueError("standalone note item must match its owner")
        if item.publication_status in ("published", "validated"):
            authored_counts[item.objective_id] += 1
    for lesson_id, goals in lesson_objectives.items():
        if not 3 <= len(goals) <= 5:
            raise ValueError(f"authored lesson {lesson_id} requires 3..5 objectives")
        if any(authored_counts[goal] < 2 for goal in goals):
            raise ValueError(f"authored lesson {lesson_id} requires two items per objective")
    return catalog
