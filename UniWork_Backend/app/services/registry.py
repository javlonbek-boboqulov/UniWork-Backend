"""The company register: read an admin's CSV and compare it with what a
company sent for verification.

UniWork never approves a company from the register. compare() only says,
field by field, whether the company's papers agree with the register; the
admin reads that next to the document and decides.

parse_registry_csv() and compare() are pure (no database); import_rows()
writes the parsed rows.
"""
import csv
import io
import re
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Iterable, Literal, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.company_registry import REGISTRY_STATUSES, CompanyRegistryEntry

MAX_REGISTRY_BYTES = 10 * 1024 * 1024  # 10 MB

REQUIRED_COLUMNS = ("stir", "legal_name", "registered_on", "status", "director_name")
OPTIONAL_COLUMNS = ("legal_address",)

Check = Literal["match", "mismatch", "missing"]
Overall = Literal["match", "partial", "not_found"]
CHECKED_FIELDS = ("legal_name", "registered_on", "director_name", "status", "legal_address")


# ---------- parsing ----------

@dataclass(frozen=True)
class RegistryRow:
    stir: str
    legal_name: str
    registered_on: date
    status: str
    director_name: str
    legal_address: str | None


@dataclass(frozen=True)
class RowProblem:
    """A problem in the file. line is the CSV line (the header is line 1);
    0 means the whole file. A warning does not drop the row."""

    line: int
    reason: str
    level: Literal["error", "warning"] = "error"


def _decode(data: bytes) -> str | None:
    try:
        # utf-8-sig also strips the byte order mark Excel puts in front.
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return None


def _delimiter(first_line: str) -> str:
    # Excel in many locales saves "CSV" with semicolons.
    return ";" if first_line.count(";") > first_line.count(",") else ","


EMPTY = "bo'sh"


def _clean(value: str | None) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def _row_problem(values: dict[str, str]) -> tuple[RegistryRow | None, str | None]:
    stir = _clean(values.get("stir"))
    if not re.fullmatch(r"\d{9}", stir):
        return None, "STIR 9 ta raqamdan iborat bo'lishi kerak"

    legal_name = _clean(values.get("legal_name"))
    if not 2 <= len(legal_name) <= 200:
        return None, "legal_name 2–200 belgi bo'lishi kerak"

    raw_date = _clean(values.get("registered_on"))
    try:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_date):
            raise ValueError
        registered_on = date.fromisoformat(raw_date)
    except ValueError:
        return None, f"registered_on YYYY-MM-DD ko'rinishida bo'lishi kerak (hozir: {raw_date or EMPTY})"

    status = _clean(values.get("status")).lower()
    if status not in REGISTRY_STATUSES:
        return None, f"status {', '.join(REGISTRY_STATUSES)} dan biri bo'lishi kerak (hozir: {status or EMPTY})"

    director_name = _clean(values.get("director_name"))
    if not 2 <= len(director_name) <= 120:
        return None, "director_name 2–120 belgi bo'lishi kerak"

    legal_address = _clean(values.get("legal_address")) or None
    if legal_address and len(legal_address) > 300:
        return None, "legal_address 300 belgidan oshmasligi kerak"

    return RegistryRow(stir, legal_name, registered_on, status, director_name, legal_address), None


def parse_registry_csv(data: bytes) -> tuple[list[RegistryRow], list[RowProblem]]:
    """Rows to import and the problems found, in file order.

    A bad row is skipped with its line and reason; the good rows still
    import. When a STIR repeats, the last row wins and a warning names the
    earlier line.
    """
    text = _decode(data)
    if text is None:
        return [], [RowProblem(0, "Fayl UTF-8 kodlashda emas. CSV'ni UTF-8 qilib saqlang.")]
    if not text.strip():
        return [], [RowProblem(0, "Fayl bo'sh.")]

    first_line = text.splitlines()[0]
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=_delimiter(first_line))
    header = [_clean(name).lower() for name in next(reader)]
    missing = [name for name in REQUIRED_COLUMNS if name not in header]
    if missing:
        return [], [RowProblem(1, f"Majburiy ustun yo'q: {', '.join(missing)}")]

    rows: dict[str, RegistryRow] = {}
    seen_on: dict[str, int] = {}
    problems: list[RowProblem] = []
    for record in reader:
        line = reader.line_num
        if not any(cell.strip() for cell in record):
            continue  # blank line
        if len(record) > len(header):
            problems.append(RowProblem(line, "Ustunlar soni sarlavhadagidan ko'p (vergul qo'shtirnoqsiz qolgan bo'lishi mumkin)"))
            continue
        values = dict(zip(header, record))
        row, reason = _row_problem(values)
        if reason:
            problems.append(RowProblem(line, reason))
            continue
        if row.stir in seen_on:
            problems.append(
                RowProblem(line, f"STIR {row.stir} {seen_on[row.stir]}-qatorda ham bor: oxirgisi olindi", "warning")
            )
        rows[row.stir] = row
        seen_on[row.stir] = line
    return list(rows.values()), problems


# ---------- normalising names ----------

# Every apostrophe-like mark used for o' and g' (and in names) becomes '.
_APOSTROPHES = re.compile(r"[‘’ʻʼ`´′]")
# Quote marks around a company's name carry no meaning.
_QUOTES = re.compile(r"[\"«»„“”‟]")
_PUNCTUATION = re.compile(r"[.,;:()]")

# Legal forms, long and short, mapped to one token. Longer phrases first.
_LEGAL_FORMS: tuple[tuple[str, str], ...] = (
    ("mas'uliyati cheklangan jamiyati", "mchj"),
    ("mas'uliyati cheklangan jamiyat", "mchj"),
    ("xususiy korxonasi", "xk"),
    ("xususiy korxona", "xk"),
    ("aksiyadorlik jamiyati", "aj"),
    ("aksiyadorlik jamiyat", "aj"),
)
_FORM_TOKENS = {"mchj": "mchj", "ooo": "mchj", "ооо": "mchj", "xk": "xk", "aj": "aj"}


def normalize_text(value: str | None) -> str:
    """Lower case, one kind of apostrophe, no quotes or punctuation, single spaces."""
    value = _APOSTROPHES.sub("'", value or "").casefold()
    value = _QUOTES.sub(" ", value)
    value = _PUNCTUATION.sub(" ", value)
    return re.sub(r"\s+", " ", value).strip()


def split_company_name(value: str | None) -> tuple[tuple[str, ...], frozenset[str]]:
    """(the name's own words, its legal forms): '"Javlon Test" MChJ' and
    'Javlon Test mas'uliyati cheklangan jamiyati' both give
    (('javlon', 'test'), {'mchj'})."""
    text = f" {normalize_text(value)} "
    for phrase, token in _LEGAL_FORMS:
        text = text.replace(f" {phrase} ", f" {token} ")
    words, forms = [], set()
    for word in text.split():
        if word in _FORM_TOKENS:
            forms.add(_FORM_TOKENS[word])
        else:
            words.append(word)
    return tuple(words), frozenset(forms)


def same_company_name(a: str | None, b: str | None) -> bool:
    words_a, forms_a = split_company_name(a)
    words_b, forms_b = split_company_name(b)
    if not words_a or words_a != words_b:
        return False
    # A legal form must agree only when both sides state one.
    return not (forms_a and forms_b) or forms_a == forms_b


def same_person(form_name: str | None, registry_name: str | None) -> bool:
    """Same words in any order. The register may add the patronymic
    ("... Alisher o'g'li"), so all of the company's words (at least two)
    found in the register's name also count."""
    ours = normalize_text(form_name).split()
    theirs = normalize_text(registry_name).split()
    if not ours or not theirs:
        return False
    if sorted(ours) == sorted(theirs):
        return True
    return len(ours) >= 2 and set(ours) <= set(theirs)


def same_address(form_address: str | None, registry_address: str | None) -> bool:
    """One address contains all words of the other: the register often
    stops at the district, the company writes the street too."""
    ours = set(normalize_text(form_address).split())
    theirs = set(normalize_text(registry_address).split())
    if not ours or not theirs:
        return False
    return ours <= theirs or theirs <= ours


# ---------- comparing ----------

class VerificationLike(Protocol):
    legal_name: str
    registered_on: date
    director_name: str
    legal_address: str | None


@dataclass(frozen=True)
class RegistryCheck:
    overall: Overall
    fields: dict[str, Check]


def _check(ours, theirs, same) -> Check:
    if not ours or not theirs:
        return "missing"
    return "match" if same(ours, theirs) else "mismatch"


def compare(verification: VerificationLike, entry: CompanyRegistryEntry | RegistryRow | None) -> RegistryCheck:
    """Field by field: does the company's form agree with the register?

    overall is "match" when every field matches and the company is active
    (a register row without an address does not block it), "partial" when
    the STIR is found but something differs, "not_found" when the STIR is
    not in the register.
    """
    if entry is None:
        return RegistryCheck("not_found", {name: "missing" for name in CHECKED_FIELDS})

    fields: dict[str, Check] = {
        "legal_name": _check(verification.legal_name, entry.legal_name, same_company_name),
        "registered_on": _check(verification.registered_on, entry.registered_on, lambda a, b: a == b),
        "director_name": _check(verification.director_name, entry.director_name, same_person),
        # Only an active company may work, whatever the company wrote.
        "status": "match" if entry.status == "active" else "mismatch",
        "legal_address": _check(verification.legal_address, entry.legal_address, same_address),
    }
    ok = all(
        result == "match" or (name == "legal_address" and result == "missing" and not entry.legal_address)
        for name, result in fields.items()
    )
    return RegistryCheck("match" if ok else "partial", fields)


# ---------- importing ----------

_LOOKUP_CHUNK = 500

def import_rows(db: Session, rows: Iterable[RegistryRow], source: str) -> tuple[int, int]:
    """Insert new STIRs and replace existing ones. Returns (added, updated).
    The caller commits."""
    rows = list(rows)
    stirs = [row.stir for row in rows]
    existing: dict[str, CompanyRegistryEntry] = {}
    # In chunks: a 10 MB file holds ~100k rows, far past SQLite's limit on
    # bound parameters in one IN (...).
    for start in range(0, len(stirs), _LOOKUP_CHUNK):
        chunk = stirs[start:start + _LOOKUP_CHUNK]
        for entry in db.scalars(select(CompanyRegistryEntry).where(CompanyRegistryEntry.stir.in_(chunk))):
            existing[entry.stir] = entry
    now = datetime.now(timezone.utc)
    added = updated = 0
    for row in rows:
        entry = existing.get(row.stir)
        if entry is None:
            entry = CompanyRegistryEntry(stir=row.stir)
            db.add(entry)
            added += 1
        else:
            updated += 1
        entry.legal_name = row.legal_name
        entry.registered_on = row.registered_on
        entry.status = row.status
        entry.director_name = row.director_name
        entry.legal_address = row.legal_address
        entry.source = source
        entry.imported_at = now
    return added, updated
