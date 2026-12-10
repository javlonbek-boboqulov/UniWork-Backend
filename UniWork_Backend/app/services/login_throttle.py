"""Rate limiting of failed password checks, stored in the login_attempts table.

Only failures are recorded. Each check counts the failures inside a sliding
window on three keys:

    email + IP   brute force on one account from one place   (5 / 15 min)
    email        the same across many IPs                     (20 / 15 min)
    IP           password spraying across many accounts       (30 / 15 min)

The email+IP limit is the lowest on purpose: a stranger guessing someone
else's password from their own IP blocks only themselves, not the owner.

When a key is over its limit the password is not checked at all and the
caller answers 429 with Retry-After. The decision depends only on the email
string and the IP, never on whether the account exists.

A successful check clears the failures for that email *from that IP*: the
owner's own typos stop counting, while failures an attacker made from other
IPs keep counting towards the per-email limit, and an attacker cannot clear
the per-IP count of a spraying run by logging in to their own account.

Time comes from an injectable clock (get_clock) so tests can move it.
Counting and inserting are not locked together, so concurrent requests may
overshoot a limit by one or two attempts; that is acceptable for throttling.
"""
import hashlib
import math
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.login_attempt import LoginAttempt

Clock = Callable[[], datetime]


def utc_now() -> datetime:
    """Naive UTC, the format stored in login_attempts.attempted_at."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_clock() -> Clock:
    """FastAPI dependency; tests override it to control time."""
    return utc_now


@dataclass(frozen=True)
class Limits:
    window: timedelta
    per_email_ip: int
    per_email: int
    per_ip: int

    @classmethod
    def from_settings(cls, settings: Settings) -> "Limits":
        return cls(
            window=timedelta(seconds=settings.login_window_seconds),
            per_email_ip=settings.login_max_failures_per_email_ip,
            per_email=settings.login_max_failures_per_email,
            per_ip=settings.login_max_failures_per_ip,
        )


def email_hash(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()


def retry_after_seconds(
    failures: Sequence[datetime], limit: int, now: datetime, window: timedelta
) -> int | None:
    """Seconds until this key drops below its limit, or None if it is not blocked.

    Pure: `failures` are the failure times inside the window, in any order.
    """
    if len(failures) < limit:
        return None
    ordered = sorted(failures)
    # Once the (len - limit + 1) oldest failures expire, the key is below the limit.
    unblocks_at = ordered[len(ordered) - limit] + window
    return max(1, math.ceil((unblocks_at - now).total_seconds()))


def blocked_for(db: Session, *, email: str, ip: str, now: datetime, limits: Limits) -> int | None:
    """Retry-After seconds if any key is over its limit, else None.

    Also deletes failures older than the window, so the table stays small.
    """
    cutoff = now - limits.window
    db.execute(delete(LoginAttempt).where(LoginAttempt.attempted_at < cutoff))
    db.commit()

    hashed = email_hash(email)
    keys = (
        ((LoginAttempt.email_hash == hashed, LoginAttempt.ip == ip), limits.per_email_ip),
        ((LoginAttempt.email_hash == hashed,), limits.per_email),
        ((LoginAttempt.ip == ip,), limits.per_ip),
    )
    waits = []
    for conditions, limit in keys:
        failures = db.scalars(
            select(LoginAttempt.attempted_at).where(*conditions, LoginAttempt.attempted_at >= cutoff)
        ).all()
        wait = retry_after_seconds(failures, limit, now, limits.window)
        if wait is not None:
            waits.append(wait)
    return max(waits) if waits else None


def record_failure(db: Session, *, email: str, ip: str, now: datetime) -> None:
    db.add(LoginAttempt(email_hash=email_hash(email), ip=ip, attempted_at=now))
    db.commit()


def clear_failures(db: Session, *, email: str, ip: str) -> None:
    db.execute(
        delete(LoginAttempt).where(
            LoginAttempt.email_hash == email_hash(email), LoginAttempt.ip == ip
        )
    )
    db.commit()


TOO_MANY_ATTEMPTS = "Juda ko'p muvaffaqiyatsiz urinish. Birozdan keyin qayta urinib ko'ring."
