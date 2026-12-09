"""PATCH /users/me: changing the email requires the current password.

frontend/src/pages/Profile.tsx sends the email on every save, changed or
not, so the password is required only when the email actually changes.
Wrong current passwords count towards the same failure limits as login.
"""
from uuid import uuid4

import pytest
from sqlalchemy import delete

from api_helpers import PASSWORD, register
from app.db.session import SessionLocal
from app.models.login_attempt import LoginAttempt


@pytest.fixture(autouse=True)
def clean_attempts():
    yield
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.commit()


@pytest.fixture
def user(client):
    headers, email = register(client, "student")
    return headers, email


def profile_save(client, headers, **fields):
    """The exact field set Profile.tsx sends, plus any extras."""
    me = client.get("/api/v1/users/me", headers=headers).json()
    body = {
        "full_name": me["full_name"],
        "email": me["email"],
        "bio": "Updated bio",
        "skills": "Python",
    }
    body.update(fields)
    return client.patch("/api/v1/users/me", headers=headers, json=body)


def fresh_email() -> str:
    return f"new-{uuid4().hex[:10]}@example.com"


def current_email(client, headers) -> str:
    return client.get("/api/v1/users/me", headers=headers).json()["email"]


# --- unchanged email: no password needed (Profile.tsx keeps working) ---------

def test_saving_profile_with_unchanged_email_needs_no_password(client, user):
    headers, email = user
    response = profile_save(client, headers)
    assert response.status_code == 200, response.text
    assert response.json()["bio"] == "Updated bio"


def test_same_email_in_other_case_counts_as_unchanged(client, user):
    headers, email = user
    response = profile_save(client, headers, email=f"  {email.upper()} ")
    assert response.status_code == 200, response.text
    assert response.json()["email"] == email


# --- changed email -------------------------------------------------------------

def test_changing_email_without_password_is_refused(client, user):
    headers, email = user
    response = profile_save(client, headers, email=fresh_email())
    assert response.status_code == 403, response.text
    assert response.json()["detail"] == "Email'ni o'zgartirish uchun joriy parolni kiriting."
    assert current_email(client, headers) == email


def test_changing_email_with_wrong_password_is_refused(client, user):
    headers, email = user
    response = profile_save(
        client, headers, email=fresh_email(), current_password="wrong-password"
    )
    assert response.status_code == 403, response.text
    assert response.json()["detail"] == "Joriy parol noto'g'ri."
    assert current_email(client, headers) == email


def test_changing_email_with_correct_password_works(client, user):
    headers, _ = user
    new_email = fresh_email()
    response = profile_save(client, headers, email=new_email, current_password=PASSWORD)
    assert response.status_code == 200, response.text
    assert response.json()["email"] == new_email
    assert "current_password" not in response.json()
    login = client.post("/api/v1/auth/login", data={"username": new_email, "password": PASSWORD})
    assert login.status_code == 200


def test_taken_email_is_only_reported_after_the_password_check(client, user):
    """Without the password nobody learns whether another account uses the email."""
    headers, _ = user
    _, other_email = register(client, "student")
    assert profile_save(client, headers, email=other_email).status_code == 403
    response = profile_save(client, headers, email=other_email, current_password=PASSWORD)
    assert response.status_code == 409


# --- wrong current passwords share the login failure limits ---------------------

def test_wrong_current_passwords_count_towards_login_limit(client, user):
    headers, email = user
    for _ in range(5):
        response = profile_save(
            client, headers, email=fresh_email(), current_password="wrong-password"
        )
        assert response.status_code == 403

    blocked = profile_save(client, headers, email=fresh_email(), current_password=PASSWORD)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0

    login = client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD})
    assert login.status_code == 429
    assert current_email(client, headers) == email
