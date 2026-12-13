"""add company_registry_entries: an imported copy of the company register

Revision ID: 0008_company_registry_entries
Revises: 0007_company_verifications
Create Date: 2026-12-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0008_company_registry_entries"
down_revision: Union[str, Sequence[str], None] = "0007_company_verifications"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "company_registry_entries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("stir", sa.String(length=9), nullable=False),
        sa.Column("legal_name", sa.String(length=200), nullable=False),
        sa.Column("registered_on", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("director_name", sa.String(length=120), nullable=False),
        sa.Column("legal_address", sa.String(length=300), nullable=True),
        sa.Column("source", sa.String(length=200), nullable=False),
        sa.Column("imported_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_company_registry_entries_stir"), "company_registry_entries", ["stir"], unique=True
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_company_registry_entries_stir"), table_name="company_registry_entries")
    op.drop_table("company_registry_entries")
