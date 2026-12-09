"""add login_attempts table for login rate limiting

Revision ID: 0003_login_attempts
Revises: 30e95cf8f4e4
Create Date: 2026-12-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_login_attempts"
down_revision: Union[str, Sequence[str], None] = "30e95cf8f4e4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "login_attempts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("email_hash", sa.String(length=64), nullable=False),
        sa.Column("ip", sa.String(length=45), nullable=False),
        sa.Column("attempted_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_login_attempts_email_hash_attempted_at",
        "login_attempts",
        ["email_hash", "attempted_at"],
    )
    op.create_index(
        "ix_login_attempts_ip_attempted_at", "login_attempts", ["ip", "attempted_at"]
    )
    op.create_index("ix_login_attempts_attempted_at", "login_attempts", ["attempted_at"])


def downgrade() -> None:
    op.drop_index("ix_login_attempts_attempted_at", table_name="login_attempts")
    op.drop_index("ix_login_attempts_ip_attempted_at", table_name="login_attempts")
    op.drop_index("ix_login_attempts_email_hash_attempted_at", table_name="login_attempts")
    op.drop_table("login_attempts")
