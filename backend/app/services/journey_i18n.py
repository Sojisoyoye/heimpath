"""Plan copy in the reader's language (task #323).

A plan stores its step and task text in English when it is created. The text
of the current (v3) buying plan and of the rental plan comes from one JSON
catalogue per language in ``journey-i18n/<language>.json``: steps are keyed by
``content_key`` and their tasks by ``task_key``. The English catalogue is the source of the templates in
journey_service; the others let the API show a saved plan in the reader's
language when it is read, so a plan switches language with its reader.

English is the fallback: an unknown language gets English, and a key missing
from another catalogue falls back to its English string.
"""

import json
from functools import cache
from pathlib import Path
from typing import Any

from app.email_i18n import DEFAULT_LANGUAGE, resolve_language

_CATALOGUE_DIR = Path(__file__).parent / "journey-i18n"


@cache
def _catalogue(language: str) -> dict[str, Any]:
    path = _CATALOGUE_DIR / f"{language}.json"
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return data


def _other_catalogue(language: object) -> dict[str, Any]:
    """The catalogue for a non-English ``language``, empty for English."""
    lang = resolve_language(language)
    return {} if lang == DEFAULT_LANGUAGE else _catalogue(lang)


def english_step(content_key: str) -> dict[str, Any]:
    """The English strings of one step: title, description and tasks."""
    step: dict[str, Any] = _catalogue(DEFAULT_LANGUAGE)["steps"][content_key]
    return step


def step_copy(content_key: str | None, language: object) -> dict[str, Any] | None:
    """A step's strings in ``language``, English as fallback.

    Returns None for a step the catalogue does not know (legacy buying
    steps), whose saved text is shown as it is.
    """
    english = _catalogue(DEFAULT_LANGUAGE)["steps"].get(content_key or "")
    if english is None:
        return None
    other = _other_catalogue(language).get("steps", {}).get(content_key, {})
    return {
        **english,
        **other,
        "tasks": {**english["tasks"], **other.get("tasks", {})},
    }


def note(key: str, language: object, **values: Any) -> str:
    """A personalised note (e.g. the cost estimate) in ``language``, filled in."""
    text: str = (
        _other_catalogue(language).get("notes", {}).get(key)
        or (_catalogue(DEFAULT_LANGUAGE)["notes"][key])
    )
    return text.format(**values)


def property_wording(text: str, language: object) -> str:
    """Say "property" where the text says "apartment", in ``language``."""
    pairs = (
        _other_catalogue(language).get("property_wording")
        or (_catalogue(DEFAULT_LANGUAGE)["property_wording"])
    )
    for apartment, other in pairs:
        text = text.replace(apartment, other)
    return text
