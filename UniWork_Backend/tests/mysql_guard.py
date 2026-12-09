"""Decide whether the MySQL integration tests may run, and against what.

Kept apart from test_concurrency_mysql.py (which is marked "mysql") so the
rules can be unit tested in the normal SQLite run, without MySQL.
"""
import os
from collections.abc import Mapping
from pathlib import Path

import pytest
from dotenv import dotenv_values
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError

ROOT = Path(__file__).resolve().parent.parent
REQUIRED_DATABASE = "uniwork_test"


def resolve_test_mysql_url(
    environ: Mapping[str, str] = os.environ,
    dotenv_path: Path = ROOT / ".env",
) -> URL:
    """Return the MySQL test URL, or skip/fail the calling test.

    - Not configured: skip locally, but FAIL when CI=true. On CI a skip would
      leave the job green with none of the race tests run.
    - Configured for any database other than uniwork_test, or equal to
      DATABASE_URL: fail before connecting, so uniwork_db is never touched.
    Messages never include the password.
    """
    dotenv = dotenv_values(dotenv_path) if dotenv_path.exists() else {}

    def value(name: str) -> str | None:
        return environ.get(name) or dotenv.get(name)

    raw = value("TEST_MYSQL_URL")
    if not raw:
        if environ.get("CI", "").lower() == "true":
            pytest.fail(
                "TEST_MYSQL_URL is not set, but CI=true: on CI the MySQL tests "
                "must run, not be skipped. Configure TEST_MYSQL_URL in the workflow.",
                pytrace=False,
            )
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
    if raw == value("DATABASE_URL"):
        pytest.fail("Refusing to run: TEST_MYSQL_URL equals DATABASE_URL.", pytrace=False)
    return url
