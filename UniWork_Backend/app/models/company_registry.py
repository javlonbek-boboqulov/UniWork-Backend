from datetime import date, datetime

from sqlalchemy import Date, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base

# What the register says about a company: only "active" may work.
REGISTRY_STATUSES = ("active", "liquidated", "inactive")


class CompanyRegistryEntry(Base):
    """One company as an official register lists it, imported by an admin.

    UniWork never approves a company from this table: it only puts the
    register's data next to what the company sent (services/registry.py), and
    the admin decides. One row per STIR; a later import replaces the row.
    """

    __tablename__ = "company_registry_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Taxpayer identification number: 9 digits for a legal entity.
    stir: Mapped[str] = mapped_column(String(9), unique=True, index=True, nullable=False)
    legal_name: Mapped[str] = mapped_column(String(200), nullable=False)
    registered_on: Mapped[date] = mapped_column(Date, nullable=False)
    # One of REGISTRY_STATUSES.
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    director_name: Mapped[str] = mapped_column(String(120), nullable=False)
    legal_address: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Name of the CSV file the row came from.
    source: Mapped[str] = mapped_column(String(200), nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
