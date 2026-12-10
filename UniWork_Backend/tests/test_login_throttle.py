"""Login rate limiting: three keys (email+IP, email, IP), 429 + Retry-After,
no account-existence leak, an injectable clock."""
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from api_helpers import PASSWORD, register
from app.db.session import SessionLocal
from app.main import app
from app.models.login_attempt import LoginAttempt
from app.services import login_throttle
from app.services.login_throttle import TOO_MANY_ATTEMPTS, get_clock, retry_after_seconds

START = datetime(2030, 1, 1, 12, 0, 0)
WINDOW = timedelta(minutes=15)


class FakeClock:
    def __init__(self, now: datetime):
        self.now = now

    def __call__(self) -> datetime:
        return self.now

    def advance(self, **delta) -> None:
        self.now += timedelta(**delta)


def clear_attempts() -> None:
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.commit()


@pytest.fixture(autouse=True)
def clock():
    clear_attempts()
    fake = FakeClock(START)
    app.dependency_overrides[get_clock] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_clock, None)
    clear_attempts()


@pytest.fixture
def from_ip():
    """from_ip("10.0.0.5") -> a TestClient whose requests come from that IP."""
    clients = []

    def make(ip: str) -> TestClient:
        c = TestClient(app, client=(ip, 50000))
        clients.append(c)
        return c

    yield make
    for c in clients:
        c.close()


@pytest.fixture
def owner(client):
    _, email = register(client, "student")
    return email


def login(client: TestClient, email: str, password: str):
    return client.post("/api/v1/auth/login", data={"username": email, "password": password})


def fail(client: TestClient, email: str, times: int) -> None:
    for _ in range(times):
        assert login(client, email, "wrong-password").status_code == 401


def assert_throttled(response) -> None:
    assert response.status_code == 429, response.text
    assert response.json()["detail"] == TOO_MANY_ATTEMPTS
    assert int(response.headers["Retry-After"]) > 0


# --- email + IP --------------------------------------------------------------

def test_sixth_failure_from_same_ip_is_throttled(from_ip, owner):
    attacker = from_ip("10.0.0.66")
    fail(attacker, owner, 5)
    assert_throttled(login(attacker, owner, "wrong-password"))
    # Even the right password is refused while throttled: it is not checked.
    assert_throttled(login(attacker, owner, PASSWORD))


def test_stranger_cannot_lock_out_owner(from_ip, owner):
    """Account-lockout DoS: 5 failures from a foreign IP block only that IP."""
    fail(from_ip("10.0.0.66"), owner, 5)
    assert login(from_ip("192.168.1.10"), owner, PASSWORD).status_code == 200


# --- email across IPs ---------------------------------------------------------

def test_twenty_failures_across_ips_throttle_the_email(from_ip, owner):
    for i in range(4):
        fail(from_ip(f"10.0.1.{i}"), owner, 5)
    assert_throttled(login(from_ip("192.168.1.10"), owner, PASSWORD))


def test_owner_success_does_not_clear_failures_from_other_ips(from_ip, owner):
    for i in range(3):
        fail(from_ip(f"10.0.1.{i}"), owner, 5)
    home = from_ip("192.168.1.10")
    assert login(home, owner, PASSWORD).status_code == 200
    fail(from_ip("10.0.1.9"), owner, 5)  # 20 attacker failures in total
    assert_throttled(login(home, owner, PASSWORD))


# --- IP across emails (password spraying) --------------------------------------

def test_thirty_failures_from_one_ip_throttle_that_ip(from_ip, owner):
    sprayer = from_ip("10.0.2.1")
    for i in range(30):
        fail(sprayer, f"victim{i}@example.com", 1)
    assert_throttled(login(sprayer, owner, PASSWORD))
    # Other IPs are unaffected.
    assert login(from_ip("192.168.1.10"), owner, PASSWORD).status_code == 200


# --- no account-existence leak ---------------------------------------------------

def test_existing_and_unknown_email_are_throttled_identically(from_ip, owner):
    attacker = from_ip("10.0.0.66")
    unknown = "nobody-here@example.com"
    fail(attacker, owner, 5)
    fail(attacker, unknown, 5)
    known_response = login(attacker, owner, "wrong-password")
    unknown_response = login(attacker, unknown, "wrong-password")
    for response in (known_response, unknown_response):
        assert_throttled(response)
    assert known_response.json() == unknown_response.json()
    assert known_response.headers["Retry-After"] == unknown_response.headers["Retry-After"]


# --- window, Retry-After, reset ----------------------------------------------------

def test_retry_after_counts_down_and_window_expires(clock, from_ip, owner):
    attacker = from_ip("10.0.0.66")
    fail(attacker, owner, 5)  # all at START
    assert login(attacker, owner, "x").headers["Retry-After"] == str(15 * 60)

    clock.advance(minutes=10)
    assert login(attacker, owner, "x").headers["Retry-After"] == str(5 * 60)

    clock.advance(minutes=5, seconds=1)
    assert login(attacker, owner, PASSWORD).status_code == 200


def test_success_resets_own_failures(from_ip, owner):
    home = from_ip("192.168.1.10")
    fail(home, owner, 4)
    assert login(home, owner, PASSWORD).status_code == 200
    fail(home, owner, 4)  # would be 8 > 5 without the reset
    assert login(home, owner, PASSWORD).status_code == 200


def test_throttled_request_does_not_check_password(monkeypatch, from_ip, owner):
    attacker = from_ip("10.0.0.66")
    fail(attacker, owner, 5)
    calls = []
    from app.api.routes import auth

    original = auth.verify_password
    monkeypatch.setattr(auth, "verify_password", lambda *a: calls.append(a) or original(*a))
    assert_throttled(login(attacker, owner, PASSWORD))
    assert calls == []


def test_limits_come_from_settings(monkeypatch, from_ip, owner):
    from app.core.config import settings

    monkeypatch.setattr(settings, "login_max_failures_per_email_ip", 2)
    attacker = from_ip("10.0.0.66")
    fail(attacker, owner, 2)
    assert_throttled(login(attacker, owner, "wrong-password"))


# --- pure Retry-After calculation -------------------------------------------------

@pytest.mark.parametrize(
    ("offsets_min", "limit", "now_min", "expected"),
    [
        ([0, 1, 2], 5, 3, None),                 # under the limit
        ([0, 1, 2, 3, 4], 5, 5, 10 * 60),         # oldest (t=0) expires at 15
        ([4, 0, 3, 1, 2], 5, 5, 10 * 60),         # order does not matter
        ([0, 1, 2, 3, 4, 5], 5, 6, 10 * 60),      # overshoot: needs t=1 to expire
        ([0, 0, 0, 0, 0], 5, 15, 1),              # never below one second
    ],
)
def test_retry_after_seconds(offsets_min, limit, now_min, expected):
    failures = [START + timedelta(minutes=m) for m in offsets_min]
    now = START + timedelta(minutes=now_min)
    assert retry_after_seconds(failures, limit, now, WINDOW) == expected


def test_email_hash_is_normalized_and_not_plain():
    assert login_throttle.email_hash(" A@Example.com ") == login_throttle.email_hash("a@example.com")
    assert "example" not in login_throttle.email_hash("a@example.com")


def test_browser_can_read_retry_after_cross_origin(from_ip, owner):
    # The frontend runs on another origin (Vite on :5173). Browsers hide
    # response headers from JS unless CORS exposes them, so without
    # Access-Control-Expose-Headers the login page cannot show the wait time.
    origin = "http://127.0.0.1:5173"
    attacker = from_ip("10.9.9.9")
    for _ in range(5):
        response = attacker.post(
            "/api/v1/auth/login",
            data={"username": owner, "password": "wrong-password"},
            headers={"Origin": origin},
        )
        assert response.status_code == 401

    blocked = attacker.post(
        "/api/v1/auth/login",
        data={"username": owner, "password": "wrong-password"},
        headers={"Origin": origin},
    )

    assert blocked.status_code == 429
    assert blocked.headers["Access-Control-Allow-Origin"] == origin
    exposed = [h.strip().lower() for h in blocked.headers.get("Access-Control-Expose-Headers", "").split(",")]
    assert "retry-after" in exposed
