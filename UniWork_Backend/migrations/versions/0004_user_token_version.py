"""add users.token_version for revoking access tokens

Revision ID: 0004_user_token_version
Revises: 0003_login_attempts
Create Date: 2026-12-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_user_token_version"
down_revision: Union[str, Sequence[str], None] = "0003_login_attempts"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Existing users start at 0, which is also what tokens without a "ver"
    # claim are treated as, so nobody is logged out by this migration.
    op.add_column(
        "users",
        sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("users", "token_version")
