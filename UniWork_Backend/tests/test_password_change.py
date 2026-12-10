"""POST /users/me/password and token invalidation through users.token_version."""
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from sqlalchemy import delete, select

from api_helpers import PASSWORD, register
from app.core.config import settings
from app.db.session import SessionLocal
from app.models.login_attempt import LoginAttempt
from app.models.user import User

NEW_PASSWORD = "AnotherStrongPass2026!"


@pytest.fixture(autouse=True)
def clean_attempts():
    yield
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.commit()


@pytest.fixture
def user(client):
    return register(client, "student")


def change_password(client, headers, current, new):
    return client.post(
        "/api/v1/users/me/password",
        headers=headers,
        json={"current_password": current, "new_password": new},
    )


def me(client, headers):
    return client.get("/api/v1/users/me", headers=headers)


def login(client, email, password):
    return client.post("/api/v1/auth/login", data={"username": email, "password": password})


def token_without_version(email: str) -> dict:
    """A token shaped like the ones issued before token_version existed."""
    with SessionLocal() as db:
        user_id = db.scalar(select(User.id).where(User.email == email))
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {"sub": str(user_id), "iat": now, "exp": now + timedelta(minutes=10)},
        settings.secret_key.get_secret_value(),
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


# --- the change itself -----------------------------------------------------------

def test_change_password_returns_new_token_and_revokes_old_ones(client, user):
    old_headers, email = user
    other_session = {"Authorization": login(client, email, PASSWORD).json()["access_token"]}
    other_session["Authorization"] = f"Bearer {other_session['Authorization']}"

    response = change_password(client, old_headers, PASSWORD, NEW_PASSWORD)
    assert response.status_code == 200, response.text
    new_headers = {"Authorization": f"Bearer {response.json()['access_token']}"}

    assert me(client, old_headers).status_code == 401
    assert me(client, other_session).status_code == 401  # every device, not just this one
    assert me(client, new_headers).status_code == 200


def test_login_uses_the_new_password(client, user):
    headers, email = user
    assert change_password(client, headers, PASSWORD, NEW_PASSWORD).status_code == 200
    assert login(client, email, PASSWORD).status_code == 401
    assert login(client, email, NEW_PASSWORD).status_code == 200


def test_other_users_tokens_are_unaffected(client, user):
    headers, _ = user
    other_headers, _ = register(client, "student")
    assert change_password(client, headers, PASSWORD, NEW_PASSWORD).status_code == 200
    assert me(client, other_headers).status_code == 200


# --- tokens issued before token_version (no "ver" claim) -------------------------

def test_tokens_without_version_keep_working_for_version_zero(client, user):
    _, email = user
    assert me(client, token_without_version(email)).status_code == 200


def test_tokens_without_version_stop_working_after_a_change(client, user):
    headers, email = user
    legacy = token_without_version(email)
    assert change_password(client, headers, PASSWORD, NEW_PASSWORD).status_code == 200
    assert me(client, legacy).status_code == 401


# --- refusals --------------------------------------------------------------------

def test_wrong_current_password_is_refused(client, user):
    headers, email = user
    response = change_password(client, headers, "wrong-password", NEW_PASSWORD)
    assert response.status_code == 403
    assert response.json()["detail"] == "Joriy parol noto'g'ri."
    assert me(client, headers).status_code == 200  # nothing revoked
    assert login(client, email, PASSWORD).status_code == 200


def test_new_password_must_differ(client, user):
    headers, _ = user
    response = change_password(client, headers, PASSWORD, PASSWORD)
    assert response.status_code == 400
    assert response.json()["detail"] == "Yangi parol joriy paroldan farq qilishi kerak."
    assert me(client, headers).status_code == 200


def test_wrong_current_passwords_share_the_login_limit(client, user):
    headers, email = user
    for _ in range(5):
        assert change_password(client, headers, "wrong-password", NEW_PASSWORD).status_code == 403
    response = change_password(client, headers, PASSWORD, NEW_PASSWORD)
    assert response.status_code == 429
    assert login(client, email, PASSWORD).status_code == 429


def test_requires_login(client):
    assert change_password(client, {}, PASSWORD, NEW_PASSWORD).status_code == 401


# --- same password rules as registration ------------------------------------------

@pytest.mark.parametrize(
    ("password", "valid"),
    [("x" * 7, False), ("x" * 8, True), ("x" * 128, True), ("x" * 129, False)],
)
def test_new_password_follows_registration_rules(client, password, valid):
    from uuid import uuid4

    registered = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Rules", "email": f"rules-{uuid4().hex[:10]}@example.com",
              "password": password, "role": "student"},
    )
    headers, _ = register(client, "student")
    changed = change_password(client, headers, PASSWORD, password)

    assert (registered.status_code == 201) is valid
    assert (changed.status_code == 200) is valid
    if not valid:
        assert registered.status_code == changed.status_code == 422
