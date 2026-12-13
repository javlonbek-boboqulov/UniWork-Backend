import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.auth import UserPublic

# The first year of Uzbekistan's own company register.
EARLIEST_REGISTRATION = date(1991, 1, 1)


class CompanyVerificationForm(BaseModel):
    """Text fields of the verification request (the document comes separately)."""

    legal_name: str = Field(min_length=2, max_length=200)
    stir: str
    registered_on: date
    legal_address: str = Field(min_length=5, max_length=300)
    director_name: str = Field(min_length=2, max_length=120)
    phone: str
    website: str | None = Field(default=None, max_length=200)

    @field_validator("legal_name", "legal_address", "director_name", mode="before")
    @classmethod
    def strip_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("stir")
    @classmethod
    def check_stir(cls, value: str) -> str:
        value = value.strip()
        if not re.fullmatch(r"\d{9}", value):
            raise ValueError("STIR 9 ta raqamdan iborat bo'lishi kerak.")
        return value

    @field_validator("registered_on")
    @classmethod
    def check_registered_on(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Ro'yxatdan o'tgan sana kelajakda bo'lishi mumkin emas.")
        if value < EARLIEST_REGISTRATION:
            raise ValueError("Ro'yxatdan o'tgan sana 1991-yildan oldin bo'lishi mumkin emas.")
        return value

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        digits = re.sub(r"[\s\-()]", "", value.strip())
        if not re.fullmatch(r"\+?\d{9,15}", digits):
            raise ValueError("Telefon raqami noto'g'ri. Masalan: +998 90 123 45 67.")
        return digits

    @field_validator("website", mode="before")
    @classmethod
    def check_website(cls, value):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        value = value.strip()
        if not re.fullmatch(r"https?://[^\s/$.?#][^\s]*", value):
            raise ValueError("Sayt manzili http:// yoki https:// bilan boshlanishi kerak.")
        return value


class CompanyVerificationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    company_id: int
    legal_name: str
    stir: str
    registered_on: date
    legal_address: str
    director_name: str
    phone: str
    website: str | None
    document_content_type: str
    document_size: int
    submitted_at: datetime
    reviewed_at: datetime | None
    rejection_reason: str | None
    # From users.company_status: "pending", "approved" or "rejected".
    status: str | None = None


class AdminCompanyRow(UserPublic):
    """A company in the admin list, with when (if ever) it sent its papers."""

    verification_submitted_at: datetime | None = None


class CompanyReviewRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    # Required when rejecting: the company sees it and knows what to fix.
    reason: str | None = Field(default=None, max_length=1000)

    @field_validator("reason", mode="before")
    @classmethod
    def strip_reason(cls, value):
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value
