"""initial schema: users, tasks, task_applications

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-09

Creates the base schema exactly as the models defined it before
``users.company_status`` existed; that column is added by the next
revision (30e95cf8f4e4). Databases that were created with
``Base.metadata.create_all`` and are already stamped at 30e95cf8f4e4
are unaffected: ``alembic upgrade head`` is a no-op for them.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0001_initial"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# Enum type names match SQLAlchemy's defaults for Enum(<PyEnum>) in the models
# (lower-cased class name), so autogenerate sees no difference.
user_role = sa.Enum("student", "company", "admin", name="userrole")
task_category = sa.Enum(
    "development", "design", "testing", "data", "content", "other",
    name="taskcategory",
)
task_status = sa.Enum("open", "in_progress", "completed", "cancelled", name="taskstatus")
application_status = sa.Enum(
    "pending", "accepted", "rejected", "withdrawn", name="applicationstatus"
)


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", user_role, nullable=False),
        sa.Column("bio", sa.Text(), nullable=True),
        sa.Column("skills", sa.Text(), nullable=True, comment="Comma-separated skills for MVP"),
        sa.Column("is_verified", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_id"), "users", ["id"], unique=False)
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)

    op.create_table(
        "tasks",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", task_category, nullable=False),
        sa.Column(
            "skills_required", sa.Text(), nullable=True, comment="Comma-separated skills for MVP"
        ),
        sa.Column("budget_usd", sa.Integer(), nullable=False),
        sa.Column("estimated_days", sa.Integer(), nullable=False),
        sa.Column("status", task_status, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["company_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_tasks_id"), "tasks", ["id"], unique=False)
    op.create_index(op.f("ix_tasks_company_id"), "tasks", ["company_id"], unique=False)
    op.create_index(op.f("ix_tasks_title"), "tasks", ["title"], unique=False)

    op.create_table(
        "task_applications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("task_id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("cover_letter", sa.Text(), nullable=True),
        sa.Column("status", application_status, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["student_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("task_id", "student_id", name="uq_task_student_application"),
    )
    op.create_index(
        op.f("ix_task_applications_id"), "task_applications", ["id"], unique=False
    )
    op.create_index(
        op.f("ix_task_applications_task_id"), "task_applications", ["task_id"], unique=False
    )
    op.create_index(
        op.f("ix_task_applications_student_id"),
        "task_applications",
        ["student_id"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_task_applications_student_id"), table_name="task_applications")
    op.drop_index(op.f("ix_task_applications_task_id"), table_name="task_applications")
    op.drop_index(op.f("ix_task_applications_id"), table_name="task_applications")
    op.drop_table("task_applications")

    op.drop_index(op.f("ix_tasks_title"), table_name="tasks")
    op.drop_index(op.f("ix_tasks_company_id"), table_name="tasks")
    op.drop_index(op.f("ix_tasks_id"), table_name="tasks")
    op.drop_table("tasks")

    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_index(op.f("ix_users_id"), table_name="users")
    op.drop_table("users")

    # No-op on SQLite/MySQL (inline ENUM); drops the named types on PostgreSQL.
    bind = op.get_bind()
    for enum_type in (application_status, task_status, task_category, user_role):
        enum_type.drop(bind, checkfirst=True)
