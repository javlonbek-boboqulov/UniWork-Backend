
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import (
    client_ip,
    get_current_user,
    get_current_user_allow_password_change,
    require_role,
    verify_current_password,
)
from app.services.login_throttle import Clock, get_clock
from app.api.company_verification import (
    NOT_SUBMITTED,
    admin_verification_public,
    document_response,
    document_storage,
    find_verification,
)
from app.db.session import get_db
from app.models.company_verification import CompanyVerification
from app.models.user import User, UserRole
from app.schemas.company import AdminCompanyRow, CompanyReviewRequest
from app.schemas.registry import AdminCompanyVerification
from app.services.storage import DocumentStorage
from app.core.security import create_access_token, hash_password, verify_password
from app.schemas.auth import (
    PasswordChangeRequest,
    TemporaryPasswordResponse,
    TokenResponse,
    UserPublic,
    UserUpdateRequest,
)

router = APIRouter()


@router.get("/me", response_model=UserPublic)
def read_me(
    # Works with a temporary password too: the frontend reads
    # must_change_password here and sends the user to change it.
    current_user: User = Depends(get_current_user_allow_password_change),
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
    current_user: User = Depends(get_current_user_allow_password_change),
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
    # The user now has a password only they know.
    current_user.must_change_password = False
    # SQL-side increment, so two concurrent changes cannot both write the
    # same version.
    current_user.token_version = User.token_version + 1
    db.commit()
    db.refresh(current_user)

    return TokenResponse(
        access_token=create_access_token(str(current_user.id), current_user.token_version)
    )


# ---------- Admin: company verification ----------
#
# A company sends its papers (app/api/routes/companies.py). The admin reads
# them, checks the STIR in the official register, then approves or rejects
# with a reason the company sees.

@router.get("/admin/companies", response_model=list[AdminCompanyRow])
def list_companies(
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    rows = db.execute(
        select(User, CompanyVerification.submitted_at)
        .outerjoin(CompanyVerification, CompanyVerification.company_id == User.id)
        .where(User.role == UserRole.company)
        .order_by(User.created_at.desc())
    ).all()
    return [
        AdminCompanyRow.model_validate(user).model_copy(update={"verification_submitted_at": submitted_at})
        for user, submitted_at in rows
    ]


def _company_or_404(db: Session, company_id: int) -> User:
    company = db.scalar(select(User).where(User.id == company_id, User.role == UserRole.company))
    if not company:
        raise HTTPException(status_code=404, detail="Kompaniya topilmadi.")
    return company


@router.get("/admin/companies/{company_id}/verification", response_model=AdminCompanyVerification)
def company_verification(
    company_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    company = _company_or_404(db, company_id)
    verification = find_verification(db, company.id)
    if not verification:
        raise HTTPException(status_code=404, detail=NOT_SUBMITTED)
    return admin_verification_public(db, verification, company)


@router.get("/admin/companies/{company_id}/verification/document")
def company_verification_document(
    company_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
    storage: DocumentStorage = Depends(document_storage),
):
    company = _company_or_404(db, company_id)
    verification = find_verification(db, company.id)
    if not verification:
        raise HTTPException(status_code=404, detail=NOT_SUBMITTED)
    return document_response(verification, storage)


MIN_REJECTION_REASON = 10


@router.post("/admin/companies/{company_id}/review", response_model=UserPublic)
def review_company(
    company_id: int,
    payload: CompanyReviewRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    company = _company_or_404(db, company_id)
    verification = find_verification(db, company.id)
    if not verification:
        # Nothing to check yet: approving blind is what this replaces.
        raise HTTPException(status_code=409, detail="Kompaniya hali tasdiqlash arizasini yubormagan.")
    if payload.decision == "rejected" and len(payload.reason or "") < MIN_REJECTION_REASON:
        raise HTTPException(
            status_code=422,
            detail=f"Rad etish sababini yozing (kamida {MIN_REJECTION_REASON} ta belgi): kompaniya uni ko'radi.",
        )

    company.company_status = payload.decision
    verification.reviewed_at = datetime.now(timezone.utc)
    verification.reviewed_by_id = admin.id
    verification.rejection_reason = payload.reason if payload.decision == "rejected" else None
    db.commit()
    db.refresh(company)
    return company


# ---------- Admin: temporary password for a user who forgot theirs ----------
#
# Passwords are stored only as argon2 hashes, so nobody (admin included) can
# read one back. Instead the admin issues a random one-time password, shown
# once in the response. The user must replace it right after signing in:
# until then every route except GET /users/me and POST /users/me/password
# answers 403 (app.api.deps.get_current_user).

TEMPORARY_PASSWORD_BYTES = 12  # token_urlsafe(12): 16 characters, 96 bits


def generate_temporary_password() -> str:
    return secrets.token_urlsafe(TEMPORARY_PASSWORD_BYTES)


@router.get("/admin/users", response_model=list[UserPublic])
def search_users(
    email: str = Query(min_length=3, max_length=255),
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    """Find users by part of their email (case-insensitive), at most 20."""
    pattern = "%" + email.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    return db.scalars(
        select(User)
        .where(func.lower(User.email).like(pattern, escape="\\"))
        .order_by(User.email)
        .limit(20)
    ).all()


@router.post(
    "/admin/users/{user_id}/reset-password",
    response_model=TemporaryPasswordResponse,
)
def reset_user_password(
    user_id: int,
    response: Response,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    if user_id == admin.id:
        raise HTTPException(
            status_code=400,
            detail="O'z parolingizni Sozlamalar sahifasida o'zgartiring.",
        )
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Foydalanuvchi topilmadi.")
    if user.role == UserRole.admin:
        # One admin must not be able to take over another admin's account.
        raise HTTPException(
            status_code=403,
            detail="Boshqa adminning parolini tiklab bo'lmaydi.",
        )

    temporary_password = generate_temporary_password()
    user.password_hash = hash_password(temporary_password)
    user.must_change_password = True
    # Sign the user out everywhere: old sessions stop working at once.
    user.token_version = User.token_version + 1
    db.commit()
    db.refresh(user)

    # The password is in this body only; keep proxies and browsers from
    # caching it.
    response.headers["Cache-Control"] = "no-store"
    return TemporaryPasswordResponse(
        user_id=user.id, email=user.email, temporary_password=temporary_password
    )
