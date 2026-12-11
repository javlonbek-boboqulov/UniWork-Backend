"""add users.university and users.study_year

Revision ID: 0005_user_study_info
Revises: 0004_user_token_version
Create Date: 2026-12-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0005_user_study_info"
down_revision: Union[str, Sequence[str], None] = "0004_user_token_version"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Both optional: existing users simply have not filled them in yet.
    op.add_column("users", sa.Column("university", sa.String(length=120), nullable=True))
    op.add_column("users", sa.Column("study_year", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "study_year")
    op.drop_column("users", "university")
