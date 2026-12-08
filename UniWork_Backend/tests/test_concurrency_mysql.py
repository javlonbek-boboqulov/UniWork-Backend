"""Real race condition test for accepting applications, against MySQL.

SQLite ignores SELECT ... FOR UPDATE, so only a real MySQL database can show
that two concurrent accepts on the same task cannot both succeed.

Run with:  pytest -m mysql
Needs TEST_MYSQL_URL (environment or .env) pointing at the "uniwork_test"
database; see scripts/create_test_database.sql. Without it the test is
skipped. Any other database name stops the test before connecting.
"""
import os
import threading
import time
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from sqlalchemy import create_engine, delete, select
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.models.application import ApplicationStatus, TaskApplication
from app.models.task import Task, TaskStatus
from app.models.user import User, UserRole
from app.services import application_workflow
from app.services.application_workflow import TransitionConflict, change_application_status

pytestmark = pytest.mark.mysql

ROOT = Path(__file__).resolve().parent.parent
REQUIRED_DATABASE = "uniwork_test"
# Pause between reading the locked rows and checking the rules. It widens
# the race window so that, without row locks, both requests read "open /
# pending" before either writes. With locks the second request is blocked
# on FOR UPDATE and never sees the stale state.
WIDENED_DELAY_SECONDS = 0.3
THREAD_TIMEOUT_SECONDS = 30


def _env_value(name: str) -> str | None:
    return os.environ.get(name) or dotenv_values(ROOT / ".env").get(name)


@pytest.fixture(scope="module")
def mysql_url() -> URL:
    raw = _env_value("TEST_MYSQL_URL")
    if not raw:
        pytest.skip("TEST_MYSQL_URL is not set (environment or .env)")
    try:
        url = make_url(raw)
    except ArgumentError:
        # Do not echo the value: it contains the password.
        pytest.fail("TEST_MYSQL_URL is not a valid SQLAlchemy URL.", pytrace=False)

    safe = url.render_as_string(hide_password=True)
    if url.get_backend_name() != "mysql":
        pytest.fail(f"TEST_MYSQL_URL must be a MySQL URL, got {safe}.", pytrace=False)
    if url.database != REQUIRED_DATABASE:
        pytest.fail(
            f"Refusing to run: TEST_MYSQL_URL must use the '{REQUIRED_DATABASE}' "
            f"database, got '{url.database}' ({safe}).",
            pytrace=False,
        )
    if raw == _env_value("DATABASE_URL"):
        pytest.fail("Refusing to run: TEST_MYSQL_URL equals DATABASE_URL.", pytrace=False)
    return url


@pytest.fixture(scope="module")
def session_factory(mysql_url):
    # Point migrations/env.py at the test database, build the schema, then
    # restore the setting so other tests are unaffected.
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(settings, "database_url", mysql_url.render_as_string(hide_password=False))
        command.upgrade(Config(str(ROOT / "alembic.ini")), "head")

    engine = create_engine(mysql_url, pool_pre_ping=True)
    try:
        # Same session settings as app.db.session.SessionLocal.
        yield sessionmaker(bind=engine, autoflush=False, autocommit=False)
    finally:
        engine.dispose()


@pytest.fixture
def scenario(session_factory):
    """One open task, two students, two pending applications. Removed afterwards."""
    tag = uuid4().hex[:10]
    with session_factory() as db:
        company = User(
            full_name="Race company", email=f"race-company-{tag}@example.com",
            password_hash="not-a-real-hash", role=UserRole.company, company_status="approved",
        )
        students = [
            User(
                full_name=f"Race student {i}", email=f"race-student{i}-{tag}@example.com",
                password_hash="not-a-real-hash", role=UserRole.student,
            )
            for i in range(2)
        ]
        db.add_all([company, *students])
        db.flush()
        task = Task(
            company_id=company.id, title="Race condition task",
            description="Two accepts arrive at the same time.", budget_usd=100,
        )
        db.add(task)
        db.flush()
        applications = [TaskApplication(task_id=task.id, student_id=s.id) for s in students]
        db.add_all(applications)
        db.commit()
        ids = {
            "owner": company.id,
            "users": [company.id, *(s.id for s in students)],
            "task": task.id,
            "applications": [a.id for a in applications],
        }
    try:
        yield ids
    finally:
        with session_factory() as db:
            db.execute(delete(TaskApplication).where(TaskApplication.task_id == ids["task"]))
            db.execute(delete(Task).where(Task.id == ids["task"]))
            db.execute(delete(User).where(User.id.in_(ids["users"])))
            db.commit()


def accept_concurrently(session_factory, application_ids, owner_id) -> dict[int, str]:
    """Accept each application in its own thread and session, released together."""
    barrier = threading.Barrier(len(application_ids), timeout=10)
    results: dict[int, str] = {}

    def worker(application_id: int) -> None:
        with session_factory() as db:
            try:
                owner = db.get(User, owner_id)
                barrier.wait()
                change_application_status(db, application_id, ApplicationStatus.accepted, owner)
                results[application_id] = "ok"
            except TransitionConflict:
                results[application_id] = "conflict"
            except Exception as exc:  # deadlocks, lock timeouts, broken barrier...
                results[application_id] = f"error: {type(exc).__name__}: {str(exc)[:200]}"

    threads = [threading.Thread(target=worker, args=(app_id,)) for app_id in application_ids]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(THREAD_TIMEOUT_SECONDS)
    assert not any(thread.is_alive() for thread in threads), "a worker thread hung"
    return results


@pytest.mark.parametrize("mode", ["natural", "widened"])
def test_concurrent_accepts_only_one_wins(session_factory, scenario, monkeypatch, mode):
    if mode == "widened":
        original = application_workflow.check_transition

        def slow_check(*args, **kwargs):
            time.sleep(WIDENED_DELAY_SECONDS)
            return original(*args, **kwargs)

        monkeypatch.setattr(application_workflow, "check_transition", slow_check)

    results = accept_concurrently(session_factory, scenario["applications"], scenario["owner"])

    assert sorted(results.values()) == ["conflict", "ok"], results

    winner = next(app_id for app_id, outcome in results.items() if outcome == "ok")
    with session_factory() as db:
        task = db.get(Task, scenario["task"])
        assert task.status == TaskStatus.in_progress
        statuses = dict(
            db.execute(
                select(TaskApplication.id, TaskApplication.status)
                .where(TaskApplication.task_id == scenario["task"])
            ).all()
        )
    assert [app_id for app_id, s in statuses.items() if s == ApplicationStatus.accepted] == [winner]
    assert all(
        s == ApplicationStatus.rejected for app_id, s in statuses.items() if app_id != winner
    )


# --- Double apply: one student, one task, two simultaneous requests ---------

@pytest.fixture
def apply_scenario(session_factory):
    """One open task and one student with no application yet. Removed afterwards."""
    tag = uuid4().hex[:10]
    with session_factory() as db:
        company = User(
            full_name="Apply race company", email=f"apply-company-{tag}@example.com",
            password_hash="not-a-real-hash", role=UserRole.company, company_status="approved",
        )
        student = User(
            full_name="Apply race student", email=f"apply-student-{tag}@example.com",
            password_hash="not-a-real-hash", role=UserRole.student,
        )
        db.add_all([company, student])
        db.flush()
        task = Task(
            company_id=company.id, title="Double apply task",
            description="One student clicks apply twice.", budget_usd=100,
        )
        db.add(task)
        db.commit()
        ids = {"users": [company.id, student.id], "student": student.id, "task": task.id}
    try:
        yield ids
    finally:
        with session_factory() as db:
            db.execute(delete(TaskApplication).where(TaskApplication.task_id == ids["task"]))
            db.execute(delete(Task).where(Task.id == ids["task"]))
            db.execute(delete(User).where(User.id.in_(ids["users"])))
            db.commit()


@pytest.mark.parametrize("mode", ["natural", "widened"])
def test_concurrent_double_apply_one_201_one_409(session_factory, apply_scenario, monkeypatch, mode):
    from fastapi.testclient import TestClient
    from sqlalchemy import event

    from app.core.security import create_access_token
    from app.db.session import get_db
    from app.main import app

    def mysql_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setitem(app.dependency_overrides, get_db, mysql_db)

    def slow_insert(mapper, connection, target):
        # Between the duplicate check and the INSERT: both requests pass the
        # check before either has written its row.
        time.sleep(WIDENED_DELAY_SECONDS)

    if mode == "widened":
        event.listen(TaskApplication, "before_insert", slow_insert)

    headers = {"Authorization": f"Bearer {create_access_token(str(apply_scenario['student']))}"}
    url = f"/api/v1/applications/tasks/{apply_scenario['task']}"
    barrier = threading.Barrier(2, timeout=10)
    codes: list[int | str] = []

    def worker() -> None:
        try:
            client = TestClient(app, raise_server_exceptions=False)
            barrier.wait()
            codes.append(client.post(url, headers=headers, json={}).status_code)
        except Exception as exc:
            codes.append(f"error: {type(exc).__name__}: {str(exc)[:200]}")

    try:
        threads = [threading.Thread(target=worker) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(THREAD_TIMEOUT_SECONDS)
        assert not any(thread.is_alive() for thread in threads), "a worker thread hung"
    finally:
        if event.contains(TaskApplication, "before_insert", slow_insert):
            event.remove(TaskApplication, "before_insert", slow_insert)

    assert sorted(codes, key=str) == [201, 409], codes
    with session_factory() as db:
        rows = db.scalars(
            select(TaskApplication).where(TaskApplication.task_id == apply_scenario["task"])
        ).all()
    assert [row.student_id for row in rows] == [apply_scenario["student"]]
