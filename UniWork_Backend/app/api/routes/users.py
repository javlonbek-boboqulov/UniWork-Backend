
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import client_ip, get_current_user, require_role, verify_current_password
from app.services.login_throttle import Clock, get_clock
from app.db.session import get_db
from app.models.user import User, UserRole, CompanyStatus
from app.core.security import create_access_token, hash_password, verify_password
from app.schemas.auth import PasswordChangeRequest, TokenResponse, UserPublic, UserUpdateRequest

router = APIRouter()


@router.get("/me", response_model=UserPublic)
def read_me(
    current_user: User = Depends(get_current_user),
):
    return current_user


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: UserUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    clock: Clock = Depends(get_clock),
):
    update_data = payload.model_dump(exclude_unset=True)
    current_password = update_data.pop("current_password", None)

    # Profile.tsx sends the email on every save, so only an actual change
    # (after normalization) needs the current password. It is checked before
    # the "email taken" check, so that 409 does not reveal other accounts'
    # emails to someone holding only a stolen token.
    new_email = update_data.get("email")
    if new_email is not None and new_email != current_user.email:
        verify_current_password(
            db,
            current_user,
            current_password,
            ip=client_ip(request),
            now=clock(),
            missing_message="Email'ni o'zgartirish uchun joriy parolni kiriting.",
        )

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

    if "university" in update_data:
        university = (update_data["university"] or "").strip()
        current_user.university = university or None

    if "study_year" in update_data:
        current_user.study_year = update_data["study_year"]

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


@router.post("/me/password", response_model=TokenResponse)
def change_my_password(
    payload: PasswordChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    clock: Clock = Depends(get_clock),
):
    """Change the password and revoke every access token issued before.

    Returns a new token for this session; all other sessions (including
    other devices, or a thief holding an old token) must log in again.
    """
    verify_current_password(
        db,
        current_user,
        payload.current_password,
        ip=client_ip(request),
        now=clock(),
        missing_message="Parolni o'zgartirish uchun joriy parolni kiriting.",
    )
    if verify_password(payload.new_password, current_user.password_hash):
        raise HTTPException(
            status_code=400,
            detail="Yangi parol joriy paroldan farq qilishi kerak.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    # SQL-side increment, so two concurrent changes cannot both write the
    # same version.
    current_user.token_version = User.token_version + 1
    db.commit()
    db.refresh(current_user)

    return TokenResponse(
        access_token=create_access_token(str(current_user.id), current_user.token_version)
    )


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
