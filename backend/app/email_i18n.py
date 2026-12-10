"""Email copy in the recipient's language (task #323).

The MJML layouts stay single-source. Their words come from one JSON catalogue
per language in ``email-templates/i18n/<language>.json``, keyed by email name
(plus a ``common`` section shared by every email). A generator picks the
strings with :func:`email_copy`, fills in the values with :func:`fill` and
passes the result to the template as ``t``.

English is the fallback: an unknown language gets English, and a key missing
from another catalogue falls back to its English string.
"""

import json
from collections.abc import Iterator, Mapping
from datetime import date, datetime, timezone
from functools import cache
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from markupsafe import Markup

# Keep in sync with PreferredLanguage in app/_models_sqlmodel.py.
SUPPORTED_LANGUAGES = ("en", "de")
DEFAULT_LANGUAGE = "en"

_CATALOGUE_DIR = Path(__file__).parent / "email-templates" / "i18n"
_BERLIN = ZoneInfo("Europe/Berlin")

_GERMAN_MONTHS = (
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember",
)
_GERMAN_ZONES = {"CET": "MEZ", "CEST": "MESZ"}
MINUS = "−"
NBSP = " "


def resolve_language(value: object) -> str:
    """A supported language code for ``value`` ("de-DE" -> "de"), else "en"."""
    if isinstance(value, str):
        code = value.strip().lower().replace("_", "-").split("-")[0]
        if code in SUPPORTED_LANGUAGES:
            return code
    return DEFAULT_LANGUAGE


@cache
def _catalogue(language: str) -> dict[str, dict[str, Any]]:
    path = _CATALOGUE_DIR / f"{language}.json"
    data: dict[str, dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    return data


def email_copy(email: str, language: object) -> dict[str, Any]:
    """The raw strings for one email in ``language``, English as fallback."""
    lang = resolve_language(language)
    english = _catalogue(DEFAULT_LANGUAGE)
    strings = {**english["common"], **english.get(email, {})}
    if lang != DEFAULT_LANGUAGE:
        other = _catalogue(lang)
        strings.update(other.get("common", {}))
        strings.update(other.get(email, {}))
    return strings


class FilledCopy(Mapping[str, Any]):
    """The ``t`` a template reads its literal text from.

    Each string is trusted catalogue text, so it is marked safe the way the
    text written in the template was; only the values are HTML-escaped, the
    way ``{{ value }}`` escaped them. Strings are filled in when the template
    reads them, so an email only needs the values its own strings use.
    Non-string entries pass through.
    """

    def __init__(self, strings: dict[str, Any], values: dict[str, Any]) -> None:
        self._strings = strings
        self._values = values

    def __getitem__(self, key: str) -> Any:
        text = self._strings[key]
        if isinstance(text, str):
            return Markup(text).format(**self._values)
        return text

    def __iter__(self) -> Iterator[str]:
        return iter(self._strings)

    def __len__(self) -> int:
        return len(self._strings)


def fill(strings: dict[str, Any], **values: Any) -> FilledCopy:
    """Strings for a template's literal text, with ``values`` filled in."""
    return FilledCopy(strings, values)


def plural(strings: dict[str, Any], key: str, count: int, **values: Any) -> str:
    """``<key>_one`` or ``<key>_other`` for ``count``, filled in (plain text)."""
    text: str = strings[f"{key}_one" if count == 1 else f"{key}_other"]
    return text.format(count=count, **values)


def format_date(value: date | datetime, language: object) -> str:
    """'01 December 2026' / '1. Dezember 2026'; datetimes in Berlin time."""
    if isinstance(value, datetime):
        value = _to_berlin(value)
    if resolve_language(language) == "de":
        return f"{value.day}. {_GERMAN_MONTHS[value.month - 1]} {value.year}"
    return value.strftime("%d %B %Y")


def format_datetime(value: datetime, language: object) -> str:
    """'01 December 2026, 10:00 CET' / '1. Dezember 2026, 10:00 Uhr MEZ'."""
    local = _to_berlin(value)
    zone = local.strftime("%Z")
    if resolve_language(language) == "de":
        time = local.strftime("%H:%M")
        zone = _GERMAN_ZONES.get(zone, zone)
        return f"{format_date(local, 'de')}, {time} Uhr {zone}"
    return local.strftime("%d %B %Y, %H:%M %Z")


def _to_berlin(value: datetime) -> datetime:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(_BERLIN)


def format_number(value: float, language: object, decimals: int = 0) -> str:
    """'1,234.5' / '1.234,5' with a fixed number of decimals."""
    text = f"{value:,.{decimals}f}"
    if resolve_language(language) == "de":
        text = text.replace(",", "\0").replace(".", ",").replace("\0", ".")
    return text


def format_eur(value: float, language: object, decimals: int | None = None) -> str:
    """'€89' / '89 €'. Without ``decimals``, cents only when there are any.

    Negative amounts get a minus sign: '−€120' / '−120 €'.
    """
    if decimals is None:
        decimals = 0 if float(value).is_integer() else 2
    number = format_number(abs(value), language, decimals)
    sign = MINUS if value < 0 else ""
    if resolve_language(language) == "de":
        return f"{sign}{number}{NBSP}€"
    return f"{sign}€{number}"
