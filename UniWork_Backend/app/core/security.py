from datetime import datetime, timedelta, timezone
from functools import cache
import secrets
import jwt
from pwdlib import PasswordHash
from app.core.config import settings

password_hash = PasswordHash.recommended()
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return password_hash.verify(plain_password, hashed_password)


@cache
def dummy_password_hash() -> str:
    """A real Argon2 hash of a random secret, computed once per process.

    Login verifies against it when the email is unknown, so that case costs
    the same Argon2 work as a wrong password for a real account and the
    response time does not reveal which emails are registered.
    """
    return password_hash.hash(secrets.token_urlsafe(32))


def create_access_token(subject: str, token_version: int = 0) -> str:
    expires = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    payload = {
        "sub": subject,
        "ver": token_version,
        "exp": expires,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key.get_secret_value(), algorithms=[ALGORITHM])
