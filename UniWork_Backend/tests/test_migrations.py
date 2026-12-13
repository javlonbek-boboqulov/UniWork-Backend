"""Alembic migrations must build the full schema on an empty database and match the models."""
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect

from app.core.config import settings
from app.db.session import Base
import app.db.base  # noqa: F401 — register all models on Base.metadata

APP_TABLES = {
    "users", "tasks", "task_applications", "login_attempts", "company_verifications",
    "company_registry_entries",
}
ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def alembic_config() -> Config:
    return Config(str(ALEMBIC_INI))


@pytest.fixture
def empty_db_url(tmp_path, monkeypatch):
    """Point migrations/env.py at a fresh, empty SQLite file for one test."""
    url = f"sqlite:///{(tmp_path / 'migrations.db').as_posix()}"
    monkeypatch.setattr(settings, "database_url", url)
    return url


def table_names(url: str) -> set[str]:
    engine = create_engine(url)
    try:
        return set(inspect(engine).get_table_names())
    finally:
        engine.dispose()


def test_revision_chain_has_single_head_starting_at_initial():
    script = ScriptDirectory.from_config(alembic_config())
    assert script.get_heads() == ["0008_company_registry_entries"]
    assert script.get_bases() == ["0001_initial"]


def test_upgrade_head_on_empty_database_creates_all_tables(empty_db_url):
    assert table_names(empty_db_url) == set()

    command.upgrade(alembic_config(), "head")

    assert table_names(empty_db_url) == APP_TABLES | {"alembic_version"}


def test_migrated_schema_matches_models(empty_db_url):
    command.upgrade(alembic_config(), "head")

    engine = create_engine(empty_db_url)
    try:
        with engine.connect() as connection:
            context = MigrationContext.configure(connection, opts={"compare_type": True})
            diff = compare_metadata(context, Base.metadata)
    finally:
        engine.dispose()

    assert diff == [], f"Models and migrations differ; add a migration: {diff}"


def test_app_startup_does_not_create_tables(monkeypatch):
    """The schema comes only from migrations; startup must never call create_all."""
    from fastapi.testclient import TestClient
    from sqlalchemy import MetaData

    from app.main import app

    calls = []
    monkeypatch.setattr(MetaData, "create_all", lambda *args, **kwargs: calls.append(args))

    with TestClient(app) as client:
        assert client.get("/").status_code == 200

    assert calls == []


def test_downgrade_base_removes_all_tables(empty_db_url):
    command.upgrade(alembic_config(), "head")
    command.downgrade(alembic_config(), "base")

    assert table_names(empty_db_url) - {"alembic_version"} == set()
