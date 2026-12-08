"""HTTP tests for application status changes: accept side effects, withdraw,
permissions (403) and invalid transitions (409)."""
import pytest
from sqlalchemy import select

from api_helpers import apply, create_task, register, set_status, statuses, task_status, withdraw
from app.db.session import SessionLocal
from app.models.application import ApplicationStatus, TaskApplication
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.services.application_workflow import TransitionConflict, change_application_status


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


@pytest.mark.parametrize("close", ["accept", "complete", "cancel"])
def test_cannot_apply_to_closed_task(client, setup, close):
    """A task that is no longer open is a state conflict: 409, like the other
    state conflicts in the API (it used to be 400)."""
    company, task_id, _, (a, _, _) = setup
    if close in ("accept", "complete"):
        assert set_status(client, company, a, "accepted").status_code == 200
    if close != "accept":
        assert client.post(f"/api/v1/tasks/{task_id}/{close}", headers=company).status_code == 200
    late_student, _ = register(client, "student")
    response = client.post(f"/api/v1/applications/tasks/{task_id}", headers=late_student, json={})
    assert response.status_code == 409, response.text
    assert response.json()["detail"] == "Bu topshiriq hozir arizalar uchun ochiq emas."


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
