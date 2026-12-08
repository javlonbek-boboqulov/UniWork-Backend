"""Configure an isolated SQLite database before importing the application."""
import os
from pathlib import Path

# Set these before app.main is imported, so integration tests never touch MySQL.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite:///./uniwork_test.db"
os.environ["SECRET_KEY"] = "test-only-secret-key-not-for-production"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "10"

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402

# Reset the disposable test database for each pytest process and build the
# schema the same way production does: through the Alembic migrations
# (migrations/env.py takes the URL from settings, i.e. DATABASE_URL above).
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
