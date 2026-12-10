"""GET /stats/public: landing page totals, no authentication, counts only."""
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import base  # noqa: F401 — register every model on Base.metadata
from app.db.session import Base, get_db
from tests.api_helpers import apply, create_task, register, set_status

STATS_URL = "/api/v1/stats/public"
KEYS = {"open_tasks", "companies", "students", "completed_tasks"}


@pytest.fixture
def empty_db_client(client):
    """The same app, but every request uses a fresh, empty in-memory database."""
    from app.main import app

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    EmptySession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def empty_db():
        db = EmptySession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = empty_db
    try:
        yield client
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


def test_empty_database_gives_zeros(empty_db_client):
    response = empty_db_client.get(STATS_URL)

    assert response.status_code == 200, response.text
    assert response.json() == {key: 0 for key in KEYS}


def test_counts_follow_the_data_without_auth(client):
    before = client.get(STATS_URL).json()

    company_headers, _ = register(client, "company")
    student_headers, _ = register(client, "student")
    # A company still waiting for approval cannot post tasks: not counted.
    pending = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Pending company",
            "email": f"pending-{uuid4().hex[:10]}@example.com",
            "password": "StrongTestPass2026!",
            "role": "company",
        },
    )
    assert pending.status_code == 201, pending.text

    open_task = create_task(client, company_headers)
    done_task = create_task(client, company_headers)
    application_id = apply(client, student_headers, done_task)
    assert set_status(client, company_headers, application_id, "accepted").status_code == 200
    complete = client.post(f"/api/v1/tasks/{done_task}/complete", headers=company_headers)
    assert complete.status_code == 200, complete.text

    response = client.get(STATS_URL)

    assert response.status_code == 200, response.text
    after = response.json()
    assert set(after) == KEYS
    assert after["companies"] == before["companies"] + 1
    assert after["students"] == before["students"] + 1
    assert after["open_tasks"] == before["open_tasks"] + 1
    assert after["completed_tasks"] == before["completed_tasks"] + 1
    assert open_task != done_task


def test_response_has_no_personal_data(client):
    _, email = register(client, "student")

    body = client.get(STATS_URL).text

    assert email not in body
    assert "@" not in body
