"""GET /applications/tasks/{task_id}: the owner sees who applied.

Each application carries a short applicant summary (id, full_name, skills,
bio) so the company can decide, but never the applicant's email. The list
loads the applicants in the same query (joinedload), not one query each.
"""
from contextlib import contextmanager

from sqlalchemy import event

from app.db.session import engine
from tests.api_helpers import apply, create_task, register


def make_student(client, *, skills=None, bio=None):
    headers, email = register(client, "student")
    if skills is not None or bio is not None:
        profile = {k: v for k, v in {"skills": skills, "bio": bio}.items() if v is not None}
        response = client.patch("/api/v1/users/me", headers=headers, json=profile)
        assert response.status_code == 200, response.text
    student_id = client.get("/api/v1/users/me", headers=headers).json()["id"]
    return headers, email, student_id


@contextmanager
def count_queries():
    statements = []

    def before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", before_cursor_execute)
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", before_cursor_execute)


def test_owner_sees_applicant_summary(client):
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, _, student_id = make_student(
        client, skills="Python, FastAPI", bio="Third-year CS student."
    )
    application_id = apply(client, student_headers, task_id)

    response = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers)

    assert response.status_code == 200, response.text
    [item] = response.json()
    assert item["id"] == application_id
    assert item["student"] == {
        "id": student_id,
        "full_name": "Test student",
        "skills": "Python, FastAPI",
        "bio": "Third-year CS student.",
        "university": None,
        "study_year": None,
    }


def test_applicant_email_is_not_exposed(client):
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, student_email, _ = make_student(client)
    apply(client, student_headers, task_id)

    response = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers)

    assert response.status_code == 200, response.text
    [item] = response.json()
    assert "email" not in item["student"]
    assert student_email not in response.text


def test_empty_profile_fields_are_null(client):
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, _, _ = make_student(client)
    apply(client, student_headers, task_id)

    [item] = client.get(f"/api/v1/applications/tasks/{task_id}", headers=company_headers).json()

    assert item["student"]["skills"] is None
    assert item["student"]["bio"] is None


def test_my_applications_shape_is_unchanged(client):
    # The applicant summary is only for the task owner's list.
    company_headers, _ = register(client, "company")
    task_id = create_task(client, company_headers)
    student_headers, _, _ = make_student(client)
    apply(client, student_headers, task_id)

    [item] = client.get("/api/v1/applications/mine", headers=student_headers).json()

    assert "student" not in item


def test_listing_does_not_query_once_per_applicant(client):
    company_headers, _ = register(client, "company")
    one_task = create_task(client, company_headers)
    many_task = create_task(client, company_headers)

    apply(client, make_student(client)[0], one_task)
    for _ in range(4):
        apply(client, make_student(client)[0], many_task)

    url = "/api/v1/applications/tasks/{}"
    with count_queries() as one:
        assert len(client.get(url.format(one_task), headers=company_headers).json()) == 1
    with count_queries() as many:
        assert len(client.get(url.format(many_task), headers=company_headers).json()) == 4

    assert len(many) == len(one), (
        f"1 applicant: {len(one)} queries, 4 applicants: {len(many)} queries"
    )
