"""Admin-issued temporary passwords for users who forgot theirs.

Passwords are stored only as hashes, so the admin can never read one. The
admin issues a random one-time password instead; the user must replace it
before doing anything else.
"""
import pytest
from sqlalchemy import delete

from app.db.session import SessionLocal
from app.models.login_attempt import LoginAttempt
from tests.api_helpers import PASSWORD, register

NEW_PASSWORD = "MyOwnNewPassword2026!"


@pytest.fixture(autouse=True)
def clean_attempts():
    yield
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.commit()


def login(client, email, password):
    return client.post("/api/v1/auth/login", data={"username": email, "password": password})


def me(client, headers):
    return client.get("/api/v1/users/me", headers=headers)


def user_id(client, headers):
    return me(client, headers).json()["id"]


def reset(client, admin_headers, target_id):
    return client.post(f"/api/v1/users/admin/users/{target_id}/reset-password", headers=admin_headers)


def bearer(response):
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def admin(client):
    headers, _ = register(client, "admin")
    return headers


# ---------- the full flow ----------

def test_temporary_password_flow(client, admin):
    student_headers, email = register(client, "student")
    target = user_id(client, student_headers)

    response = reset(client, admin, target)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["user_id"] == target and body["email"] == email
    temporary = body["temporary_password"]
    assert len(temporary) >= 16
    assert response.headers["cache-control"] == "no-store"

    # The forgotten password no longer works; the temporary one does.
    assert login(client, email, PASSWORD).status_code == 401
    temp_headers = bearer(login(client, email, temporary))

    # Signed in, but locked until the password is changed.
    assert me(client, temp_headers).json()["must_change_password"] is True
    blocked = client.get("/api/v1/applications/mine", headers=temp_headers)
    assert blocked.status_code == 403
    assert "vaqtinchalik" in blocked.json()["detail"]
    assert client.patch("/api/v1/users/me", headers=temp_headers, json={"bio": "x"}).status_code == 403

    changed = client.post(
        "/api/v1/users/me/password",
        headers=temp_headers,
        json={"current_password": temporary, "new_password": NEW_PASSWORD},
    )
    own_headers = bearer(changed)

    assert me(client, own_headers).json()["must_change_password"] is False
    assert client.get("/api/v1/applications/mine", headers=own_headers).status_code == 200
    # The temporary password is gone for good.
    assert login(client, email, temporary).status_code == 401
    assert login(client, email, NEW_PASSWORD).status_code == 200


def test_reset_signs_the_user_out_everywhere(client, admin):
    student_headers, _ = register(client, "student")

    assert reset(client, admin, user_id(client, student_headers)).status_code == 200

    assert me(client, student_headers).status_code == 401


def test_each_reset_gives_a_new_password(client, admin):
    student_headers, _ = register(client, "student")
    target = user_id(client, student_headers)

    first = reset(client, admin, target).json()["temporary_password"]
    second = reset(client, admin, target).json()["temporary_password"]

    assert first != second


def test_users_do_not_get_the_flag_without_a_reset(client):
    headers, _ = register(client, "student")
    assert me(client, headers).json()["must_change_password"] is False


# ---------- who may reset whom ----------

@pytest.mark.parametrize("role", ["student", "company"])
def test_only_admins_can_reset(client, role):
    caller, _ = register(client, role)
    victim_headers, victim_email = register(client, "student")

    response = reset(client, caller, user_id(client, victim_headers))

    assert response.status_code == 403
    assert login(client, victim_email, PASSWORD).status_code == 200


def test_admin_cannot_reset_own_password_here(client, admin):
    response = reset(client, admin, user_id(client, admin))
    assert response.status_code == 400


def test_admin_cannot_take_over_another_admin(client, admin):
    other_admin, other_email = register(client, "admin")

    response = reset(client, admin, user_id(client, other_admin))

    assert response.status_code == 403
    assert login(client, other_email, PASSWORD).status_code == 200


def test_unknown_user_is_404(client, admin):
    assert reset(client, admin, 10_000_000).status_code == 404


# ---------- finding the user ----------

def test_admin_finds_users_by_part_of_the_email(client, admin):
    _, email = register(client, "student")
    part = email.split("@")[0][-8:].upper()  # case does not matter

    response = client.get("/api/v1/users/admin/users", headers=admin, params={"email": part})

    assert response.status_code == 200, response.text
    assert [item["email"] for item in response.json()] == [email]


def test_wildcards_in_the_search_are_literal(client, admin):
    # "%" would match every user if it were not escaped.
    response = client.get("/api/v1/users/admin/users", headers=admin, params={"email": "%%%"})
    assert response.status_code == 200
    assert response.json() == []


def test_non_admin_cannot_search_users(client):
    student, _ = register(client, "student")
    response = client.get("/api/v1/users/admin/users", headers=student, params={"email": "example"})
    assert response.status_code == 403
