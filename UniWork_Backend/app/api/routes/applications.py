from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.application import TaskApplication, ApplicationStatus
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import ApplicationCreate, ApplicationPublic, ApplicationStatusUpdate

router = APIRouter()


@router.post("/tasks/{task_id}", response_model=ApplicationPublic, status_code=status.HTTP_201_CREATED)
def apply_to_task(
    task_id: int,
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.student:
        raise HTTPException(status_code=403, detail="Topshiriqqa faqat talaba ariza bera oladi.")
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Topshiriq topilmadi.")
    if task.status != TaskStatus.open:
        raise HTTPException(status_code=400, detail="Bu topshiriq hozir arizalar uchun ochiq emas.")
    existing = db.scalar(select(TaskApplication).where(
        TaskApplication.task_id == task_id,
        TaskApplication.student_id == current_user.id,
    ))
    if existing:
        raise HTTPException(status_code=409, detail="Siz bu topshiriqqa allaqachon ariza bergansiz.")
    application = TaskApplication(
        task_id=task_id,
        student_id=current_user.id,
        cover_letter=payload.cover_letter,
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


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
        .options(joinedload(TaskApplication.task))
        .where(TaskApplication.student_id == current_user.id)
        .order_by(TaskApplication.created_at.desc())
    )

    return db.scalars(query).all()


@router.get("/tasks/{task_id}", response_model=list[ApplicationPublic])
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
    query = select(TaskApplication).where(
        TaskApplication.task_id == task_id
    ).order_by(TaskApplication.created_at.desc())
    return db.scalars(query).all()


@router.patch("/{application_id}/status", response_model=ApplicationPublic)
def update_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = db.get(TaskApplication, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Ariza topilmadi.")
    task = db.get(Task, application.task_id)
    if current_user.role != UserRole.admin and (not task or task.company_id != current_user.id):
        raise HTTPException(status_code=403, detail="Faqat topshiriq egasi ariza holatini o'zgartirishi mumkin.")
    if current_user.role == UserRole.student:
        raise HTTPException(status_code=403, detail="Talaba ariza holatini o'zgartira olmaydi.")
    application.status = payload.status
    db.add(application)
    db.commit()
    db.refresh(application)
    return application
