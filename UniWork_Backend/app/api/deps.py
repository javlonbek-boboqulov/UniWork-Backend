from collections.abc import Generator
from datetime import datetime
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import decode_access_token, verify_password
from app.db.session import get_db
from app.models.user import User
from app.services import login_throttle
from app.services.login_throttle import TOO_MANY_ATTEMPTS, Limits

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


PASSWORD_CHANGE_REQUIRED = "Avval vaqtinchalik parolni o'zgartiring."


def get_current_user_allow_password_change(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """The signed-in user, even one who still has to replace a temporary
    password. Only GET /users/me and POST /users/me/password use this."""
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token yaroqsiz yoki muddati tugagan.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", ""))
        # Tokens issued before token_version existed have no "ver": treat
        # them as version 0, so they stay valid until the user's first
        # password change, then stop working like every other old token.
        token_version = int(payload.get("ver", 0))
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise credentials_error
    user = db.get(User, user_id)
    if not user or not user.is_active or token_version != user.token_version:
        raise credentials_error
    return user


def get_current_user(
    user: User = Depends(get_current_user_allow_password_change),
) -> User:
    """The signed-in user, for every route.

    A user holding an admin-issued temporary password gets 403 everywhere
    else until they set their own password, so a temporary password the
    admin has seen is never used for real work.
    """
    if user.must_change_password:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=PASSWORD_CHANGE_REQUIRED)
    return user


def require_role(*roles: str):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.value not in roles:
            raise HTTPException(status_code=403, detail="Bu amal uchun ruxsat yo'q.")
        return current_user
    return role_checker


def client_ip(request: Request) -> str:
    # The direct peer address. Behind a reverse proxy run uvicorn with
    # --proxy-headers --forwarded-allow-ips=<proxy> so this is the real client;
    # X-Forwarded-For is not read here because clients can forge it.
    return request.client.host if request.client else "unknown"


def verify_current_password(
    db: Session,
    user: User,
    password: str | None,
    *,
    ip: str,
    now: datetime,
    missing_message: str,
) -> None:
    """Re-authenticate a logged-in user before a sensitive change.

    Wrong passwords are recorded as failed password checks for the user's
    email, sharing the login limits: a stolen token cannot be used to guess
    the password through this route faster than through POST /auth/login.
    Failures answer 403, not 401, because the session itself is still valid
    (the frontend logs the user out on 401).
    """
    if not password:
        raise HTTPException(status_code=403, detail=missing_message)

    limits = Limits.from_settings(settings)
    retry_after = login_throttle.blocked_for(db, email=user.email, ip=ip, now=now, limits=limits)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=TOO_MANY_ATTEMPTS,
            headers={"Retry-After": str(retry_after)},
        )

    if not verify_password(password, user.password_hash):
        login_throttle.record_failure(db, email=user.email, ip=ip, now=now)
        raise HTTPException(status_code=403, detail="Joriy parol noto'g'ri.")

    login_throttle.clear_failures(db, email=user.email, ip=ip)
