
from app.services.matching import calculate_match


def test_perfect_match():
    result = calculate_match(
        "Python, REST API, Postman",
        "Python, REST API, Postman",
    )

    assert result["match_score"] == 100
    assert result["missing_skills"] == []


def test_partial_match():
    result = calculate_match(
        "Python, REST API",
        "Python, REST API, Postman",
    )

    assert result["match_score"] == 67
    assert result["matched_skills"] == ["Python", "REST API"]
    assert result["missing_skills"] == ["Postman"]


def test_no_matching_skills():
    result = calculate_match(
        "Java, Spring Boot",
        "Python, Postman",
    )

    assert result["match_score"] == 0
    assert result["matched_skills"] == []
    assert len(result["missing_skills"]) == 2


def test_skill_aliases():
    result = calculate_match(
        "Python, FastAPI",
        "Py, Fast API",
    )

    assert result["match_score"] == 100


def test_empty_required_skills():
    result = calculate_match("Python, FastAPI", None)

    assert result["match_score"] == 0
    assert result["missing_skills"] == []
