"""After acceptance the two sides of an application see each other's email.

The rule lives in app.services.contacts. The unit tests below cover it with
plain objects; the API tests check that every endpoint returning an
application uses it, and that nobody outside the deal ever gets an email.
"""
from types import SimpleNamespace

import pytest

from app.models.application import ApplicationStatus
from app.services.contacts import contact_email_for
from tests.api_helpers import apply, create_task, register, set_status

COMPANY_ID, STUDENT_ID, OTHER_ID = 1, 2, 3


def fake_application(status: ApplicationStatus):
    company = SimpleNamespace(id=COMPANY_ID, email="company@example.com")
    student = SimpleNamespace(id=STUDENT_ID, email="student@example.com")
    task = SimpleNamespace(company_id=COMPANY_ID, company=company)
    return SimpleNamespace(status=status, task=task, student=student, student_id=STUDENT_ID)


def viewer(user_id: int):
    return SimpleNamespace(id=user_id)


# ---------- the rule ----------

def test_accepted_company_sees_student_email():
    app = fake_application(ApplicationStatus.accepted)
    assert contact_email_for(app, viewer(COMPANY_ID)) == "student@example.com"


def test_accepted_student_sees_company_email():
    app = fake_application(ApplicationStatus.accepted)
    assert contact_email_for(app, viewer(STUDENT_ID)) == "company@example.com"


@pytest.mark.parametrize(
    "status", [ApplicationStatus.pending, ApplicationStatus.rejected, ApplicationStatus.withdrawn]
)
@pytest.mark.parametrize("user_id", [COMPANY_ID, STUDENT_ID])
def test_no_email_before_or_without_acceptance(status, user_id):
    assert contact_email_for(fake_application(status), viewer(user_id)) is None


def test_outsider_never_sees_an_email():
    # Another company, another student or an admin: not a party to the deal.
    app = fake_application(ApplicationStatus.accepted)
    assert contact_email_for(app, viewer(OTHER_ID)) is None


# ---------- through the API ----------

def _student(client):
    headers, email = register(client, "student")
    return headers, email


def _accepted_deal(client):
    company_headers, company_email = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, student_email = _student(client)
    application_id = apply(client, student_headers, task_id)
    response = set_status(client, company_headers, application_id, "accepted")
    assert response.status_code == 200, response.text
    return SimpleNamespace(
        company_headers=company_headers, company_email=company_email,
        student_headers=student_headers, student_email=student_email,
        task_id=task_id, application_id=application_id, accept_response=response.json(),
    )


def test_accept_response_gives_the_company_the_student_email(client):
    deal = _accepted_deal(client)
    assert deal.accept_response["contact_email"] == deal.student_email


def test_company_list_shows_email_only_for_the_accepted_student(client):
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    winner_headers, winner_email = _student(client)
    loser_headers, loser_email = _student(client)
    winner_app = apply(client, winner_headers, task_id)
    apply(client, loser_headers, task_id)
    assert set_status(client, company_headers, winner_app, "accepted").status_code == 200

    response = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers)

    assert response.status_code == 200, response.text
    by_email = {item["contact_email"]: item["status"] for item in response.json()}
    assert by_email == {winner_email: "accepted", None: "rejected"}
    # The auto-rejected applicant's email is nowhere in the response.
    assert loser_email not in response.text


def test_accepted_student_sees_company_email_in_my_applications(client):
    deal = _accepted_deal(client)

    [item] = client.get("/api/v1/applications/mine", headers=deal.student_headers).json()

    assert item["status"] == "accepted"
    assert item["contact_email"] == deal.company_email


def test_pending_applications_carry_no_email(client):
    company_headers, company_email = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, student_email = _student(client)
    apply(client, student_headers, task_id)

    company_view = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers)
    student_view = client.get("/api/v1/applications/mine", headers=student_headers)

    assert [item["contact_email"] for item in company_view.json()] == [None]
    assert [item["contact_email"] for item in student_view.json()] == [None]
    assert student_email not in company_view.text
    assert company_email not in student_view.text


def test_other_company_cannot_read_the_accepted_contacts(client):
    deal = _accepted_deal(client)
    other_company, _ = register(client, "company")

    response = client.get(f"/api/v1/applications/tasks/{deal.task_id}", headers=other_company)

    assert response.status_code == 403
    assert deal.student_email not in response.text


def test_admin_list_carries_no_email(client):
    # An admin may read the list (moderation) but is not a party to the deal.
    deal = _accepted_deal(client)
    admin_headers, _ = register(client, "admin")

    response = client.get(f"/api/v1/applications/tasks/{deal.task_id}", headers=admin_headers)

    assert response.status_code == 200, response.text
    assert [item["contact_email"] for item in response.json()] == [None]
    assert deal.student_email not in response.text
