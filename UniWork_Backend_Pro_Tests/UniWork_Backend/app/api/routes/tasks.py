from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import TaskCreate, TaskPublic, TaskUpdate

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
    query = select(Task).options(joinedload(Task.company)).order_by(Task.created_at.desc())
    if status_filter:
        query = query.where(Task.status == status_filter)
    if category:
        query = query.where(Task.category == category)
    if search:
        like = f"%{search.strip()}%"
        query = query.where((Task.title.ilike(like)) | (Task.description.ilike(like)))
    return db.scalars(query.offset(offset).limit(limit)).unique().all()


@router.post("/", response_model=TaskPublic, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in (UserRole.company, UserRole.admin):
        raise HTTPException(status_code=403, detail="Topshiriqni faqat kompaniya akkaunti e'lon qila oladi.")
    task = Task(company_id=current_user.id, **payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.get("/{task_id}", response_model=TaskPublic)
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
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
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
    if task.company_id != current_user.id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Faqat topshiriq egasi uni o'zgartira oladi.")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(task, key, value)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
    if task.company_id != current_user.id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Faqat topshiriq egasi uni o'chira oladi.")
    db.delete(task)
    db.commit()
