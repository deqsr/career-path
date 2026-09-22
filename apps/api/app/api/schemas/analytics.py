from datetime import date

from pydantic import BaseModel


class DailyStats(BaseModel):
    date: date
    tasks_completed: int
    quiz_score: int
    minutes_studied: int


class WeeklyStatsOut(BaseModel):
    days: list[DailyStats]


class ReadinessOut(BaseModel):
    overall_percent: int
    practice_percent: int
    quiz_percent: int
    review_retention_percent: int
    interview_percent: int
    weakest_module_id: str | None = None
    strongest_module_id: str | None = None


class ModuleProgressOut(BaseModel):
    node_id: str
    title: str
    tasks_done: int
    tasks_total: int
    quiz_best_score: int | None = None
    mastery_percent: int
