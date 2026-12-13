"""Configure an isolated test database before importing the application.

By default this is a throwaway SQLite file. CI also runs the whole suite on
a real PostgreSQL (the production database) by setting TEST_POSTGRES_URL to
a disposable database whose name contains "test"; its public schema is
wiped first, so never point it at a database you care about.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit

POSTGRES_URL = os.environ.get("TEST_POSTGRES_URL", "").strip()
if POSTGRES_URL:
    database_name = urlsplit(POSTGRES_URL).path.lstrip("/")
    if "test" not in database_name:
        raise RuntimeError(
            "TEST_POSTGRES_URL must name a disposable database with 'test' in its name; "
            "its public schema is dropped before the tests run."
        )

# Set these before app.main is imported, so integration tests never touch a
# real database.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = POSTGRES_URL or "sqlite:///./uniwork_test.db"
os.environ["SECRET_KEY"] = "test-only-secret-key-not-for-production"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "10"
# Uploaded documents stay in memory during tests.
os.environ["STORAGE_BACKEND"] = "memory"

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402

# Reset the disposable test database for each pytest process and build the
# schema the same way production does: through the Alembic migrations
# (migrations/env.py takes the URL from settings, i.e. DATABASE_URL above).
if POSTGRES_URL:
    from sqlalchemy import create_engine, text  # noqa: E402

    from app.core.config import normalize_database_url  # noqa: E402

    reset_engine = create_engine(normalize_database_url(POSTGRES_URL))
    with reset_engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    reset_engine.dispose()
else:
    test_db = Path("uniwork_test.db")
    if test_db.exists():
        test_db.unlink()
command.upgrade(Config(str(Path(__file__).resolve().parent.parent / "alembic.ini")), "head")


import pytest  # noqa: E402


@pytest.fixture
def client():
    """HTTP client for the app, bound to the SQLite test database above."""
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
