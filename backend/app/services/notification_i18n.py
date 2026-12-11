"""Notification and activity copy in the reader's language (task #323).

A notification stores its title and message in English when it is created,
plus ``params``: the catalogue ``key`` it was written from and the
``values`` filled into it. The API renders the title and message again from
``notification-i18n/<language>.json`` when the notification is read, so it
switches language with its reader. Rows without ``params`` (created before
this) keep their stored English.

A value is either plain (a number or a code, the same in every language),
``{"date": "YYYY-MM-DD"}`` (formatted for the language), or a mapping of
language to text (``{"en": ..., "de": ...}``) for names that have their own
wording per language, such as a plan step or a law title.

English is the fallback: an unknown language gets English, and a key missing
from another catalogue falls back to its English string.
"""

import json
from datetime import date
from functools import cache
from pathlib import Path
from typing import Any

from app.email_i18n import (
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    format_date,
    resolve_language,
)

_CATALOGUE_DIR = Path(__file__).parent / "notification-i18n"


@cache
def _catalogue(language: str) -> dict[str, Any]:
    path = _CATALOGUE_DIR / f"{language}.json"
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return data


def _section(section: str, language: object) -> dict[str, Any]:
    """One catalogue section in ``language``, English entries as fallback."""
    english: dict[str, Any] = _catalogue(DEFAULT_LANGUAGE)[section]
    lang = resolve_language(language)
    if lang == DEFAULT_LANGUAGE:
        return english
    return {**english, **_catalogue(lang).get(section, {})}


def _value(value: Any, language: str) -> Any:
    """One stored value as shown in ``language``."""
    if not isinstance(value, dict):
        return value
    if "date" in value:
        return format_date(date.fromisoformat(value["date"]), language)
    return value.get(language) or value.get(DEFAULT_LANGUAGE, "")


def per_language(text: Any) -> dict[str, Any]:
    """A value with its own text per language: ``{"en": ..., "de": ...}``.

    ``text`` is a callable taking a language code.
    """
    return {language: text(language) for language in SUPPORTED_LANGUAGES}


def date_value(value: date) -> dict[str, str]:
    """A date value, formatted for each reader's language."""
    return {"date": value.isoformat()}


def render(params: dict[str, Any] | None, language: object) -> tuple[str, str] | None:
    """The (title, message) for stored ``params`` in ``language``.

    None when the params are missing or name a key the catalogue does not
    know, so the caller keeps the stored text.
    """
    if not params:
        return None
    entry = _section("notifications", language).get(params.get("key", ""))
    if entry is None:
        return None
    lang = resolve_language(language)
    values = {k: _value(v, lang) for k, v in (params.get("values") or {}).items()}
    try:
        return entry["title"].format(**values), entry["message"].format(**values)
    except (KeyError, IndexError, ValueError):
        return None


def notification_copy(key: str, **values: Any) -> dict[str, Any]:
    """``title``, ``message`` (English) and ``params`` for create_notification."""
    params = {"key": key, "values": values}
    rendered = render(params, DEFAULT_LANGUAGE)
    if rendered is None:
        msg = f"Unknown notification copy: {key}"
        raise KeyError(msg)
    title, message = rendered
    return {"title": title, "message": message, "params": params}


def activity_label(key: str, language: object) -> str:
    """A dashboard activity label in ``language``."""
    return str(_section("activity", language)[key])
