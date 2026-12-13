from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.company import CompanyVerificationPublic

Check = Literal["match", "mismatch", "missing"]


class RegistryEntryPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    stir: str
    legal_name: str
    registered_on: date
    status: str
    director_name: str
    legal_address: str | None
    source: str
    imported_at: datetime


class RegistryProblem(BaseModel):
    """line is the CSV line (header = 1); 0 means the whole file."""

    line: int
    reason: str
    level: Literal["error", "warning"]


class RegistryImportResult(BaseModel):
    added: int
    updated: int
    # The first REGISTRY_PROBLEMS_SHOWN problems; problems_total counts all.
    problems: list[RegistryProblem]
    problems_total: int
    source: str


class RegistrySummary(BaseModel):
    count: int
    last_imported_at: datetime | None
    last_source: str | None


class RegistryCheckPublic(BaseModel):
    overall: Literal["match", "partial", "not_found"]
    fields: dict[str, Check]
    entry: RegistryEntryPublic | None


class AdminCompanyVerification(CompanyVerificationPublic):
    """What the admin sees: the company's papers plus the register check.
    The company's own view (GET /companies/me/verification) has no check."""

    registry_check: RegistryCheckPublic
