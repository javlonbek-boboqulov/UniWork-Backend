from datetime import datetime
from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base
import enum


class TaskStatus(str, enum.Enum):
    open = "open"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"


class TaskCategory(str, enum.Enum):
    development = "development"
    design = "design"
    testing = "testing"
    data = "data"
    content = "content"
    other = "other"


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[TaskCategory] = mapped_column(Enum(TaskCategory), default=TaskCategory.other, nullable=False)
    skills_required: Mapped[str | None] = mapped_column(Text, nullable=True, comment="Comma-separated skills for MVP")
    budget_usd: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_days: Mapped[int] = mapped_column(Integer, nullable=False, default=7)
    status: Mapped[TaskStatus] = mapped_column(Enum(TaskStatus), nullable=False, default=TaskStatus.open)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    company = relationship("User", back_populates="posted_tasks")
    applications = relationship("TaskApplication", back_populates="task", cascade="all, delete-orphan")

    @property
    def company_name(self) -> str | None:
        """Shown to students on task cards. Load Task.company in list queries."""
        return self.company.full_name if self.company is not None else None
