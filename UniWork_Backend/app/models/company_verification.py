from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class CompanyVerification(Base):
    """What a company submits so an admin can check it is a real business.

    One row per company (replaced on resubmission). The document itself is
    kept in object storage under `document_key`; only its metadata is here.
    The decision lives on users.company_status; `rejection_reason` tells the
    company what to fix.
    """

    __tablename__ = "company_verifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    legal_name: Mapped[str] = mapped_column(String(200), nullable=False)
    # Taxpayer identification number (STIR): 9 digits for a legal entity.
    stir: Mapped[str] = mapped_column(String(9), index=True, nullable=False)
    registered_on: Mapped[date] = mapped_column(Date, nullable=False)
    legal_address: Mapped[str] = mapped_column(String(300), nullable=False)
    director_name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    website: Mapped[str | None] = mapped_column(String(200), nullable=True)

    document_key: Mapped[str] = mapped_column(String(200), nullable=False)
    document_content_type: Mapped[str] = mapped_column(String(50), nullable=False)
    document_size: Mapped[int] = mapped_column(Integer, nullable=False)

    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    company = relationship("User", foreign_keys=[company_id])
