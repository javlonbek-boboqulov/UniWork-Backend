"""GET /tasks/mine carries each task's application counts, without N+1."""
from tests.api_helpers import apply, create_task, register, set_status
from tests.test_task_applications_list import count_queries


def test_my_tasks_count_all_and_pending_applications(client):
    company_headers, _ = register(client, "company")
    busy_task = create_task(client, company_headers)
    quiet_task = create_task(client, company_headers)

    first_headers, _ = register(client, "student")
    second_headers, _ = register(client, "student")
    apply(client, first_headers, busy_task)
    rejected_id = apply(client, second_headers, busy_task)
    set_status(client, company_headers, rejected_id, "rejected")

    response = client.get("/api/v1/tasks/mine", headers=company_headers)

    assert response.status_code == 200, response.text
    counts = {t["id"]: (t["applications_count"], t["pending_applications"]) for t in response.json()}
    assert counts == {busy_task: (2, 1), quiet_task: (0, 0)}


def test_my_tasks_counts_do_not_add_a_query_per_task(client):
    one_headers, _ = register(client, "company")
    three_headers, _ = register(client, "company")
    student_headers, _ = register(client, "student")
    apply(client, student_headers, create_task(client, one_headers))
    for _ in range(3):
        apply(client, student_headers, create_task(client, three_headers))

    with count_queries() as one_task:
        client.get("/api/v1/tasks/mine", headers=one_headers)
    with count_queries() as three_tasks:
        client.get("/api/v1/tasks/mine", headers=three_headers)

    assert len(three_tasks) == len(one_task)


def test_my_tasks_is_for_companies_only(client):
    student_headers, _ = register(client, "student")

    response = client.get("/api/v1/tasks/mine", headers=student_headers)

    assert response.status_code == 403
