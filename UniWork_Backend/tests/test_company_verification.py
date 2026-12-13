"""A company proves it is a real business before an admin approves it.

The company sends its registration details and certificate; the admin reads
them, checks the STIR in the official register, then approves or rejects
with a reason the company sees.
"""
from uuid import uuid4

import pytest

from app.services.storage import get_storage
from tests.api_helpers import PASSWORD, register

SUBMIT = "/api/v1/companies/me/verification"
PDF_BYTES = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
VALID_FORM = {
    "legal_name": "\"Acme Soft\" MChJ",
    "stir": "305123456",
    "registered_on": "2019-03-15",
    "legal_address": "Toshkent sh., Yunusobod tumani, Amir Temur ko'chasi 1",
    "director_name": "Alisher Karimov",
    "phone": "+998 (90) 123-45-67",
    "website": "https://acme.uz",
}


def pending_company(client) -> tuple[dict, int]:
    """A freshly registered company: status pending, nothing sent yet."""
    email = f"company-{uuid4().hex[:10]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Acme Soft", "email": email, "password": PASSWORD, "role": "company"},
    )
    assert response.status_code == 201, response.text
    login = client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD})
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, response.json()["id"]


def submit(client, headers, *, form=None, content=PDF_BYTES, filename="guvohnoma.pdf", mime="application/pdf"):
    return client.post(
        SUBMIT,
        headers=headers,
        data=form or VALID_FORM,
        files={"document": (filename, content, mime)},
    )


def review(client, admin, company_id, decision, reason=None):
    return client.post(
        f"/api/v1/users/admin/companies/{company_id}/review",
        headers=admin,
        json={"decision": decision, "reason": reason},
    )


@pytest.fixture
def admin(client):
    headers, _ = register(client, "admin")
    return headers


# ---------- the company sends its papers ----------

def test_company_submits_and_reads_back(client):
    company, company_id = pending_company(client)

    response = submit(client, company)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["company_id"] == company_id
    assert body["stir"] == "305123456"
    assert body["phone"] == "+998901234567"  # spaces, dashes and brackets removed
    assert body["status"] == "pending"
    assert body["document_content_type"] == "application/pdf"
    assert body["rejection_reason"] is None
    assert client.get(SUBMIT, headers=company).json()["legal_name"] == VALID_FORM["legal_name"]

    document = client.get(f"{SUBMIT}/document", headers=company)
    assert document.status_code == 200
    assert document.content == PDF_BYTES
    assert document.headers["content-type"] == "application/pdf"
    assert document.headers["content-disposition"].startswith("attachment;")
    assert document.headers["x-content-type-options"] == "nosniff"


def test_nothing_sent_yet_is_404(client):
    company, _ = pending_company(client)
    assert client.get(SUBMIT, headers=company).status_code == 404


def test_images_are_accepted_too(client):
    company, _ = pending_company(client)
    response = submit(client, company, content=PNG_BYTES, filename="scan.png", mime="image/png")
    assert response.status_code == 200, response.text
    assert response.json()["document_content_type"] == "image/png"


def test_students_cannot_submit(client):
    student, _ = register(client, "student")
    assert submit(client, student).status_code == 403


@pytest.mark.parametrize(
    "field, value",
    [
        ("stir", "12345678"),        # 8 digits
        ("stir", "30512345A"),       # not only digits
        ("registered_on", "2999-01-01"),
        ("registered_on", "1980-01-01"),
        ("phone", "call me"),
        ("website", "acme.uz"),      # no scheme
        ("legal_name", " "),
    ],
)
def test_invalid_fields_are_refused(client, field, value):
    company, _ = pending_company(client)
    response = submit(client, company, form={**VALID_FORM, field: value})
    assert response.status_code == 422, response.text


# ---------- the document is checked by its content, not its name ----------

def test_a_renamed_program_is_refused(client):
    company, _ = pending_company(client)
    response = submit(client, company, content=b"MZ\x90\x00" + b"\x00" * 64, filename="guvohnoma.pdf")
    assert response.status_code == 415


def test_empty_file_is_refused(client):
    company, _ = pending_company(client)
    assert submit(client, company, content=b"").status_code == 422


def test_file_over_5_mb_is_refused(client):
    company, _ = pending_company(client)
    too_big = PDF_BYTES + b"0" * (5 * 1024 * 1024)
    assert submit(client, company, content=too_big).status_code == 413


def test_uploads_are_off_when_storage_is_not_configured(client, monkeypatch):
    from app.api import company_verification
    from app.services.storage import StorageNotConfigured

    def not_configured():
        raise StorageNotConfigured("test")

    monkeypatch.setattr(company_verification, "get_storage", not_configured)
    company, _ = pending_company(client)

    response = submit(client, company)

    assert response.status_code == 503
    assert client.get(SUBMIT, headers=company).status_code == 404  # nothing half-saved


# ---------- the admin reviews ----------

def test_admin_list_shows_who_has_sent_papers(client, admin):
    sent, sent_id = pending_company(client)
    _, silent_id = pending_company(client)
    assert submit(client, sent).status_code == 200

    rows = {row["id"]: row for row in client.get("/api/v1/users/admin/companies", headers=admin).json()}

    assert rows[sent_id]["verification_submitted_at"] is not None
    assert rows[silent_id]["verification_submitted_at"] is None


def test_admin_reads_the_papers_and_the_document(client, admin):
    company, company_id = pending_company(client)
    submit(client, company)

    details = client.get(f"/api/v1/users/admin/companies/{company_id}/verification", headers=admin)
    document = client.get(f"/api/v1/users/admin/companies/{company_id}/verification/document", headers=admin)

    assert details.status_code == 200 and details.json()["stir"] == "305123456"
    assert document.status_code == 200 and document.content == PDF_BYTES


def test_admin_cannot_approve_without_papers(client, admin):
    _, company_id = pending_company(client)
    response = review(client, admin, company_id, "approved")
    assert response.status_code == 409


def test_rejection_needs_a_reason_the_company_then_sees(client, admin):
    company, company_id = pending_company(client)
    submit(client, company)

    assert review(client, admin, company_id, "rejected").status_code == 422
    assert review(client, admin, company_id, "rejected", "short").status_code == 422
    reason = "STIR reyestrda boshqa korxonaga tegishli."
    assert review(client, admin, company_id, "rejected", reason).status_code == 200

    mine = client.get(SUBMIT, headers=company).json()
    assert mine["status"] == "rejected"
    assert mine["rejection_reason"] == reason


def test_resubmitting_after_rejection_starts_a_new_review(client, admin):
    company, company_id = pending_company(client)
    first_key_count = len(get_storage().objects)
    submit(client, company)
    review(client, admin, company_id, "rejected", "Guvohnoma surati o'qilmaydi.")

    response = submit(client, company, content=PNG_BYTES, filename="scan.png", mime="image/png")

    assert response.status_code == 200
    assert response.json()["status"] == "pending"
    assert response.json()["rejection_reason"] is None
    # The replaced document was deleted: one file per company.
    assert len(get_storage().objects) == first_key_count + 1


def test_approved_company_can_post_and_cannot_resubmit(client, admin):
    company, company_id = pending_company(client)
    submit(client, company)

    assert review(client, admin, company_id, "approved").status_code == 200

    task = client.post(
        "/api/v1/tasks/",
        headers=company,
        json={
            "title": "Tasdiqdan keyingi topshiriq",
            "description": "Kompaniya tasdiqlangach topshiriq joylay oladi.",
            "category": "testing",
            "skills_required": "Python",
            "budget_usd": 100,
            "estimated_days": 3,
        },
    )
    assert task.status_code == 201, task.text
    assert submit(client, company).status_code == 409


@pytest.mark.parametrize("role", ["student", "company"])
def test_only_admins_see_other_companies_papers(client, role):
    owner, owner_id = pending_company(client)
    submit(client, owner)
    caller, _ = register(client, role)

    for path in ("verification", "verification/document"):
        response = client.get(f"/api/v1/users/admin/companies/{owner_id}/{path}", headers=caller)
        assert response.status_code == 403
