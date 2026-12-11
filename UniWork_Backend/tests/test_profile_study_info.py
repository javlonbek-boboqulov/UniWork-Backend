"""Optional university and study year on the student profile.

PATCH /users/me saves them, /users/me returns them, and the task owner sees
them in the applicant summary (still without the applicant's email).
"""
import pytest

from tests.api_helpers import apply, create_task, register

ME = "/api/v1/users/me"


def test_university_and_study_year_are_saved(client):
    headers, _ = register(client, "student")

    response = client.patch(ME, headers=headers, json={"university": "  TATU  ", "study_year": 3})

    assert response.status_code == 200, response.text
    assert response.json()["university"] == "TATU"
    assert response.json()["study_year"] == 3
    me = client.get(ME, headers=headers).json()
    assert (me["university"], me["study_year"]) == ("TATU", 3)


def test_fields_default_to_null_and_can_be_cleared(client):
    headers, _ = register(client, "student")
    me = client.get(ME, headers=headers).json()
    assert (me["university"], me["study_year"]) == (None, None)

    client.patch(ME, headers=headers, json={"university": "WIUT", "study_year": 5})
    response = client.patch(ME, headers=headers, json={"university": "   ", "study_year": None})

    assert response.status_code == 200, response.text
    assert (response.json()["university"], response.json()["study_year"]) == (None, None)


def test_other_fields_are_kept_when_only_study_info_changes(client):
    headers, _ = register(client, "student")
    client.patch(ME, headers=headers, json={"skills": "Python", "bio": "Salom"})

    response = client.patch(ME, headers=headers, json={"study_year": 2})

    assert response.status_code == 200, response.text
    assert (response.json()["skills"], response.json()["bio"]) == ("Python", "Salom")


@pytest.mark.parametrize("year", [0, 7, -1])
def test_study_year_out_of_range_is_rejected(client, year):
    headers, _ = register(client, "student")

    response = client.patch(ME, headers=headers, json={"study_year": year})

    assert response.status_code == 422
    assert client.get(ME, headers=headers).json()["study_year"] is None


def test_university_longer_than_120_is_rejected(client):
    headers, _ = register(client, "student")

    response = client.patch(ME, headers=headers, json={"university": "U" * 121})

    assert response.status_code == 422


def test_owner_sees_study_info_of_applicant(client):
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, student_email = register(client, "student")
    client.patch(ME, headers=student_headers, json={"university": "INHA", "study_year": 4})
    apply(client, student_headers, task_id)

    response = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers)

    assert response.status_code == 200, response.text
    [item] = response.json()
    assert item["student"]["university"] == "INHA"
    assert item["student"]["study_year"] == 4
    assert "email" not in item["student"]
    assert student_email not in response.text
