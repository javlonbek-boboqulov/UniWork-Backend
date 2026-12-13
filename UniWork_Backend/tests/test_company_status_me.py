"""GET /users/me tells a company its approval status.

The frontend reads company_status from /users/me to warn a company that is
still waiting for approval (or was rejected) before it fills in a task.
"""
from uuid import uuid4

from tests.api_helpers import PASSWORD, register
from tests.test_company_verification import PDF_BYTES, VALID_FORM

ME = "/api/v1/users/me"


def _register_company(client) -> tuple[dict, int]:
    email = f"company-{uuid4().hex[:10]}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Pending Co", "email": email, "password": PASSWORD, "role": "company"},
    )
    assert response.status_code == 201, response.text
    login = client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, response.json()["id"]


def test_new_company_sees_pending_then_the_admin_decision(client):
    company, company_id = _register_company(client)
    admin, _ = register(client, "admin")

    assert client.get(ME, headers=company).json()["company_status"] == "pending"

    # The admin decides only after the company has sent its papers.
    submit = client.post(
        "/api/v1/companies/me/verification",
        headers=company,
        data=VALID_FORM,
        files={"document": ("guvohnoma.pdf", PDF_BYTES, "application/pdf")},
    )
    assert submit.status_code == 200, submit.text
    for decision, reason in (("rejected", "Guvohnoma o'qib bo'lmaydi."), ("approved", None)):
        response = client.post(
            f"/api/v1/users/admin/companies/{company_id}/review",
            headers=admin,
            json={"decision": decision, "reason": reason},
        )
        assert response.status_code == 200, response.text
        assert client.get(ME, headers=company).json()["company_status"] == decision


def test_student_has_no_company_status(client):
    student, _ = register(client, "student")

    assert client.get(ME, headers=student).json()["company_status"] is None
