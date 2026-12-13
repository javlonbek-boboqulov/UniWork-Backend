"""The company register service: reading the CSV, normalising names and
comparing a company's papers with the register (no database)."""
from dataclasses import dataclass
from datetime import date

import pytest

from app.services.registry import (
    RegistryRow,
    compare,
    normalize_text,
    parse_registry_csv,
    same_company_name,
    same_person,
    split_company_name,
)

HEADER = "stir,legal_name,registered_on,status,director_name,legal_address\n"
GOOD = '999000111,"""Javlon Test"" MChJ",2023-05-10,active,Javlonbek Boboqulov,"Toshkent sh., Yunusobod tumani"\n'


def csv_bytes(*lines: str, header: str = HEADER, encoding: str = "utf-8") -> bytes:
    return (header + "".join(lines)).encode(encoding)


# ---------- parse_registry_csv ----------

def test_parses_a_valid_row():
    rows, problems = parse_registry_csv(csv_bytes(GOOD))

    assert problems == []
    assert rows == [
        RegistryRow(
            stir="999000111",
            legal_name='"Javlon Test" MChJ',
            registered_on=date(2023, 5, 10),
            status="active",
            director_name="Javlonbek Boboqulov",
            legal_address="Toshkent sh., Yunusobod tumani",
        )
    ]


def test_reads_a_file_with_a_byte_order_mark():
    rows, problems = parse_registry_csv(csv_bytes(GOOD, encoding="utf-8-sig"))

    assert problems == []
    assert [row.stir for row in rows] == ["999000111"]


def test_reads_semicolons_and_an_empty_optional_address():
    data = "stir;legal_name;registered_on;status;director_name;legal_address\n" \
           "999000222;Sinov XK;2021-01-02;ACTIVE;Ali Valiyev;\n"
    rows, problems = parse_registry_csv(data.encode())

    assert problems == []
    assert rows[0].status == "active"
    assert rows[0].legal_address is None


def test_address_column_may_be_left_out():
    header = "stir,legal_name,registered_on,status,director_name\n"
    rows, problems = parse_registry_csv(csv_bytes("999000333,Sinov AJ,2020-02-02,inactive,Vali Aliyev\n", header=header))

    assert problems == []
    assert rows[0].legal_address is None


@pytest.mark.parametrize(
    ("line", "reason"),
    [
        ("999000111,Sinov,10.05.2023,active,Ali Valiyev,\n", "registered_on"),
        ("999000111,Sinov,2023-02-30,active,Ali Valiyev,\n", "registered_on"),
        ("12345,Sinov,2023-05-10,active,Ali Valiyev,\n", "STIR"),
        ("99900011A,Sinov,2023-05-10,active,Ali Valiyev,\n", "STIR"),
        ("999000111,Sinov,2023-05-10,closed,Ali Valiyev,\n", "status"),
        ("999000111,,2023-05-10,active,Ali Valiyev,\n", "legal_name"),
    ],
)
def test_bad_rows_are_skipped_with_their_line_and_reason(line, reason):
    rows, problems = parse_registry_csv(csv_bytes(GOOD.replace("999000111", "999000999"), line))

    assert [row.stir for row in rows] == ["999000999"]  # the good row still imports
    assert len(problems) == 1
    assert problems[0].line == 3  # header is line 1
    assert problems[0].level == "error"
    assert reason in problems[0].reason


def test_a_missing_required_column_rejects_the_whole_file():
    header = "stir,legal_name,status,director_name\n"
    rows, problems = parse_registry_csv(csv_bytes("999000111,Sinov,active,Ali Valiyev\n", header=header))

    assert rows == []
    assert problems[0].line == 1
    assert "registered_on" in problems[0].reason


def test_a_file_that_is_not_utf8_is_refused():
    rows, problems = parse_registry_csv(csv_bytes("999000111,Тест,2023-05-10,active,Ali,\n", encoding="cp1251"))

    assert rows == []
    assert problems[0].line == 0
    assert "UTF-8" in problems[0].reason


def test_repeated_stir_keeps_the_last_row_and_warns():
    first = "999000111,Birinchi MChJ,2020-01-01,active,Ali Valiyev,\n"
    second = "999000111,Ikkinchi MChJ,2021-01-01,liquidated,Vali Aliyev,\n"
    rows, problems = parse_registry_csv(csv_bytes(first, second))

    assert len(rows) == 1
    assert rows[0].legal_name == "Ikkinchi MChJ"
    assert rows[0].status == "liquidated"
    assert [(p.line, p.level) for p in problems] == [(3, "warning")]
    assert "2-qatorda" in problems[0].reason


def test_blank_lines_are_ignored():
    rows, problems = parse_registry_csv(csv_bytes(GOOD, "\n", ",,,,,\n"))

    assert problems == []
    assert len(rows) == 1


# ---------- normalising ----------

def test_long_and_short_legal_forms_are_the_same():
    assert same_company_name('"Javlon Test" MChJ', "Javlon Test mas'uliyati cheklangan jamiyati")
    assert same_company_name("Javlon Test MChJ", "ООО «Javlon Test»")  # Cyrillic OOO
    assert same_company_name("Javlon Test OOO", "Javlon Test MChJ")
    assert same_company_name("Sinov xususiy korxonasi", "Sinov XK")
    assert same_company_name("Sinov aksiyadorlik jamiyati", "«Sinov» AJ")


def test_different_legal_forms_do_not_match():
    assert not same_company_name("Javlon Test XK", "Javlon Test MChJ")


def test_a_missing_legal_form_on_one_side_still_matches():
    assert same_company_name("Javlon Test", '"Javlon Test" MChJ')


def test_quotes_case_and_spaces_do_not_matter():
    assert same_company_name("„Javlon   TEST“ mchj", "«javlon test» MChJ")
    assert split_company_name('"Javlon Test" MChJ') == (("javlon", "test"), frozenset({"mchj"}))


@pytest.mark.parametrize("variant", ["O'rinboyev G'ulom", "Oʻrinboyev Gʻulom", "O‘rinboyev G‘ulom", "O’rinboyev G’ulom", "O`rinboyev G`ulom"])
def test_every_o_and_g_apostrophe_is_the_same(variant):
    assert normalize_text(variant) == "o'rinboyev g'ulom"
    assert same_person(variant, "O'rinboyev G'ulom")


def test_person_names_in_any_order_and_with_a_patronymic():
    assert same_person("Javlonbek Boboqulov", "BOBOQULOV Javlonbek")
    assert same_person("Javlonbek Boboqulov", "Boboqulov Javlonbek Alisher o‘g‘li")
    assert not same_person("Javlonbek Boboqulov", "Aziz Karimov")
    assert not same_person("Javlonbek", "Boboqulov Javlonbek Alisher o'g'li")  # one word is too little


# ---------- compare ----------

@dataclass
class Form:
    legal_name: str = "Javlon Test mas'uliyati cheklangan jamiyati"
    registered_on: date = date(2023, 5, 10)
    director_name: str = "Javlonbek Boboqulov"
    legal_address: str | None = "Toshkent sh., Yunusobod tumani, Amir Temur ko'chasi 1"


def entry(**changes) -> RegistryRow:
    values = dict(
        stir="999000111",
        legal_name='"Javlon Test" MChJ',
        registered_on=date(2023, 5, 10),
        status="active",
        director_name="Javlonbek Boboqulov",
        legal_address="Toshkent sh., Yunusobod tumani",
    )
    values.update(changes)
    return RegistryRow(**values)


def test_everything_agrees_and_the_company_is_active():
    check = compare(Form(), entry())

    assert check.overall == "match"
    assert set(check.fields.values()) == {"match"}


def test_a_different_director_is_partial():
    check = compare(Form(), entry(director_name="Aziz Karimov"))

    assert check.overall == "partial"
    assert check.fields["director_name"] == "mismatch"
    assert check.fields["legal_name"] == "match"


def test_a_liquidated_company_is_a_status_mismatch():
    check = compare(Form(), entry(status="liquidated"))

    assert check.overall == "partial"
    assert check.fields["status"] == "mismatch"


def test_a_different_registration_date_is_a_mismatch():
    assert compare(Form(), entry(registered_on=date(2023, 5, 11))).fields["registered_on"] == "mismatch"


def test_a_register_row_without_address_is_missing_but_still_a_match():
    check = compare(Form(), entry(legal_address=None))

    assert check.fields["legal_address"] == "missing"
    assert check.overall == "match"


def test_an_unknown_stir_is_not_found():
    check = compare(Form(), None)

    assert check.overall == "not_found"
    assert set(check.fields.values()) == {"missing"}


def test_the_sample_register_in_docs_reads_cleanly():
    from pathlib import Path

    sample = Path(__file__).resolve().parents[2] / "docs" / "samples" / "registry-sample.csv"
    rows, problems = parse_registry_csv(sample.read_bytes())

    assert problems == []
    assert len(rows) == 6
    assert all(row.stir.startswith("999000") for row in rows)  # made-up STIRs only
    by_stir = {row.stir: row for row in rows}
    assert by_stir["999000111"].status == "active"
    assert by_stir["999000333"].status == "liquidated"
    assert compare(Form(), by_stir["999000111"]).overall == "match"
