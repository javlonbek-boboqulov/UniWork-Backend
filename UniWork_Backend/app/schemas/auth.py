
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole


# One definition of the password rules, shared by registration and password
# change so they cannot drift apart.
PasswordStr = Annotated[str, Field(min_length=8, max_length=128)]


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: PasswordStr
    role: UserRole = UserRole.student


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: PasswordStr


class TemporaryPasswordResponse(BaseModel):
    """Shown to the admin once; never stored or logged anywhere in clear."""
    user_id: int
    email: EmailStr
    temporary_password: str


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
    university: str | None = Field(default=None, max_length=120)
    # 1-4: bachelor's year; 5-6: master's year 1-2. null clears it.
    study_year: int | None = Field(default=None, ge=1, le=6)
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
    university: str | None = None
    study_year: int | None = None
    is_verified: bool
    company_status: str | None = None
    must_change_password: bool = False
    created_at: datetime



class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MessageResponse(BaseModel):
    message: str
