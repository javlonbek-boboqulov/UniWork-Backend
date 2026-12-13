"""Admin: the company register (mounted under /users, next to the other
admin routes).

The admin imports a CSV taken from an official, lawful source. The register
is only compared with what companies send (services/registry.py); approving
stays the admin's decision.
"""
import re
from pathlib import PurePath

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.company_registry import CompanyRegistryEntry
from app.models.user import User
from app.schemas.registry import (
    RegistryEntryPublic,
    RegistryImportResult,
    RegistryProblem,
    RegistrySummary,
)
from app.services.registry import MAX_REGISTRY_BYTES, import_rows, parse_registry_csv

router = APIRouter()

REGISTRY_PROBLEMS_SHOWN = 50


def _source_name(filename: str | None) -> str:
    """The uploaded file's own name (no folders), kept short."""
    name = PurePath((filename or "").replace("\\", "/")).name.strip()
    return (name or "registry.csv")[:200]


@router.post("/admin/registry/import", response_model=RegistryImportResult)
async def import_registry(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    # Read one byte past the limit: enough to know the file is too big.
    data = await file.read(MAX_REGISTRY_BYTES + 1)
    if len(data) > MAX_REGISTRY_BYTES:
        raise HTTPException(status_code=413, detail="CSV fayl 10 MB dan katta bo'lmasligi kerak.")
    rows, problems = parse_registry_csv(data)
    whole_file = [problem for problem in problems if problem.line <= 1]
    if not rows and whole_file:
        # Nothing could be read (encoding, empty file, missing column).
        raise HTTPException(status_code=422, detail=whole_file[0].reason)

    source = _source_name(file.filename)
    added, updated = import_rows(db, rows, source)
    db.commit()
    return RegistryImportResult(
        added=added,
        updated=updated,
        problems=[
            RegistryProblem(line=p.line, reason=p.reason, level=p.level)
            for p in problems[:REGISTRY_PROBLEMS_SHOWN]
        ],
        problems_total=len(problems),
        source=source,
    )


@router.get("/admin/registry/summary", response_model=RegistrySummary)
def registry_summary(
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    count = db.scalar(select(func.count(CompanyRegistryEntry.id))) or 0
    latest = db.execute(
        select(CompanyRegistryEntry.imported_at, CompanyRegistryEntry.source)
        .order_by(CompanyRegistryEntry.imported_at.desc(), CompanyRegistryEntry.id.desc())
        .limit(1)
    ).first()
    return RegistrySummary(
        count=count,
        last_imported_at=latest.imported_at if latest else None,
        last_source=latest.source if latest else None,
    )


@router.get("/admin/registry", response_model=RegistryEntryPublic)
def find_registry_entry(
    stir: str = Query(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    stir = stir.strip()
    if not re.fullmatch(r"\d{9}", stir):
        raise HTTPException(status_code=422, detail="STIR 9 ta raqamdan iborat bo'lishi kerak.")
    entry = db.scalar(select(CompanyRegistryEntry).where(CompanyRegistryEntry.stir == stir))
    if not entry:
        raise HTTPException(status_code=404, detail="Bu STIR reyestrda topilmadi.")
    return entry
