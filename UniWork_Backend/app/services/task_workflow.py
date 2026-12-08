"""Task status state machine.

Same structure as app.services.application_workflow: pure rule functions
that can be unit tested without HTTP or a database, plus a transactional
service used by the routes.

    open        -> in_progress  only by accepting an application
                                (application_workflow), never directly
    open        -> cancelled    owner or admin; pending applications rejected
    in_progress -> completed    owner or admin
    in_progress -> cancelled    owner or admin; the accepted application
                                stays accepted (it records the hiring decision)
    completed, cancelled        terminal
"""
import enum

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.application import ApplicationStatus, TaskApplication
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.services.application_workflow import (
    TransitionConflict,
    TransitionForbidden,
    WorkflowError,
)


class TaskActor(str, enum.Enum):
    owner = "owner"  # the company that posted the task
    admin = "admin"
    other = "other"


class TaskNotFound(WorkflowError):
    """Maps to 404."""


TERMINAL_TASK_STATUSES = frozenset({TaskStatus.completed, TaskStatus.cancelled})

OWNER_OR_ADMIN = frozenset({TaskActor.owner, TaskActor.admin})

# (from, to) -> who may perform it through the task endpoints.
ALLOWED_TASK_TRANSITIONS: dict[tuple[TaskStatus, TaskStatus], frozenset[TaskActor]] = {
    (TaskStatus.open, TaskStatus.cancelled): OWNER_OR_ADMIN,
    (TaskStatus.in_progress, TaskStatus.completed): OWNER_OR_ADMIN,
    (TaskStatus.in_progress, TaskStatus.cancelled): OWNER_OR_ADMIN,
}

FORBIDDEN_MESSAGE = "Topshiriq holatini faqat uning egasi yoki admin o'zgartirishi mumkin."


def resolve_task_actor(*, user_id: int, user_role: UserRole, task_company_id: int) -> TaskActor:
    if user_role == UserRole.admin:
        return TaskActor.admin
    if user_id == task_company_id:
        return TaskActor.owner
    return TaskActor.other


def check_task_transition(current: TaskStatus, target: TaskStatus, *, actor: TaskActor) -> None:
    """Raise TransitionForbidden (403) or TransitionConflict (409) if not allowed.

    Permission is checked first, so unrelated users learn nothing about the
    task's state.
    """
    if actor not in OWNER_OR_ADMIN:
        raise TransitionForbidden(FORBIDDEN_MESSAGE)

    if current in TERMINAL_TASK_STATUSES:
        raise TransitionConflict(
            f"Topshiriq yakuniy holatda ({current.value}), uni o'zgartirib bo'lmaydi."
        )
    if target == TaskStatus.in_progress:
        raise TransitionConflict(
            "Topshiriq faqat ariza qabul qilinganda in_progress holatiga o'tadi."
        )
    if (current, target) not in ALLOWED_TASK_TRANSITIONS:
        raise TransitionConflict(
            f"Topshiriqni {current.value} holatidan {target.value} holatiga o'tkazib bo'lmaydi."
        )


def change_task_status(db: Session, task_id: int, target: TaskStatus, user: User) -> Task:
    """Apply a task status change in one transaction.

    Lock order matches application_workflow: the task row first (FOR UPDATE,
    re-read after locking), then application rows. Accept, cancel and
    delete all start by locking the task, so they serialise instead of
    deadlocking, and each sees the state the previous one committed.
    """
    try:
        task = db.scalars(
            select(Task)
            .where(Task.id == task_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).one_or_none()
        if task is None:
            raise TaskNotFound("Topshiriq topilmadi.")

        actor = resolve_task_actor(
            user_id=user.id, user_role=user.role, task_company_id=task.company_id
        )
        check_task_transition(task.status, target, actor=actor)

        task.status = target
        if target == TaskStatus.cancelled:
            # Pending applications can no longer be accepted. The accepted
            # application (if any) and withdrawn ones are left as they are.
            db.execute(
                update(TaskApplication)
                .where(
                    TaskApplication.task_id == task.id,
                    TaskApplication.status == ApplicationStatus.pending,
                )
                .values(status=ApplicationStatus.rejected)
            )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(task)
    return task


DELETE_FORBIDDEN_MESSAGE = "Faqat topshiriq egasi uni o'chira oladi."
DELETE_CONFLICT_MESSAGE = (
    "Topshiriqda qabul qilingan ariza bor, uni o'chirib bo'lmaydi. "
    "Uning o'rniga topshiriqni bekor qiling."
)


def check_task_deletion(*, actor: TaskActor, has_accepted_application: bool) -> None:
    """A task may be deleted only while no application has been accepted.

    In practice that is an open task, or one cancelled before it started.
    Deleting an in-progress, completed, or cancelled-after-start task would
    CASCADE away its accepted application, i.e. the record of who was hired.
    The rule applies to admins too: it protects data, not just ownership.
    """
    if actor not in OWNER_OR_ADMIN:
        raise TransitionForbidden(DELETE_FORBIDDEN_MESSAGE)
    if has_accepted_application:
        raise TransitionConflict(DELETE_CONFLICT_MESSAGE)


def delete_task(db: Session, task_id: int, user: User) -> None:
    """Delete a task in one transaction, locking the task row first.

    Without the lock a DELETE could see "no accepted application", then a
    concurrent accept commits, and the DELETE cascades that accepted
    application away. With it, accept and delete serialise on the task row.
    """
    try:
        task = db.scalars(
            select(Task)
            .where(Task.id == task_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).one_or_none()
        if task is None:
            raise TaskNotFound("Topshiriq topilmadi.")

        actor = resolve_task_actor(
            user_id=user.id, user_role=user.role, task_company_id=task.company_id
        )
        has_accepted = db.scalar(
            select(TaskApplication.id)
            .where(
                TaskApplication.task_id == task.id,
                TaskApplication.status == ApplicationStatus.accepted,
            )
            .limit(1)
        ) is not None
        check_task_deletion(actor=actor, has_accepted_application=has_accepted)

        db.delete(task)
        db.commit()
    except Exception:
        db.rollback()
        raise
