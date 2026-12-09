from datetime import datetime

from sqlalchemy import DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class LoginAttempt(Base):
    """One failed password check, used for rate limiting (see login_throttle).

    Kept in the database, not in process memory, so every uvicorn worker sees
    the same counts and a restart does not reset them. The email is stored
    only as a SHA-256 hash: the table also records mistyped and non-existent
    addresses, which there is no need to keep readable.
    """

    __tablename__ = "login_attempts"
    __table_args__ = (
        Index("ix_login_attempts_email_hash_attempted_at", "email_hash", "attempted_at"),
        Index("ix_login_attempts_ip_attempted_at", "ip", "attempted_at"),
        Index("ix_login_attempts_attempted_at", "attempted_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    email_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    ip: Mapped[str] = mapped_column(String(45), nullable=False)  # fits IPv6
    # Naive UTC, written by the injectable clock in login_throttle.
    attempted_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
