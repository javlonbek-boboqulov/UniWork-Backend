"""A company sends its registration papers so an admin can verify it.

Until an admin approves the company, it cannot post tasks (POST /tasks
answers 403). The frontend keeps an unapproved company on the verification
page.
"""
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.company_verification import (
    NOT_SUBMITTED,
    document_response,
    document_storage,
    find_verification,
    verification_public,
)
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.company_verification import CompanyVerification
from app.models.user import CompanyStatus, User, UserRole
from app.schemas.company import CompanyVerificationForm, CompanyVerificationPublic
from app.services.documents import ALLOWED_LABEL, MAX_DOCUMENT_BYTES, detect_document_type
from app.services.storage import DocumentStorage

router = APIRouter()

def require_company(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.company:
        raise HTTPException(status_code=403, detail="Bu bo'lim faqat kompaniyalar uchun.")
    return user


@router.get("/me/verification", response_model=CompanyVerificationPublic)
def my_verification(
    db: Session = Depends(get_db),
    company: User = Depends(require_company),
):
    verification = find_verification(db, company.id)
    if not verification:
        raise HTTPException(status_code=404, detail=NOT_SUBMITTED)
    return verification_public(verification, company)


@router.get("/me/verification/document")
def my_verification_document(
    db: Session = Depends(get_db),
    company: User = Depends(require_company),
    storage: DocumentStorage = Depends(document_storage),
):
    verification = find_verification(db, company.id)
    if not verification:
        raise HTTPException(status_code=404, detail=NOT_SUBMITTED)
    return document_response(verification, storage)


@router.post("/me/verification", response_model=CompanyVerificationPublic)
async def submit_verification(
    legal_name: str = Form(...),
    stir: str = Form(...),
    registered_on: str = Form(...),
    legal_address: str = Form(...),
    director_name: str = Form(...),
    phone: str = Form(...),
    website: str | None = Form(default=None),
    document: UploadFile = File(...),
    db: Session = Depends(get_db),
    company: User = Depends(require_company),
    storage: DocumentStorage = Depends(document_storage),
):
    """Send (or, after a rejection, resend) the papers for review."""
    if company.company_status == CompanyStatus.approved.value:
        raise HTTPException(status_code=409, detail="Kompaniya allaqachon tasdiqlangan.")

    try:
        form = CompanyVerificationForm(
            legal_name=legal_name,
            stir=stir,
            registered_on=registered_on,
            legal_address=legal_address,
            director_name=director_name,
            phone=phone,
            website=website,
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail=[{"loc": ["body", *e["loc"]], "msg": e["msg"]} for e in exc.errors()],
        )

    # Read at most one byte past the limit: enough to know it is too big
    # without holding a huge upload in memory.
    data = await document.read(MAX_DOCUMENT_BYTES + 1)
    if not data:
        raise HTTPException(status_code=422, detail="Hujjat fayli bo'sh.")
    if len(data) > MAX_DOCUMENT_BYTES:
        raise HTTPException(status_code=413, detail="Hujjat 5 MB dan katta bo'lmasligi kerak.")
    detected = detect_document_type(data)
    if not detected:
        raise HTTPException(status_code=415, detail=f"Hujjat {ALLOWED_LABEL} formatida bo'lishi kerak.")
    content_type, extension = detected

    # A random key: nothing about it can be guessed from outside.
    key = f"company-documents/{company.id}/{uuid4().hex}.{extension}"
    storage.put(key, data, content_type)

    verification = find_verification(db, company.id)
    old_key = verification.document_key if verification else None
    if verification is None:
        verification = CompanyVerification(company_id=company.id)
        db.add(verification)
    for field, value in form.model_dump().items():
        setattr(verification, field, value)
    verification.document_key = key
    verification.document_content_type = content_type
    verification.document_size = len(data)
    verification.submitted_at = datetime.now(timezone.utc)
    verification.reviewed_at = None
    verification.reviewed_by_id = None
    verification.rejection_reason = None
    company.company_status = CompanyStatus.pending.value
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(key)
        raise
    if old_key and old_key != key:
        # The replaced document is no longer needed (best effort).
        try:
            storage.delete(old_key)
        except Exception:
            pass
    db.refresh(verification)
    return verification_public(verification, company)
