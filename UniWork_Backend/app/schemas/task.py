from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from app.models.task import TaskCategory, TaskStatus
from app.models.application import ApplicationStatus


class TaskCreate(BaseModel):
    title: str = Field(min_length=4, max_length=180)
    description: str = Field(min_length=20, max_length=10000)
    category: TaskCategory = TaskCategory.other
    skills_required: str | None = Field(default=None, max_length=1000)
    budget_usd: int = Field(gt=0, le=1000000)
    estimated_days: int = Field(default=7, gt=0, le=365)


class TaskUpdate(BaseModel):
    # Status is not editable here: it changes only through the state machine
    # (accepting an application, POST /tasks/{id}/complete or /cancel).
    # Unknown fields, including "status", are rejected with 422 rather than
    # silently ignored, so a client cannot believe a status change succeeded.
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=4, max_length=180)
    description: str | None = Field(default=None, min_length=20, max_length=10000)
    category: TaskCategory | None = None
    skills_required: str | None = Field(default=None, max_length=1000)
    budget_usd: int | None = Field(default=None, gt=0, le=1000000)
    estimated_days: int | None = Field(default=None, gt=0, le=365)


class TaskPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    company_id: int
    title: str
    description: str
    category: TaskCategory
    skills_required: str | None
    budget_usd: int
    estimated_days: int
    status: TaskStatus
    created_at: datetime
    # The posting company's display name (no email or other contact data).
    company_name: str | None = None


class CompanyTaskPublic(TaskPublic):
    """A company's own task with its application counts (GET /tasks/mine)."""

    applications_count: int = 0
    pending_applications: int = 0


class ApplicationCreate(BaseModel):
    cover_letter: str | None = Field(default=None, max_length=5000)


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus


class ApplicationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: int
    student_id: int
    cover_letter: str | None
    status: ApplicationStatus
    created_at: datetime
    task: TaskPublic
    # The other side's email, only once the application is accepted and only
    # for its two parties (app.services.contacts). Otherwise null.
    contact_email: str | None = None


class ApplicantSummary(BaseModel):
    """What a task owner sees about an applicant.

    Deliberately no email or other contact details: the company decides from
    the profile. After acceptance the email comes in the application's
    contact_email field instead (app.services.contacts).
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    skills: str | None
    bio: str | None
    university: str | None = None
    study_year: int | None = None


class TaskApplicationPublic(ApplicationPublic):
    """An application as listed for the task owner, with the applicant."""
    student: ApplicantSummary


class TaskMatchResult(TaskPublic):
    match_score: int
    matched_skills: list[str]
    missing_skills: list[str]
    match_reason: str

