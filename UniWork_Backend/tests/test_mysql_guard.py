"""Unit tests for tests/mysql_guard.py: when the MySQL tests run, skip or fail.

These run in the normal SQLite suite (no MySQL needed), so a CI misconfig
that would silently skip the race tests is caught on every run.
"""
import pytest

from mysql_guard import resolve_test_mysql_url

VALID = "mysql+pymysql://uniwork_test_user:S3cretPw-for-tests@127.0.0.1:3306/uniwork_test"


@pytest.fixture
def no_dotenv(tmp_path):
    return tmp_path / "missing.env"


def test_missing_url_skips_locally(no_dotenv):
    with pytest.raises(pytest.skip.Exception, match="TEST_MYSQL_URL is not set"):
        resolve_test_mysql_url(environ={}, dotenv_path=no_dotenv)


@pytest.mark.parametrize("ci", ["true", "TRUE", "True"])
def test_missing_url_fails_on_ci(no_dotenv, ci):
    with pytest.raises(pytest.fail.Exception, match="CI=true"):
        resolve_test_mysql_url(environ={"CI": ci}, dotenv_path=no_dotenv)


@pytest.mark.parametrize("ci", ["", "false", "0"])
def test_non_ci_values_still_skip(no_dotenv, ci):
    with pytest.raises(pytest.skip.Exception):
        resolve_test_mysql_url(environ={"CI": ci}, dotenv_path=no_dotenv)


@pytest.mark.parametrize("ci", [None, "true"])
def test_valid_url_is_returned(no_dotenv, ci):
    environ = {"TEST_MYSQL_URL": VALID}
    if ci:
        environ["CI"] = ci
    url = resolve_test_mysql_url(environ=environ, dotenv_path=no_dotenv)
    assert url.database == "uniwork_test"


def test_url_from_dotenv_file(tmp_path):
    dotenv = tmp_path / ".env"
    dotenv.write_text(f"TEST_MYSQL_URL={VALID}\n", encoding="utf-8")
    assert resolve_test_mysql_url(environ={}, dotenv_path=dotenv).database == "uniwork_test"


@pytest.mark.parametrize(
    "url",
    [
        "mysql+pymysql://u:S3cretPw-for-tests@127.0.0.1:3306/uniwork_db",
        "mysql+pymysql://u:S3cretPw-for-tests@127.0.0.1:3306/",
        "sqlite:///./uniwork_test",
    ],
)
def test_wrong_target_fails_even_locally_without_leaking_password(no_dotenv, url):
    with pytest.raises(pytest.fail.Exception) as excinfo:
        resolve_test_mysql_url(environ={"TEST_MYSQL_URL": url}, dotenv_path=no_dotenv)
    assert "S3cretPw-for-tests" not in str(excinfo.value)


def test_same_as_database_url_fails(no_dotenv):
    with pytest.raises(pytest.fail.Exception, match="equals DATABASE_URL"):
        resolve_test_mysql_url(
            environ={"TEST_MYSQL_URL": VALID, "DATABASE_URL": VALID}, dotenv_path=no_dotenv
        )
