"""A student applying twice at the same time must get 201 + 409, never 500.

The duplicate check in apply_to_task runs before the INSERT, so two
requests can both pass it (check-then-act race). This test reproduces that
deterministically on SQLite: just before our INSERT, a row for the same
(task, student) is committed from another connection, exactly as a
concurrent request would. The unique constraint then fires and the API must
answer 409, not crash with an IntegrityError (500).

The real two-thread version runs on MySQL in test_concurrency_mysql.py.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, func, insert, select

from api_helpers import create_task, register
from app.db.session import SessionLocal, engine
from app.main import app
from app.models.application import ApplicationStatus, TaskApplication
from app.models.user import User


@pytest.fixture
def raw_client():
    # Return 500 responses instead of re-raising server exceptions, so the
    # old behaviour shows up as a status code like a real client would see.
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


def user_id(email: str) -> int:
    with SessionLocal() as db:
        return db.scalar(select(User.id).where(User.email == email))


def count_applications(task_id: int, student_id: int) -> int:
    with SessionLocal() as db:
        return db.scalar(
            select(func.count()).select_from(TaskApplication).where(
                TaskApplication.task_id == task_id,
                TaskApplication.student_id == student_id,
            )
        )


def test_duplicate_insert_race_returns_409_not_500(raw_client):
    company, _ = register(raw_client, "company")
    task_id = create_task(raw_client, company)
    student, email = register(raw_client, "student")

    fired = []

    def concurrent_request_wins(mapper, connection, target):
        # Runs inside our flush, after the duplicate check passed. Fire once
        # (a flag, not event.remove: removing a listener while SQLAlchemy is
        # iterating its listeners raises "deque mutated during iteration").
        if fired:
            return
        fired.append(True)
        with engine.begin() as other:
            other.execute(
                insert(TaskApplication).values(
                    task_id=target.task_id,
                    student_id=target.student_id,
                    status=ApplicationStatus.pending,
                )
            )

    event.listen(TaskApplication, "before_insert", concurrent_request_wins)
    try:
        response = raw_client.post(f"/api/v1/applications/tasks/{task_id}", headers=student, json={})
    finally:
        event.remove(TaskApplication, "before_insert", concurrent_request_wins)

    assert fired, "the simulated concurrent request never ran"
    assert response.status_code == 409, response.text
    assert response.json()["detail"] == "Siz bu topshiriqqa allaqachon ariza bergansiz."
    assert count_applications(task_id, user_id(email)) == 1

    # The session was rolled back cleanly: the API keeps working.
    again = raw_client.post(f"/api/v1/applications/tasks/{task_id}", headers=student, json={})
    assert again.status_code == 409
