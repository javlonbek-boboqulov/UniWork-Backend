"""GET /users/me tells a company its approval status.

The frontend reads company_status from /users/me to warn a company that is
still waiting for approval (or was rejected) before it fills in a task.
"""
from uuid import uuid4

from tests.api_helpers import PASSWORD, register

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

    for status in ("rejected", "approved"):
        response = client.patch(
            f"/api/v1/users/admin/companies/{company_id}/status",
            headers=admin,
            params={"new_status": status},
        )
        assert response.status_code == 200, response.text
        assert client.get(ME, headers=company).json()["company_status"] == status


def test_student_has_no_company_status(client):
    student, _ = register(client, "student")

    assert client.get(ME, headers=student).json()["company_status"] is None
