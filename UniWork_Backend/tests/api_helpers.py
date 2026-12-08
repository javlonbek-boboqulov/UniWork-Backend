"""Shared HTTP helpers for API tests (users, tasks, applications)."""
from uuid import uuid4

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.application import ApplicationStatus, TaskApplication
from app.models.user import User, UserRole

PASSWORD = "StrongTestPass2026!"


def register(client, role: str) -> tuple[dict, str]:
    email = f"{role}-{uuid4().hex[:10]}@example.com"
    # Admins cannot self-register; register as a student and promote below.
    register_role = "student" if role == "admin" else role
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": f"Test {role}", "email": email, "password": PASSWORD, "role": register_role},
    )
    assert response.status_code == 201, response.text
    if role in ("company", "admin"):
        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == email))
            if role == "company":
                user.company_status = "approved"
            else:
                user.role = UserRole.admin
            db.commit()
    login = client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, email


def create_task(client, company_headers) -> int:
    response = client.post(
        "/api/v1/tasks/",
        headers=company_headers,
        json={
            "title": "State machine test task",
            "description": "A task used to test application status transitions.",
            "category": "testing",
            "skills_required": "Python",
            "budget_usd": 100,
            "estimated_days": 3,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def apply(client, student_headers, task_id) -> int:
    response = client.post(f"/api/v1/applications/tasks/{task_id}", headers=student_headers, json={})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def set_status(client, headers, application_id, status):
    return client.patch(
        f"/api/v1/applications/{application_id}/status", headers=headers, json={"status": status}
    )


def withdraw(client, headers, application_id):
    return client.post(f"/api/v1/applications/{application_id}/withdraw", headers=headers)


def statuses(task_id) -> dict[int, ApplicationStatus]:
    with SessionLocal() as db:
        rows = db.scalars(select(TaskApplication).where(TaskApplication.task_id == task_id))
        return {row.id: row.status for row in rows}


def task_status(client, task_id) -> str:
    return client.get(f"/api/v1/tasks/{task_id}").json()["status"]
