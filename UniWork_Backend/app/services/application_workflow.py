"""Application status state machine.

The rules are pure functions (no database, no HTTP) so they can be unit
tested directly, like app.services.matching. Routes translate the
exceptions below into HTTP responses.
"""
import enum

from app.models.application import ApplicationStatus
from app.models.task import TaskStatus
from app.models.user import UserRole


class Actor(str, enum.Enum):
    """How the current user relates to an application."""

    owner = "owner"          # the company that owns the task
    admin = "admin"
    applicant = "applicant"  # the student who submitted the application
    other = "other"


class WorkflowError(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class ApplicationNotFound(WorkflowError):
    """Maps to 404."""


class TransitionForbidden(WorkflowError):
    """The user may not perform this transition. Maps to 403."""


class TransitionConflict(WorkflowError):
    """The transition is not valid from the current state. Maps to 409."""


TERMINAL_STATUSES = frozenset(
    {ApplicationStatus.accepted, ApplicationStatus.rejected, ApplicationStatus.withdrawn}
)

# (from, to) -> who may perform it. Anything not listed is not allowed.
ALLOWED_TRANSITIONS: dict[tuple[ApplicationStatus, ApplicationStatus], frozenset[Actor]] = {
    (ApplicationStatus.pending, ApplicationStatus.accepted): frozenset({Actor.owner, Actor.admin}),
    (ApplicationStatus.pending, ApplicationStatus.rejected): frozenset({Actor.owner, Actor.admin}),
    (ApplicationStatus.pending, ApplicationStatus.withdrawn): frozenset({Actor.applicant}),
}

# Who may move an application *into* each status, independent of where it is
# now. Checked before the current state so that users without permission get
# 403 and learn nothing about the application's state.
ACTORS_BY_TARGET: dict[ApplicationStatus, frozenset[Actor]] = {}
for (_, _target), _actors in ALLOWED_TRANSITIONS.items():
    ACTORS_BY_TARGET[_target] = ACTORS_BY_TARGET.get(_target, frozenset()) | _actors

FORBIDDEN_MESSAGES = {
    ApplicationStatus.accepted: "Arizani faqat topshiriq egasi yoki admin qabul qilishi yoki rad etishi mumkin.",
    ApplicationStatus.rejected: "Arizani faqat topshiriq egasi yoki admin qabul qilishi yoki rad etishi mumkin.",
    ApplicationStatus.withdrawn: "Arizani faqat uning egasi qaytarib olishi mumkin.",
}
FORBIDDEN_DEFAULT = "Bu arizaning holatini o'zgartirishga ruxsatingiz yo'q."


def resolve_actor(
    *,
    user_id: int,
    user_role: UserRole,
    task_company_id: int,
    application_student_id: int,
) -> Actor:
    if user_role == UserRole.admin:
        return Actor.admin
    if user_id == task_company_id:
        return Actor.owner
    if user_id == application_student_id:
        return Actor.applicant
    return Actor.other


def check_transition(
    current: ApplicationStatus,
    target: ApplicationStatus,
    *,
    actor: Actor,
    task_status: TaskStatus,
) -> None:
    """Raise TransitionForbidden or TransitionConflict if the move is not allowed."""
    permitted = ACTORS_BY_TARGET.get(target, frozenset())
    if actor not in permitted:
        # Owners, admins and applicants asking for an impossible target (such
        # as going back to pending) get a conflict; strangers always get 403.
        if permitted or actor == Actor.other:
            raise TransitionForbidden(FORBIDDEN_MESSAGES.get(target, FORBIDDEN_DEFAULT))

    if current in TERMINAL_STATUSES:
        raise TransitionConflict(
            f"Ariza yakuniy holatda ({current.value}), uni o'zgartirib bo'lmaydi."
        )
    if (current, target) not in ALLOWED_TRANSITIONS:
        if target == ApplicationStatus.pending:
            raise TransitionConflict("Arizani qayta kutilmoqda (pending) holatiga o'tkazib bo'lmaydi.")
        raise TransitionConflict(
            f"Arizani {current.value} holatidan {target.value} holatiga o'tkazib bo'lmaydi."
        )

    if target == ApplicationStatus.accepted and task_status != TaskStatus.open:
        raise TransitionConflict("Topshiriq ochiq emas, arizani qabul qilib bo'lmaydi.")
