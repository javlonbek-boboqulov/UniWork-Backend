"""SECRET_KEY and APP_ENV validation in app.core.config.Settings."""
import secrets
import warnings
from pathlib import Path

import pytest
from dotenv import dotenv_values
from pydantic import ValidationError

from app.core.config import DEFAULT_SECRET_KEY, Settings

ENV_EXAMPLE = Path(__file__).resolve().parent.parent / ".env.example"
STRONG_KEY = secrets.token_urlsafe(64)


def make_settings(**values) -> Settings:
    # _env_file=None keeps a developer's local .env out of the tests;
    # explicit values take precedence over the environment set in conftest.
    return Settings(_env_file=None, **values)


def assert_production_rejects(key: str, reason: str) -> None:
    with pytest.raises(ValidationError) as excinfo:
        make_settings(app_env="production", secret_key=key)
    message = str(excinfo.value)
    assert reason in message
    assert "secrets.token_urlsafe" in message  # tells the user how to fix it
    assert key not in message  # never echoes the key


def test_production_rejects_default_key():
    assert_production_rejects(DEFAULT_SECRET_KEY, "built-in default")


def test_production_rejects_current_placeholder():
    assert_production_rejects("replace-with-a-long-random-secret", "placeholder")


def test_production_rejects_old_long_placeholder():
    old = "replace-this-with-a-long-random-secret-before-running"
    assert len(old) >= 32  # would pass the length check on its own
    assert_production_rejects(old, "placeholder")


@pytest.mark.parametrize(
    "key",
    [
        "x" * 20 + "-CHANGE-ME-" + "y" * 20,
        "x" * 20 + "ChangeMe" + "y" * 20,
        "x" * 20 + "your-secret" + "y" * 20,
        "x" * 20 + "Example" + "y" * 20,
        "x" * 20 + "REPLACE" + "y" * 20,
    ],
)
def test_production_rejects_placeholder_patterns_case_insensitively(key):
    assert_production_rejects(key, "placeholder")


def test_production_rejects_short_key():
    assert_production_rejects(secrets.token_urlsafe(16)[:31], "shorter than 32")


def test_env_example_secret_key_is_rejected_in_production():
    example_key = dotenv_values(ENV_EXAMPLE)["SECRET_KEY"]
    assert example_key
    assert_production_rejects(example_key, "SECRET_KEY is unsafe")


def test_production_accepts_strong_key():
    with warnings.catch_warnings():
        warnings.simplefilter("error")
        settings = make_settings(app_env="production", secret_key=STRONG_KEY)
    assert settings.secret_key.get_secret_value() == STRONG_KEY
    assert STRONG_KEY not in repr(settings)


@pytest.mark.parametrize("app_env", ["prod", "Production", "PRODUCTION", "staging", ""])
def test_unknown_app_env_is_rejected(app_env):
    with pytest.raises(ValidationError) as excinfo:
        make_settings(app_env=app_env, secret_key=STRONG_KEY)
    message = str(excinfo.value)
    assert "app_env" in message
    assert STRONG_KEY not in message


@pytest.mark.parametrize("app_env", ["development", "test"])
@pytest.mark.parametrize(
    "key",
    [DEFAULT_SECRET_KEY, "replace-with-a-long-random-secret", "k3y-9QzW"],
)
def test_weak_key_only_warns_outside_production(app_env, key):
    with pytest.warns(UserWarning, match="SECRET_KEY is unsafe") as record:
        settings = make_settings(app_env=app_env, secret_key=key)
    assert settings.app_env == app_env
    assert all(key not in str(w.message) for w in record)
