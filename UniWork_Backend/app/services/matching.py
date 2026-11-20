
import re


ALIASES = {
    "py": "python",
    "js": "javascript",
    "ts": "typescript",
    "fast api": "fastapi",
    "rest": "rest api",
    "restful api": "rest api",
    "node.js": "nodejs",
    "node js": "nodejs",
    "postgres": "postgresql",
    "sql alchemy": "sqlalchemy",
}


def parse_skills(value: str | None) -> list[str]:
    """Parse comma-separated skills and remove duplicates."""
    if not value:
        return []

    result = []
    seen = set()

    for item in re.split(r"[,;\n|]+", value):
        skill = item.strip()
        if not skill:
            continue

        key = normalize_skill(skill)
        if key and key not in seen:
            seen.add(key)
            result.append(skill)

    return result


def normalize_skill(skill: str) -> str:
    """Normalize common skill aliases for comparison."""
    value = re.sub(r"\s+", " ", skill.strip().lower())
    return ALIASES.get(value, value)


def calculate_match(
    student_skills: str | None,
    required_skills: str | None,
) -> dict:
    """Calculate transparent skill coverage from 0 to 100."""
    student_items = parse_skills(student_skills)
    required_items = parse_skills(required_skills)

    student_keys = {normalize_skill(skill) for skill in student_items}

    matched = [
        skill
        for skill in required_items
        if normalize_skill(skill) in student_keys
    ]

    missing = [
        skill
        for skill in required_items
        if normalize_skill(skill) not in student_keys
    ]

    score = (
        round(len(matched) / len(required_items) * 100)
        if required_items
        else 0
    )

    if not required_items:
        reason = "Topshiriq uchun ko‘nikmalar ko‘rsatilmagan."
    elif matched:
        reason = "Mos ko‘nikmalar: " + ", ".join(matched)
        if missing:
            reason += ". O‘rganish kerak: " + ", ".join(missing)
    else:
        reason = "Talaba ko‘nikmalari bilan aniq moslik topilmadi."

    return {
        "match_score": score,
        "matched_skills": matched,
        "missing_skills": missing,
        "match_reason": reason,
    }
