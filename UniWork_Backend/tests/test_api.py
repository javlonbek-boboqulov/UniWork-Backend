from app.db.session import SessionLocal
from app.models.user import User
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def register(client: TestClient, *, role: str, email: str, full_name: str):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "StrongTestPass2026!",
            "role": role,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def login(client: TestClient, email: str, password: str = "StrongTestPass2026!"):
    return client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )


def test_uniwork_core_business_flow():
    """Test auth, role permissions, task creation, and application lifecycle."""
    suffix = uuid4().hex[:10]
    student_email = f"student-{suffix}@example.com"
    company_email = f"company-{suffix}@example.com"

    with TestClient(app) as client:
        student = register(
            client, role="student", email=student_email, full_name="Test Student"
        )
        company = register(
            client, role="company", email=company_email, full_name="Test Company"
        )
        # Test kompaniyasini tasdiqlash
        with SessionLocal() as db:
            test_company = db.query(User).filter(
                User.email == company_email
            ).first()
            test_company.company_status = "approved"
            db.commit()

        # Invalid credentials must be rejected.
        bad_login = login(client, student_email, "DefinitelyWrongPassword!")
        assert bad_login.status_code == 401

        student_login = login(client, student_email)
        assert student_login.status_code == 200, student_login.text
        student_headers = {
            "Authorization": f"Bearer {student_login.json()['access_token']}"
        }

        company_login = login(client, company_email)
        assert company_login.status_code == 200, company_login.text
        company_headers = {
            "Authorization": f"Bearer {company_login.json()['access_token']}"
        }

        me = client.get("/api/v1/users/me", headers=student_headers)
        assert me.status_code == 200
        assert me.json()["email"] == student_email
        assert me.json()["role"] == "student"

        task_payload = {
            "title": "Test a REST API integration",
            "description": (
                "Check API endpoints, identify errors, and prepare a short "
                "report with reproducible test results."
            ),
            "category": "testing",
            "skills_required": "Python, REST API, pytest",
            "budget_usd": 50,
            "estimated_days": 5,
        }

        # Students must not be able to publish company tasks.
        forbidden_task = client.post(
            "/api/v1/tasks/", json=task_payload, headers=student_headers
        )
        assert forbidden_task.status_code == 403

        created_task = client.post(
            "/api/v1/tasks/", json=task_payload, headers=company_headers
        )
        assert created_task.status_code == 201, created_task.text
        task_id = created_task.json()["id"]
        assert created_task.json()["company_id"] == company["id"]

        listed_tasks = client.get("/api/v1/tasks/")
        assert listed_tasks.status_code == 200
        assert any(task["id"] == task_id for task in listed_tasks.json())

        application_payload = {
            "cover_letter": "I can test this API and report the results."
        }
        application = client.post(
            f"/api/v1/applications/tasks/{task_id}",
            json=application_payload,
            headers=student_headers,
        )
        assert application.status_code == 201, application.text
        application_id = application.json()["id"]
        assert application.json()["status"] == "pending"

        # A student cannot submit a second application to the same task.
        duplicate = client.post(
            f"/api/v1/applications/tasks/{task_id}",
            json=application_payload,
            headers=student_headers,
        )
        assert duplicate.status_code == 409

        applications = client.get(
            f"/api/v1/applications/tasks/{task_id}", headers=company_headers
        )
        assert applications.status_code == 200
        assert any(item["id"] == application_id for item in applications.json())

        accepted = client.patch(
            f"/api/v1/applications/{application_id}/status",
            json={"status": "accepted"},
            headers=company_headers,
        )
        assert accepted.status_code == 200, accepted.text
        assert accepted.json()["status"] == "accepted"
