from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.application import TaskApplication, ApplicationStatus
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import (
    ApplicationCreate,
    ApplicationPublic,
    ApplicationStatusUpdate,
    TaskApplicationPublic,
)
from app.services.contacts import contact_email_for
from app.services.application_workflow import (
    ApplicationNotFound,
    TransitionConflict,
    TransitionForbidden,
    WorkflowError,
    change_application_status,
)

router = APIRouter()

DUPLICATE_APPLICATION_MESSAGE = "Siz bu topshiriqqa allaqachon ariza bergansiz."


def _public(application: TaskApplication, viewer: User, schema=ApplicationPublic):
    """The response for `viewer`, with contact_email filled in only where
    app.services.contacts allows it."""
    return schema.model_validate(application).model_copy(
        update={"contact_email": contact_email_for(application, viewer)}
    )


@router.post("/tasks/{task_id}", response_model=ApplicationPublic, status_code=status.HTTP_201_CREATED)
def apply_to_task(
    task_id: int,
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.student:
        raise HTTPException(status_code=403, detail="Topshiriqqa faqat talaba ariza bera oladi.")
    # Shared lock (MySQL: FOR SHARE). Several students may apply at the same
    # time, because shared locks do not block each other, but an accept holds
    # an exclusive FOR UPDATE lock on this row, so an application cannot slip
    # in while the task is being moved to in_progress. No-op on SQLite.
    task = db.scalars(
        select(Task)
        .where(Task.id == task_id)
        .with_for_update(read=True)
        .execution_options(populate_existing=True)
    ).one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
    if task.status != TaskStatus.open:
        raise HTTPException(status_code=409, detail="Bu topshiriq hozir arizalar uchun ochiq emas.")
    if _has_applied(db, task_id, current_user.id):
        raise HTTPException(status_code=409, detail=DUPLICATE_APPLICATION_MESSAGE)
    application = TaskApplication(
        task_id=task_id,
        student_id=current_user.id,
        cover_letter=payload.cover_letter,
    )
    db.add(application)
    try:
        db.commit()
    except IntegrityError:
        # The check above is only a fast path for a friendly message. Two
        # requests from the same student (a double click) can both pass it
        # before either commits: a check-then-act race. The real guard is
        # the database unique constraint uq_task_student_application; when
        # it fires, the other request won, so answer 409 like the check
        # would have. Any other integrity error is re-raised, not hidden.
        db.rollback()
        if _has_applied(db, task_id, current_user.id):
            raise HTTPException(status_code=409, detail=DUPLICATE_APPLICATION_MESSAGE)
        raise
    db.refresh(application)
    return application


def _has_applied(db: Session, task_id: int, student_id: int) -> bool:
    return db.scalar(
        select(TaskApplication.id).where(
            TaskApplication.task_id == task_id,
            TaskApplication.student_id == student_id,
        )
    ) is not None


@router.get("/mine", response_model=list[ApplicationPublic])
def my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.student:
        raise HTTPException(
            status_code=403,
            detail="Bu endpoint talabalar uchun."
        )

    query = (
        select(TaskApplication)
        .options(joinedload(TaskApplication.task).joinedload(Task.company))
        .where(TaskApplication.student_id == current_user.id)
        .order_by(TaskApplication.created_at.desc())
    )

    return [_public(application, current_user) for application in db.scalars(query).all()]


@router.get("/tasks/{task_id}", response_model=list[TaskApplicationPublic])
def task_applications(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
    if task.company_id != current_user.id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Arizalarni faqat topshiriq egasi ko'ra oladi.")
    # Applicants (and the task) come in the same query, not one per row.
    query = (
        select(TaskApplication)
        .options(
            joinedload(TaskApplication.student),
            joinedload(TaskApplication.task).joinedload(Task.company),
        )
        .where(TaskApplication.task_id == task_id)
        .order_by(TaskApplication.created_at.desc(), TaskApplication.id.desc())
    )
    return [
        _public(application, current_user, TaskApplicationPublic)
        for application in db.scalars(query).all()
    ]


WORKFLOW_HTTP_STATUS = {
    ApplicationNotFound: 404,
    TransitionForbidden: 403,
    TransitionConflict: 409,
}


def _apply_transition(
    db: Session,
    application_id: int,
    target: ApplicationStatus,
    user: User,
) -> ApplicationPublic:
    try:
        application = change_application_status(db, application_id, target, user)
    except WorkflowError as exc:
        raise HTTPException(status_code=WORKFLOW_HTTP_STATUS[type(exc)], detail=exc.message)
    # Accepting answers with the student's email right away (for the owner).
    return _public(application, user)


@router.patch("/{application_id}/status", response_model=ApplicationPublic)
def update_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Accept or reject (task owner or admin); withdraw (applicant)."""
    return _apply_transition(db, application_id, payload.status, current_user)


@router.post("/{application_id}/withdraw", response_model=ApplicationPublic)
def withdraw_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Withdraw a pending application. Only its applicant may do this."""
    return _apply_transition(db, application_id, ApplicationStatus.withdrawn, current_user)
