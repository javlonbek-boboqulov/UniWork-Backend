"""HTTP helpers shared by the company and admin verification routes."""
from fastapi import HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.company_registry import CompanyRegistryEntry
from app.models.company_verification import CompanyVerification
from app.models.user import User
from app.schemas.company import CompanyVerificationPublic
from app.schemas.registry import AdminCompanyVerification, RegistryCheckPublic, RegistryEntryPublic
from app.services.registry import compare
from app.services.storage import DocumentStorage, StorageNotConfigured, get_storage

NOT_SUBMITTED = "Tasdiqlash arizasi hali yuborilmagan."
EXTENSIONS = {"application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg"}


def document_storage() -> DocumentStorage:
    try:
        return get_storage()
    except StorageNotConfigured:
        raise HTTPException(
            status_code=503,
            detail="Hujjat yuklash hozircha sozlanmagan. UniWork administratoriga murojaat qiling.",
        )


def verification_public(verification: CompanyVerification, company: User) -> CompanyVerificationPublic:
    return CompanyVerificationPublic.model_validate(verification).model_copy(
        update={"status": company.company_status}
    )


def admin_verification_public(
    db: Session, verification: CompanyVerification, company: User
) -> AdminCompanyVerification:
    """The company's papers plus how they compare with the register."""
    entry = db.scalar(select(CompanyRegistryEntry).where(CompanyRegistryEntry.stir == verification.stir))
    check = compare(verification, entry)
    return AdminCompanyVerification(
        **verification_public(verification, company).model_dump(),
        registry_check=RegistryCheckPublic(
            overall=check.overall,
            fields=check.fields,
            entry=RegistryEntryPublic.model_validate(entry) if entry else None,
        ),
    )


def document_response(verification: CompanyVerification, storage: DocumentStorage) -> Response:
    try:
        data = storage.get(verification.document_key)
    except Exception:
        raise HTTPException(status_code=404, detail="Hujjat fayli topilmadi.")
    extension = EXTENSIONS.get(verification.document_content_type, "bin")
    return Response(
        content=data,
        media_type=verification.document_content_type,
        headers={
            # Downloaded, never rendered on the API's own origin.
            "Content-Disposition": f'attachment; filename="company-{verification.company_id}-document.{extension}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


def find_verification(db: Session, company_id: int) -> CompanyVerification | None:
    return db.scalar(select(CompanyVerification).where(CompanyVerification.company_id == company_id))
