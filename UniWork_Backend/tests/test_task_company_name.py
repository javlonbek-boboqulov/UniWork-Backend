"""Task responses carry the posting company's name, loaded without N+1."""
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import User
from tests.api_helpers import apply, create_task, register
from tests.test_task_applications_list import count_queries


def company_name(email: str) -> str:
    with SessionLocal() as db:
        return db.scalar(select(User.full_name).where(User.email == email))


def test_task_detail_and_list_show_company_name(client):
    company_headers, company_email = register(client, "company")
    task_id = create_task(client, company_headers)
    name = company_name(company_email)

    detail = client.get(f"/api/v1/tasks/{task_id}")
    assert detail.status_code == 200, detail.text
    assert detail.json()["company_name"] == name

    listed = client.get("/api/v1/tasks/", params={"limit": 100}).json()
    assert {t["id"]: t["company_name"] for t in listed}[task_id] == name

    mine = client.get("/api/v1/tasks/mine", headers=company_headers).json()
    assert [t["company_name"] for t in mine] == [name]


def test_my_applications_show_company_name(client):
    company_headers, company_email = register(client, "company")
    student_headers, _ = register(client, "student")
    task_id = create_task(client, company_headers)
    apply(client, student_headers, task_id)

    response = client.get("/api/v1/applications/mine", headers=student_headers)

    assert response.status_code == 200, response.text
    [application] = response.json()
    assert application["task"]["company_name"] == company_name(company_email)


def test_company_name_does_not_add_a_query_per_row(client):
    few_headers, _ = register(client, "student")
    many_headers, _ = register(client, "student")
    for index in range(3):
        company_headers, _ = register(client, "company")
        task_id = create_task(client, company_headers)
        apply(client, many_headers, task_id)
        if index == 0:
            apply(client, few_headers, task_id)

    with count_queries() as one_company:
        client.get("/api/v1/tasks/", params={"limit": 1})
    with count_queries() as three_companies:
        client.get("/api/v1/tasks/", params={"limit": 3})
    assert len(three_companies) == len(one_company)

    with count_queries() as one_application:
        client.get("/api/v1/applications/mine", headers=few_headers)
    with count_queries() as three_applications:
        client.get("/api/v1/applications/mine", headers=many_headers)
    assert len(three_applications) == len(one_application)
