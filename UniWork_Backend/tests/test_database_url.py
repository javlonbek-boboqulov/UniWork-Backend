"""Hosted PostgreSQL URLs are pointed at the installed psycopg (v3) driver."""
import pytest

from app.core.config import normalize_database_url


@pytest.mark.parametrize(
    "url, expected",
    [
        ("postgresql://u:p@host/db?sslmode=require", "postgresql+psycopg://u:p@host/db?sslmode=require"),
        ("postgres://u:p@host:5432/db", "postgresql+psycopg://u:p@host:5432/db"),
        # Already explicit: unchanged.
        ("postgresql+psycopg://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
        ("postgresql+psycopg2://u:p@host/db", "postgresql+psycopg2://u:p@host/db"),
        # Other databases: unchanged.
        ("mysql+pymysql://u:p@127.0.0.1:3306/uniwork_db", "mysql+pymysql://u:p@127.0.0.1:3306/uniwork_db"),
        ("sqlite:///./uniwork_dev.db", "sqlite:///./uniwork_dev.db"),
    ],
)
def test_normalize_database_url(url, expected):
    assert normalize_database_url(url) == expected
