"""Public platform totals shown on the landing page.

Only aggregate counts leave this module: no names, emails or ids.
"""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole


def _count(db: Session, model, *conditions) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*conditions)) or 0


def public_stats(db: Session) -> dict[str, int]:
    return {
        "open_tasks": _count(db, Task, Task.status == TaskStatus.open),
        # Only companies an admin approved and that are active: those are the
        # ones that can post tasks.
        "companies": _count(
            db,
            User,
            User.role == UserRole.company,
            User.company_status == "approved",
            User.is_active.is_(True),
        ),
        "students": _count(db, User, User.role == UserRole.student, User.is_active.is_(True)),
        "completed_tasks": _count(db, Task, Task.status == TaskStatus.completed),
    }
