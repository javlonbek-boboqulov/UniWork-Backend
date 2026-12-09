
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_access_token,
    dummy_password_hash,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.services import login_throttle
from app.services.login_throttle import TOO_MANY_ATTEMPTS, Clock, Limits, get_clock
from app.models.user import User, UserRole
from app.schemas.auth import RegisterRequest, UserPublic, TokenResponse, MessageResponse

router = APIRouter()


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    # Admin accounts must never be self-registered.
    if payload.role == UserRole.admin:
        raise HTTPException(
            status_code=403,
            detail="Admin akkauntini ochish faqat tizim administratori orqali amalga oshiriladi.",
        )

    email = str(payload.email).strip().lower()

    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Bu email allaqachon ro'yxatdan o'tgan.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        company_status="pending" if payload.role == UserRole.company else None,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def client_ip(request: Request) -> str:
    # The direct peer address. Behind a reverse proxy run uvicorn with
    # --proxy-headers --forwarded-allow-ips=<proxy> so this is the real client;
    # X-Forwarded-For is not read here because clients can forge it.
    return request.client.host if request.client else "unknown"


def raise_too_many_attempts(retry_after: int) -> None:
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=TOO_MANY_ATTEMPTS,
        headers={"Retry-After": str(retry_after)},
    )


@router.post("/login", response_model=TokenResponse)
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    email = form_data.username.strip().lower()
    ip = client_ip(request)
    now = clock()
    limits = Limits.from_settings(settings)

    # Decided from the email string and IP only, before looking the user up,
    # so the answer is the same whether or not the account exists.
    retry_after = login_throttle.blocked_for(db, email=email, ip=ip, now=now, limits=limits)
    if retry_after is not None:
        raise_too_many_attempts(retry_after)

    user = db.scalar(select(User).where(User.email == email))
    # Always run one Argon2 check: against a dummy hash when the email is
    # unknown, so the response time does not reveal which emails exist.
    password_ok = verify_password(
        form_data.password, user.password_hash if user else dummy_password_hash()
    )

    if not user or not password_ok:
        login_throttle.record_failure(db, email=email, ip=ip, now=now)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email yoki parol noto'g'ri.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    login_throttle.clear_failures(db, email=email, ip=ip)

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Akkaunt faol emas.")

    return TokenResponse(access_token=create_access_token(str(user.id)))


@router.post("/logout", response_model=MessageResponse)
def logout():
    # JWT access tokens are stateless; client should delete its token.
    return MessageResponse(
        message="Tizimdan chiqish uchun mijoz tomonda tokenni o'chiring."
    )
