"""HTTP tests for task status changes (POST /tasks/{id}/complete and /cancel)
and for PATCH /tasks/{id} no longer accepting a status."""
import pytest

from api_helpers import apply, create_task, register, set_status, statuses, task_status, withdraw
from app.models.application import ApplicationStatus


def complete(client, headers, task_id):
    return client.post(f"/api/v1/tasks/{task_id}/complete", headers=headers)


def cancel(client, headers, task_id):
    return client.post(f"/api/v1/tasks/{task_id}/cancel", headers=headers)


@pytest.fixture
def open_task(client):
    """An open task with three applications: two pending, one withdrawn."""
    company, _ = register(client, "company")
    task_id = create_task(client, company)
    students = [register(client, "student")[0] for _ in range(3)]
    applications = [apply(client, s, task_id) for s in students]
    assert withdraw(client, students[2], applications[2]).status_code == 200
    return company, task_id, students, applications


@pytest.fixture
def started_task(client, open_task):
    """The same task after the company accepted the first application."""
    company, task_id, students, applications = open_task
    assert set_status(client, company, applications[0], "accepted").status_code == 200
    assert task_status(client, task_id) == "in_progress"
    return open_task


# --- PATCH /tasks/{id} must not change status -------------------------------

@pytest.mark.parametrize("new_status", ["in_progress", "completed", "cancelled", "open"])
def test_patch_task_rejects_status_field(client, open_task, new_status):
    company, task_id, _, _ = open_task
    response = client.patch(f"/api/v1/tasks/{task_id}", headers=company, json={"status": new_status})
    assert response.status_code == 422, response.text
    assert task_status(client, task_id) == "open"


def test_patch_task_cannot_reopen_started_task(client, started_task):
    company, task_id, _, _ = started_task
    response = client.patch(f"/api/v1/tasks/{task_id}", headers=company, json={"status": "open"})
    assert response.status_code == 422
    assert task_status(client, task_id) == "in_progress"


def test_patch_task_still_updates_fields_sent_by_edit_page(client, open_task):
    # The exact field set frontend/src/pages/EditTask.tsx sends.
    company, task_id, _, _ = open_task
    payload = {
        "title": "Updated title",
        "description": "An updated description that is long enough.",
        "category": "development",
        "skills_required": "Python, FastAPI",
        "budget_usd": 250,
        "estimated_days": 9,
    }
    response = client.patch(f"/api/v1/tasks/{task_id}", headers=company, json=payload)
    assert response.status_code == 200, response.text
    body = response.json()
    assert {key: body[key] for key in payload} == payload
    assert body["status"] == "open"


# --- cancel -----------------------------------------------------------------

def test_cancel_open_task_rejects_pending_applications(client, open_task):
    company, task_id, _, (a, b, c) = open_task
    response = cancel(client, company, task_id)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "cancelled"
    assert statuses(task_id) == {
        a: ApplicationStatus.rejected,
        b: ApplicationStatus.rejected,
        c: ApplicationStatus.withdrawn,
    }


def test_cancel_started_task_keeps_accepted_application(client, started_task):
    company, task_id, _, (a, b, c) = started_task
    assert cancel(client, company, task_id).json()["status"] == "cancelled"
    assert statuses(task_id) == {
        a: ApplicationStatus.accepted,
        b: ApplicationStatus.rejected,
        c: ApplicationStatus.withdrawn,
    }


def test_admin_can_cancel(client, open_task):
    _, task_id, _, _ = open_task
    admin, _ = register(client, "admin")
    assert cancel(client, admin, task_id).status_code == 200


def test_cannot_accept_after_cancel(client, open_task):
    company, task_id, _, (a, _, _) = open_task
    assert cancel(client, company, task_id).status_code == 200
    assert set_status(client, company, a, "accepted").status_code == 409


# --- complete ---------------------------------------------------------------

def test_complete_started_task(client, started_task):
    company, task_id, _, (a, _, _) = started_task
    response = complete(client, company, task_id)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "completed"
    assert statuses(task_id)[a] == ApplicationStatus.accepted


def test_admin_can_complete(client, started_task):
    _, task_id, _, _ = started_task
    admin, _ = register(client, "admin")
    assert complete(client, admin, task_id).status_code == 200


def test_cannot_complete_open_task(client, open_task):
    company, task_id, _, _ = open_task
    response = complete(client, company, task_id)
    assert response.status_code == 409
    assert task_status(client, task_id) == "open"


@pytest.mark.parametrize("finish", ["complete", "cancel"])
@pytest.mark.parametrize("action", [complete, cancel])
def test_terminal_tasks_cannot_change(client, started_task, finish, action):
    company, task_id, _, _ = started_task
    assert (complete if finish == "complete" else cancel)(client, company, task_id).status_code == 200
    response = action(client, company, task_id)
    assert response.status_code == 409
    assert "yakuniy holatda" in response.json()["detail"]


# --- permissions and errors -------------------------------------------------

@pytest.mark.parametrize("action", [complete, cancel])
def test_only_owner_or_admin(client, started_task, action):
    _, task_id, students, _ = started_task
    other_company, _ = register(client, "company")
    for headers in (students[0], other_company):
        response = action(client, headers, task_id)
        assert response.status_code == 403
    assert task_status(client, task_id) == "in_progress"


@pytest.mark.parametrize("action", [complete, cancel])
def test_requires_login(client, open_task, action):
    _, task_id, _, _ = open_task
    assert action(client, {}, task_id).status_code == 401


@pytest.mark.parametrize("action", [complete, cancel])
def test_unknown_task_is_404(client, action):
    company, _ = register(client, "company")
    assert action(client, company, 999_999).status_code == 404


# --- DELETE /tasks/{id} -----------------------------------------------------

def delete_task(client, headers, task_id):
    return client.delete(f"/api/v1/tasks/{task_id}", headers=headers)


def test_delete_open_task(client, open_task):
    company, task_id, _, _ = open_task
    assert delete_task(client, company, task_id).status_code == 204
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 404
    assert statuses(task_id) == {}


def test_delete_task_cancelled_before_start(client, open_task):
    company, task_id, _, _ = open_task
    assert cancel(client, company, task_id).status_code == 200
    assert delete_task(client, company, task_id).status_code == 204


@pytest.mark.parametrize("finish", [None, "complete", "cancel"])
@pytest.mark.parametrize("role", ["owner", "admin"])
def test_cannot_delete_task_with_accepted_application(client, started_task, finish, role):
    """in_progress, completed, and cancelled-after-start tasks keep their
    accepted application: deleting would CASCADE it away."""
    company, task_id, _, (a, _, _) = started_task
    if finish:
        assert (complete if finish == "complete" else cancel)(client, company, task_id).status_code == 200
    headers = company if role == "owner" else register(client, "admin")[0]

    response = delete_task(client, headers, task_id)

    assert response.status_code == 409, response.text
    assert "qabul qilingan ariza" in response.json()["detail"]
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 200
    assert statuses(task_id)[a] == ApplicationStatus.accepted


def test_delete_permissions(client, open_task):
    _, task_id, students, _ = open_task
    other_company, _ = register(client, "company")
    for headers in (students[0], other_company):
        assert delete_task(client, headers, task_id).status_code == 403
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 200


def test_delete_unknown_task_is_404(client):
    company, _ = register(client, "company")
    assert delete_task(client, company, 999_999).status_code == 404
