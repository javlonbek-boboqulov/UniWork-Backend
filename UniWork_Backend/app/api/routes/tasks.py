
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.application import ApplicationStatus, TaskApplication
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import (
    CompanyTaskPublic,
    TaskCreate,
    TaskPublic,
    TaskUpdate,
    TaskMatchResult,
)
from app.services.application_workflow import (
    TransitionConflict,
    TransitionForbidden,
    WorkflowError,
)
from app.services.matching import calculate_match, parse_skills
from app.services import task_workflow
from app.services.task_workflow import TaskNotFound, change_task_status


router = APIRouter()


@router.get("/", response_model=list[TaskPublic])
def list_tasks(
    status_filter: TaskStatus | None = Query(default=TaskStatus.open, alias="status"),
    category: str | None = None,
    search: str | None = Query(default=None, min_length=2, max_length=100),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = (
        select(Task)
        .options(joinedload(Task.company))
        .order_by(Task.created_at.desc())
    )

    if status_filter:
        query = query.where(Task.status == status_filter)

    if category:
        query = query.where(Task.category == category)

    if search:
        like = f"%{search.strip()}%"
        query = query.where(
            (Task.title.ilike(like)) |
            (Task.description.ilike(like))
        )

    return db.scalars(
        query.offset(offset).limit(limit)
    ).unique().all()

@router.get("/mine", response_model=list[CompanyTaskPublic])
def my_company_tasks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.company:
        raise HTTPException(
            status_code=403,
            detail="Bu endpoint faqat kompaniyalar uchun.",
        )

    query = (
        select(Task)
        .options(joinedload(Task.company))
        .where(Task.company_id == current_user.id)
        .order_by(Task.created_at.desc())
    )
    tasks = db.scalars(query).unique().all()

    # One grouped query for every task's counts, not one per task.
    counts = {
        task_id: (total, pending or 0)
        for task_id, total, pending in db.execute(
            select(
                TaskApplication.task_id,
                func.count(TaskApplication.id),
                func.sum(case((TaskApplication.status == ApplicationStatus.pending, 1), else_=0)),
            )
            .where(TaskApplication.task_id.in_([task.id for task in tasks]))
            .group_by(TaskApplication.task_id)
        )
    } if tasks else {}

    return [
        CompanyTaskPublic.model_validate(task).model_copy(
            update={
                "applications_count": counts.get(task.id, (0, 0))[0],
                "pending_applications": int(counts.get(task.id, (0, 0))[1]),
            }
        )
        for task in tasks
    ]
@router.post("/", response_model=TaskPublic, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Faqat Company va Admin task joylay oladi.
    if current_user.role not in (UserRole.company, UserRole.admin):
        raise HTTPException(
            status_code=403,
            detail="Topshiriqni faqat kompaniya akkaunti e'lon qila oladi.",
        )

    # Kompaniya admin tomonidan tasdiqlangan bo'lishi shart.
    if (
        current_user.role == UserRole.company
        and current_user.company_status != "approved"
    ):
        raise HTTPException(
            status_code=403,
            detail=(
                "Kompaniya akkauntingiz hali admin tomonidan "
                "tasdiqlanmagan. Tasdiqni kuting."
            ),
        )

    task = Task(
        company_id=current_user.id,
        **payload.model_dump(),
    )

    db.add(task)
    db.commit()
    db.refresh(task)

    return task


@router.get("/matching/me", response_model=list[TaskMatchResult])
def recommend_tasks(
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.student:
        raise HTTPException(
            status_code=403,
            detail="Smart Matching faqat talabalar uchun mavjud.",
        )

    if not current_user.skills or not current_user.skills.strip():
        raise HTTPException(
            status_code=400,
            detail=(
                "Avval profilingizdagi skills maydoniga "
                "ko‘nikmalaringizni kiriting."
            ),
        )

    tasks = db.scalars(
        select(Task)
        .options(joinedload(Task.company))
        .where(Task.status == TaskStatus.open)
        .order_by(Task.created_at.desc())
    ).all()

    recommendations = []

    for task in tasks:
        if not parse_skills(task.skills_required):
            continue

        match = calculate_match(
            current_user.skills,
            task.skills_required,
        )

        task_data = TaskPublic.model_validate(task).model_dump()

        recommendations.append(
            TaskMatchResult(
                **task_data,
                **match,
            )
        )

    recommendations.sort(
        key=lambda item: item.match_score,
        reverse=True,
    )

    return recommendations[:limit]


@router.get("/{task_id}", response_model=TaskPublic)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
):
    task = db.get(Task, task_id, options=[joinedload(Task.company)])

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Topshiriq topilmadi.",
        )

    return task


@router.patch("/{task_id}", response_model=TaskPublic)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.get(Task, task_id)

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Topshiriq topilmadi.",
        )

    if (
        task.company_id != current_user.id
        and current_user.role != UserRole.admin
    ):
        raise HTTPException(
            status_code=403,
            detail="Faqat topshiriq egasi uni o'zgartira oladi.",
        )

    updates = payload.model_dump(exclude_unset=True)

    for key, value in updates.items():
        setattr(task, key, value)

    db.add(task)
    db.commit()
    db.refresh(task)

    return task


WORKFLOW_HTTP_STATUS = {
    TaskNotFound: 404,
    TransitionForbidden: 403,
    TransitionConflict: 409,
}


def _change_status(db: Session, task_id: int, target: TaskStatus, user: User) -> Task:
    try:
        return change_task_status(db, task_id, target, user)
    except WorkflowError as exc:
        raise HTTPException(status_code=WORKFLOW_HTTP_STATUS[type(exc)], detail=exc.message)


@router.post("/{task_id}/complete", response_model=TaskPublic)
def complete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mark an in-progress task as completed (task owner or admin)."""
    return _change_status(db, task_id, TaskStatus.completed, current_user)


@router.post("/{task_id}/cancel", response_model=TaskPublic)
def cancel_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Cancel an open or in-progress task (task owner or admin).

    Pending applications are rejected; an accepted application stays accepted.
    """
    return _change_status(db, task_id, TaskStatus.cancelled, current_user)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a task that has no accepted application (owner or admin)."""
    try:
        task_workflow.delete_task(db, task_id, current_user)
    except WorkflowError as exc:
        raise HTTPException(status_code=WORKFLOW_HTTP_STATUS[type(exc)], detail=exc.message)
