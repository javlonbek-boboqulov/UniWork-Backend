from app.db.session import SessionLocal
from app.models.user import User
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


PASSWORD = "StrongTestPass2026!"


def create_user(client, role: str, email: str):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": f"Test {role}",
            "email": email,
            "password": PASSWORD,
            "role": role,
        },
    )
    assert response.status_code == 201, response.text

    login = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": PASSWORD},
    )
    assert login.status_code == 200, login.text

    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_application_permissions():
    suffix = uuid4().hex[:10]

    with TestClient(app) as client:
        student_headers = create_user(
            client, "student", f"student-{suffix}@example.com"
        )
        owner_headers = create_user(
            client, "company", f"owner-{suffix}@example.com"
        )
        other_company_headers = create_user(
            client, "company", f"other-{suffix}@example.com"
        )
        # Test uchun kompaniyalarni tasdiqlash
        with SessionLocal() as db:
            companies = db.query(User).filter(
                User.email.in_([
                    f"owner-{suffix}@example.com",
                    f"other-{suffix}@example.com",
                ])
            ).all()

            for company in companies:
                company.company_status = "approved"

            db.commit()

        # The task owner creates a task.
        task_response = client.post(
            "/api/v1/tasks/",
            headers=owner_headers,
            json={
                "title": "Test REST API security",
                "description": (
                    "Verify permissions and test the REST API security "
                    "rules for this marketplace task."
                ),
                "category": "testing",
                "skills_required": "Python, REST API",
                "budget_usd": 50,
                "estimated_days": 5,
            },
        )
        assert task_response.status_code == 201, task_response.text
        task_id = task_response.json()["id"]

        # A student applies to the task.
        application_response = client.post(
            f"/api/v1/applications/tasks/{task_id}",
            headers=student_headers,
            json={"cover_letter": "I can test this API securely."},
        )
        assert application_response.status_code == 201, application_response.text
        application_id = application_response.json()["id"]

        # The task owner can view applications.
        owner_view = client.get(
            f"/api/v1/applications/tasks/{task_id}",
            headers=owner_headers,
        )
        assert owner_view.status_code == 200

        # Another company cannot view someone else's applications.
        forbidden_view = client.get(
            f"/api/v1/applications/tasks/{task_id}",
            headers=other_company_headers,
        )
        assert forbidden_view.status_code == 403

        # Another company cannot change the application's status.
        forbidden_update = client.patch(
            f"/api/v1/applications/{application_id}/status",
            headers=other_company_headers,
            json={"status": "accepted"},
        )
        assert forbidden_update.status_code == 403

        # A student cannot change their own application status.
        student_update = client.patch(
            f"/api/v1/applications/{application_id}/status",
            headers=student_headers,
            json={"status": "accepted"},
        )
        assert student_update.status_code == 403

        # The actual task owner can accept the application.
        owner_update = client.patch(
            f"/api/v1/applications/{application_id}/status",
            headers=owner_headers,
            json={"status": "accepted"},
        )
        assert owner_update.status_code == 200, owner_update.text
        assert owner_update.json()["status"] == "accepted"
