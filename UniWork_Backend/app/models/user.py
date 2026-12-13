
from datetime import datetime
import enum

from sqlalchemy import Boolean, DateTime, Enum, Integer, String, Text, func
from sqlalchemy import false as sa_false
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class UserRole(str, enum.Enum):
    student = "student"
    company = "company"
    admin = "admin"


class CompanyStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole),
        nullable=False,
        default=UserRole.student,
    )

    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    skills: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
        comment="Comma-separated skills for MVP",
    )

    university: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # 1-4: bachelor's year; 5-6: master's year 1-2. NULL: not given.
    study_year: Mapped[int | None] = mapped_column(Integer, nullable=True)

    is_verified: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    company_status: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
        default=None,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    # Copied into every access token as the "ver" claim. Incrementing it
    # (on password change) revokes all tokens issued before.
    token_version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )

    # Set when an admin issues a temporary password. Until the user picks a
    # new one, only GET /users/me and POST /users/me/password work
    # (app.api.deps.get_current_user).
    must_change_password: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=sa_false(),
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    posted_tasks = relationship(
        "Task",
        back_populates="company",
        cascade="all, delete-orphan",
    )

    applications = relationship(
        "TaskApplication",
        back_populates="student",
        cascade="all, delete-orphan",
    )
