"""add users.must_change_password for admin-issued temporary passwords

Revision ID: 0006_user_must_change_password
Revises: 0005_user_study_info
Create Date: 2026-12-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0006_user_must_change_password"
down_revision: Union[str, Sequence[str], None] = "0005_user_study_info"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Existing users keep their own passwords: false for everyone.
    op.add_column(
        "users",
        sa.Column("must_change_password", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    op.drop_column("users", "must_change_password")
