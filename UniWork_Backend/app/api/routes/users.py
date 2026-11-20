
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.user import User, UserRole, CompanyStatus
from app.schemas.auth import UserPublic, UserUpdateRequest

router = APIRouter()


@router.get("/me", response_model=UserPublic)
def read_me(
    current_user: User = Depends(get_current_user),
):
    return current_user


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    update_data = payload.model_dump(exclude_unset=True)

    if "full_name" in update_data and update_data["full_name"] is not None:
        current_user.full_name = update_data["full_name"].strip()

    if "email" in update_data and update_data["email"] is not None:
        new_email = str(update_data["email"]).strip().lower()

        existing_user = (
            db.query(User)
            .filter(
                User.email == new_email,
                User.id != current_user.id,
            )
            .first()
        )

        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="Bu email boshqa foydalanuvchi tomonidan ishlatilmoqda.",
            )

        current_user.email = new_email

    if "bio" in update_data:
        current_user.bio = (
            update_data["bio"].strip() if update_data["bio"] else None
        )

    if "skills" in update_data:
        current_user.skills = (
            update_data["skills"].strip() if update_data["skills"] else None
        )

    try:
        db.add(current_user)
        db.commit()
        db.refresh(current_user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Profilni saqlashda xatolik yuz berdi.",
        )

    return current_user


# Faqat admin kompaniyalar ro'yxatini ko'ra oladi.
@router.get(
    "/admin/companies",
    response_model=list[UserPublic],
)
def list_companies(
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return db.scalars(
        select(User)
        .where(User.role == UserRole.company)
        .order_by(User.created_at.desc())
    ).all()


# Admin kompaniyani tasdiqlaydi yoki rad etadi.
@router.patch(
    "/admin/companies/{company_id}/status",
    response_model=UserPublic,
)
def update_company_status(
    company_id: int,
    new_status: CompanyStatus,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    company = db.scalar(
        select(User).where(
            User.id == company_id,
            User.role == UserRole.company,
        )
    )

    if not company:
        raise HTTPException(
            status_code=404,
            detail="Kompaniya topilmadi.",
        )

    company.company_status = new_status.value

    db.commit()
    db.refresh(company)

    return company
