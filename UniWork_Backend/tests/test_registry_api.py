"""Admin: importing the company register and seeing it next to a company's
verification request. The register never approves anyone by itself."""
from uuid import uuid4

import pytest

from tests.api_helpers import register
from tests.test_company_verification import pending_company, submit

IMPORT = "/api/v1/users/admin/registry/import"
LOOKUP = "/api/v1/users/admin/registry"
SUMMARY = "/api/v1/users/admin/registry/summary"
HEADER = "stir,legal_name,registered_on,status,director_name,legal_address\n"


def unique_stir() -> str:
    # The test database is shared within a run: keep STIRs apart per test.
    return f"8{uuid4().int % 10**8:08d}"


def upload(client, headers, text: str, filename: str = "reyestr.csv"):
    return client.post(IMPORT, headers=headers, files={"file": (filename, text.encode("utf-8"), "text/csv")})


@pytest.fixture
def admin(client):
    headers, _ = register(client, "admin")
    return headers


def test_import_adds_then_updates_by_stir(client, admin):
    stir_a, stir_b = unique_stir(), unique_stir()
    first = HEADER + (
        f'{stir_a},"""Birinchi"" MChJ",2020-01-01,active,Ali Valiyev,Toshkent sh.\n'
        f"{stir_b},Ikkinchi XK,2021-02-02,inactive,Vali Aliyev,\n"
    )
    response = upload(client, admin, first, "birinchi.csv")

    assert response.status_code == 200, response.text
    assert response.json() == {"added": 2, "updated": 0, "problems": [], "problems_total": 0, "source": "birinchi.csv"}

    second = HEADER + f"{stir_a},Birinchi MChJ,2020-01-01,liquidated,Ali Valiyev,Toshkent sh.\n"
    response = upload(client, admin, second, "ikkinchi.csv")

    assert response.json()["added"] == 0
    assert response.json()["updated"] == 1
    entry = client.get(LOOKUP, headers=admin, params={"stir": stir_a}).json()
    assert entry["status"] == "liquidated"
    assert entry["source"] == "ikkinchi.csv"
    # The row not in the second file stays as it was.
    assert client.get(LOOKUP, headers=admin, params={"stir": stir_b}).json()["status"] == "inactive"


def test_import_reports_bad_rows_and_keeps_the_good_ones(client, admin):
    good = unique_stir()
    text = HEADER + f"{good},Yaxshi MChJ,2020-01-01,active,Ali Valiyev,\n" + "123,Yomon,2020-01-01,active,Ali Valiyev,\n"
    body = upload(client, admin, text).json()

    assert body["added"] == 1
    assert body["problems_total"] == 1
    assert body["problems"][0]["line"] == 3
    assert "STIR" in body["problems"][0]["reason"]


def test_import_lists_only_the_first_50_problems(client, admin):
    text = HEADER + "".join("1,Yomon,2020-01-01,active,Ali Valiyev,\n" for _ in range(60))
    body = upload(client, admin, text).json()

    assert body["problems_total"] == 60
    assert len(body["problems"]) == 50


def test_a_file_with_a_missing_column_is_refused(client, admin):
    response = upload(client, admin, "stir,legal_name\n999000111,Sinov\n")

    assert response.status_code == 422
    assert "registered_on" in response.json()["detail"]


def test_a_file_over_10_mb_is_refused(client, admin):
    response = client.post(IMPORT, headers=admin, files={"file": ("katta.csv", b"a" * (10 * 1024 * 1024 + 1), "text/csv")})

    assert response.status_code == 413


def test_source_name_keeps_only_the_file_name(client, admin):
    text = HEADER + f"{unique_stir()},Sinov MChJ,2020-01-01,active,Ali Valiyev,\n"

    assert upload(client, admin, text, "C:\\fake\\path\\reyestr-2026.csv").json()["source"] == "reyestr-2026.csv"


def test_lookup_and_summary(client, admin):
    stir = unique_stir()
    upload(client, admin, HEADER + f"{stir},Qidiruv MChJ,2019-09-09,active,Ali Valiyev,\n", "oxirgi.csv")

    assert client.get(LOOKUP, headers=admin, params={"stir": stir}).json()["legal_name"] == "Qidiruv MChJ"
    assert client.get(LOOKUP, headers=admin, params={"stir": "000000000"}).status_code == 404
    assert client.get(LOOKUP, headers=admin, params={"stir": "12ab"}).status_code == 422

    summary = client.get(SUMMARY, headers=admin).json()
    assert summary["count"] >= 1
    assert summary["last_source"] == "oxirgi.csv"
    assert summary["last_imported_at"]


@pytest.mark.parametrize("role", ["student", "company"])
def test_only_admins_reach_the_register(client, role):
    headers, _ = register(client, role)

    assert upload(client, headers, HEADER).status_code == 403
    assert client.get(LOOKUP, headers=headers, params={"stir": "999000111"}).status_code == 403
    assert client.get(SUMMARY, headers=headers).status_code == 403


# ---------- registry_check on the admin's verification view ----------

def verification_with(client, admin, *, register_row: str | None, form_changes: dict | None = None):
    stir = unique_stir()
    if register_row is not None:
        upload(client, admin, HEADER + register_row.format(stir=stir))
    company, company_id = pending_company(client)
    form = {
        "legal_name": '"Javlon Test" MChJ',
        "stir": stir,
        "registered_on": "2023-05-10",
        "legal_address": "Toshkent sh., Yunusobod tumani, Amir Temur ko'chasi 1",
        "director_name": "Javlonbek Boboqulov",
        "phone": "+998901234567",
        **(form_changes or {}),
    }
    assert submit(client, company, form=form).status_code == 200
    response = client.get(f"/api/v1/users/admin/companies/{company_id}/verification", headers=admin)
    assert response.status_code == 200, response.text
    return response.json(), company


REGISTER_ROW = "{stir},Javlon Test mas'uliyati cheklangan jamiyati,2023-05-10,active,Javlonbek Boboqulov,\"Toshkent sh., Yunusobod tumani\"\n"


def test_verification_matches_the_register(client, admin):
    body, _ = verification_with(client, admin, register_row=REGISTER_ROW)
    check = body["registry_check"]

    assert check["overall"] == "match"
    assert set(check["fields"].values()) == {"match"}
    assert check["entry"]["legal_name"] == "Javlon Test mas'uliyati cheklangan jamiyati"
    assert body["status"] == "pending"  # the register never approves by itself


def test_verification_with_another_director_is_partial(client, admin):
    body, _ = verification_with(client, admin, register_row=REGISTER_ROW, form_changes={"director_name": "Aziz Karimov"})
    check = body["registry_check"]

    assert check["overall"] == "partial"
    assert check["fields"]["director_name"] == "mismatch"


def test_verification_of_a_liquidated_company_is_partial(client, admin):
    body, _ = verification_with(client, admin, register_row=REGISTER_ROW.replace(",active,", ",liquidated,"))

    assert body["registry_check"]["overall"] == "partial"
    assert body["registry_check"]["fields"]["status"] == "mismatch"


def test_verification_not_in_the_register(client, admin):
    body, _ = verification_with(client, admin, register_row=None)

    assert body["registry_check"] == {
        "overall": "not_found",
        "fields": {name: "missing" for name in ("legal_name", "registered_on", "director_name", "status", "legal_address")},
        "entry": None,
    }


def test_the_company_does_not_see_the_register_check(client, admin):
    _, company = verification_with(client, admin, register_row=REGISTER_ROW)

    own = client.get("/api/v1/companies/me/verification", headers=company).json()
    assert "registry_check" not in own
