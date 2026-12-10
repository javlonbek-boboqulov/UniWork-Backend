"""Login must run the password hash check even when the email is unknown.

Otherwise an unknown email is answered without the (slow) Argon2 check and
the response time reveals which emails have accounts. Timing itself is too
noisy to assert in CI, so the test checks that verify_password runs exactly
once, against a real Argon2 hash, for known and unknown emails alike.
"""
import pytest
from sqlalchemy import delete

from api_helpers import PASSWORD, register
from app.api.routes import auth
from app.core.security import dummy_password_hash, password_hash
from app.db.session import SessionLocal
from app.models.login_attempt import LoginAttempt


@pytest.fixture(autouse=True)
def clean_attempts():
    yield
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.commit()


@pytest.fixture
def verify_calls(monkeypatch):
    calls = []
    original = auth.verify_password

    def recording(plain, hashed):
        calls.append(hashed)
        return original(plain, hashed)

    monkeypatch.setattr(auth, "verify_password", recording)
    return calls


def login(client, email, password):
    return client.post("/api/v1/auth/login", data={"username": email, "password": password})


def test_unknown_email_still_verifies_a_hash(client, verify_calls):
    response = login(client, "no-such-user@example.com", "whatever-password")
    assert response.status_code == 401
    assert len(verify_calls) == 1
    # A real Argon2 hash, so the check costs as much as for a real account.
    assert verify_calls[0] == dummy_password_hash()
    assert verify_calls[0].startswith("$argon2")


def test_known_email_wrong_password_verifies_once(client, verify_calls):
    _, email = register(client, "student")
    verify_calls.clear()
    assert login(client, email, "wrong-password").status_code == 401
    assert len(verify_calls) == 1
    assert verify_calls[0] != dummy_password_hash()


def test_unknown_and_wrong_password_answers_are_identical(client):
    _, email = register(client, "student")
    unknown = login(client, "no-such-user@example.com", "wrong-password")
    known = login(client, email, "wrong-password")
    assert unknown.status_code == known.status_code == 401
    assert unknown.json() == known.json()
    assert unknown.headers.get("WWW-Authenticate") == known.headers.get("WWW-Authenticate")


def test_dummy_hash_never_matches_and_is_computed_once():
    assert dummy_password_hash() is dummy_password_hash()
    assert not password_hash.verify(PASSWORD, dummy_password_hash())
