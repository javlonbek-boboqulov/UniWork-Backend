
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.student


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120,
    )
    email: EmailStr | None = None
    bio: str | None = Field(
        default=None,
        max_length=2000,
    )
    skills: str | None = Field(
        default=None,
        max_length=2000,
    )
    # Required only when `email` differs from the current one; never stored.
    current_password: str | None = Field(default=None, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str | None):
        if value is not None:
            value = value.strip()
            if len(value) < 2:
                raise ValueError("Ism kamida 2 ta belgidan iborat bo‘lishi kerak.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None):
        if value is not None:
            return str(value).strip().lower()
        return value



class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: UserRole
    bio: str | None
    skills: str | None
    is_verified: bool
    company_status: str | None = None
    created_at: datetime



class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MessageResponse(BaseModel):
    message: str
