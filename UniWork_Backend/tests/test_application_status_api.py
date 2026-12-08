"""HTTP tests for application status changes: accept side effects, withdraw,
permissions (403) and invalid transitions (409)."""
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import SessionLocal
from app.main import app
from app.models.application import ApplicationStatus, TaskApplication
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.services.application_workflow import TransitionConflict, change_application_status

PASSWORD = "StrongTestPass2026!"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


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


@pytest.fixture
def setup(client):
    """A company task with three student applications."""
    company, _ = register(client, "company")
    task_id = create_task(client, company)
    students = [register(client, "student")[0] for _ in range(3)]
    applications = [apply(client, s, task_id) for s in students]
    return company, task_id, students, applications


def test_accept_moves_task_and_rejects_other_pending(client, setup):
    company, task_id, students, (a, b, c) = setup
    assert withdraw(client, students[2], c).status_code == 200

    response = set_status(client, company, a, "accepted")
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "accepted"

    assert task_status(client, task_id) == "in_progress"
    assert statuses(task_id) == {
        a: ApplicationStatus.accepted,
        b: ApplicationStatus.rejected,   # was pending: auto-rejected
        c: ApplicationStatus.withdrawn,  # already withdrawn: untouched
    }


def test_admin_can_accept_and_reject(client, setup):
    _, task_id, _, (a, b, _) = setup
    admin, _ = register(client, "admin")
    assert set_status(client, admin, b, "rejected").status_code == 200
    assert set_status(client, admin, a, "accepted").status_code == 200
    assert task_status(client, task_id) == "in_progress"


def test_second_accept_on_same_task_is_conflict(client, setup):
    company, _, _, (a, b, _) = setup
    assert set_status(client, company, a, "accepted").status_code == 200
    second = set_status(client, company, b, "accepted")
    assert second.status_code == 409
    assert "yakuniy holatda" in second.json()["detail"]


def test_accept_requires_open_task(client, setup):
    company, task_id, _, (a, _, _) = setup
    with SessionLocal() as db:
        db.get(Task, task_id).status = TaskStatus.cancelled
        db.commit()
    response = set_status(client, company, a, "accepted")
    assert response.status_code == 409
    assert response.json()["detail"] == "Topshiriq ochiq emas, arizani qabul qilib bo'lmaydi."
    assert statuses(task_id)[a] == ApplicationStatus.pending


def test_owner_can_reject(client, setup):
    company, task_id, _, (a, _, _) = setup
    assert set_status(client, company, a, "rejected").json()["status"] == "rejected"
    assert task_status(client, task_id) == "open"


@pytest.mark.parametrize(
    ("first", "second"),
    [
        ("accepted", "rejected"),
        ("rejected", "accepted"),
        ("rejected", "pending"),
        ("accepted", "pending"),
    ],
)
def test_terminal_states_cannot_change(client, setup, first, second):
    company, _, _, (a, _, _) = setup
    assert set_status(client, company, a, first).status_code == 200
    response = set_status(client, company, a, second)
    assert response.status_code == 409
    assert "yakuniy holatda" in response.json()["detail"]


def test_withdrawn_is_terminal(client, setup):
    company, _, students, (a, _, _) = setup
    assert withdraw(client, students[0], a).json()["status"] == "withdrawn"
    assert withdraw(client, students[0], a).status_code == 409
    assert set_status(client, company, a, "accepted").status_code == 409


def test_pending_to_pending_is_conflict(client, setup):
    company, _, _, (a, _, _) = setup
    assert set_status(client, company, a, "pending").status_code == 409


def test_applicant_can_withdraw_via_patch_too(client, setup):
    _, _, students, (a, _, _) = setup
    response = set_status(client, students[0], a, "withdrawn")
    assert response.status_code == 200
    assert response.json()["status"] == "withdrawn"


def test_withdraw_permissions(client, setup):
    company, _, students, (a, _, _) = setup
    admin, _ = register(client, "admin")
    for headers in (students[1], company, admin):
        response = withdraw(client, headers, a)
        assert response.status_code == 403
        assert response.json()["detail"] == "Arizani faqat uning egasi qaytarib olishi mumkin."


def test_accept_reject_permissions(client, setup):
    _, task_id, students, (a, _, _) = setup
    other_company, _ = register(client, "company")
    for headers in (students[0], students[1], other_company):
        for target in ("accepted", "rejected"):
            response = set_status(client, headers, a, target)
            assert response.status_code == 403
    assert statuses(task_id)[a] == ApplicationStatus.pending


def test_stranger_gets_403_even_for_terminal_application(client, setup):
    company, _, _, (a, _, _) = setup
    other_company, _ = register(client, "company")
    assert set_status(client, company, a, "accepted").status_code == 200
    assert set_status(client, other_company, a, "rejected").status_code == 403


def test_unknown_application_is_404(client):
    student, _ = register(client, "student")
    assert withdraw(client, student, 999_999).status_code == 404
    assert set_status(client, student, 999_999, "accepted").status_code == 404


def test_cannot_apply_after_accept(client, setup):
    company, task_id, _, (a, _, _) = setup
    assert set_status(client, company, a, "accepted").status_code == 200
    late_student, _ = register(client, "student")
    response = client.post(f"/api/v1/applications/tasks/{task_id}", headers=late_student, json={})
    assert response.status_code == 400


def test_rules_use_state_read_after_lock_not_stale_session(client, setup):
    """Simulates the race: this session loaded the task while it was open,
    then another transaction accepted a different application. The service
    must re-read the locked rows and refuse, not trust its cached copy."""
    company, task_id, _, (a, b, _) = setup
    with SessionLocal() as slow:
        # Keep strong references: the identity map holds objects weakly, so
        # without them the cached copies would be garbage-collected and the
        # service would reload fresh rows, hiding the bug this test targets.
        cached_task = slow.get(Task, task_id)
        cached_b = slow.get(TaskApplication, b)
        assert cached_task.status == TaskStatus.open
        assert cached_b.status == ApplicationStatus.pending
        user = slow.get(User, cached_task.company_id)

        assert set_status(client, company, a, "accepted").status_code == 200  # the "fast" request

        with pytest.raises(TransitionConflict):
            change_application_status(slow, b, ApplicationStatus.accepted, user)

    assert statuses(task_id)[a] == ApplicationStatus.accepted
    assert statuses(task_id)[b] == ApplicationStatus.rejected
