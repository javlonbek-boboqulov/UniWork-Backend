"""add company_verifications: what a company submits for admin review

Revision ID: 0007_company_verifications
Revises: 0006_user_must_change_password
Create Date: 2026-12-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0007_company_verifications"
down_revision: Union[str, Sequence[str], None] = "0006_user_must_change_password"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "company_verifications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("company_id", sa.Integer(), nullable=False),
        sa.Column("legal_name", sa.String(length=200), nullable=False),
        sa.Column("stir", sa.String(length=9), nullable=False),
        sa.Column("registered_on", sa.Date(), nullable=False),
        sa.Column("legal_address", sa.String(length=300), nullable=False),
        sa.Column("director_name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=False),
        sa.Column("website", sa.String(length=200), nullable=True),
        sa.Column("document_key", sa.String(length=200), nullable=False),
        sa.Column("document_content_type", sa.String(length=50), nullable=False),
        sa.Column("document_size", sa.Integer(), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_by_id", sa.Integer(), nullable=True),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewed_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_company_verifications_company_id"), "company_verifications", ["company_id"], unique=True
    )
    op.create_index(op.f("ix_company_verifications_stir"), "company_verifications", ["stir"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_company_verifications_stir"), table_name="company_verifications")
    op.drop_index(op.f("ix_company_verifications_company_id"), table_name="company_verifications")
    op.drop_table("company_verifications")
