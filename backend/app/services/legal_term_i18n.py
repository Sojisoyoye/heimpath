"""Legal-term risk notes in the reader's language (task #323).

The document translation flags German legal terms from the rule-based list
``translation_service.GERMAN_LEGAL_TERMS`` and saves each warning with its
English ``explanation``. The term itself (``original_term``) is the stable
key: when a warning is read, its explanation comes from
``legal-term-i18n/<language>.json``, so saved documents switch language with
their reader. English is the list itself, so it needs no catalogue.

English is the fallback: an unknown language, or a term missing from the
catalogue, keeps the saved explanation.
"""

import json
from functools import cache
from pathlib import Path
from typing import Any

from app.email_i18n import DEFAULT_LANGUAGE, resolve_language
from app.schemas.translation import LegalTermWarning

_CATALOGUE_DIR = Path(__file__).parent / "legal-term-i18n"


@cache
def _explanations(language: str) -> dict[str, str]:
    path = _CATALOGUE_DIR / f"{language}.json"
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    explanations: dict[str, str] = data["explanations"]
    return explanations


def term_explanation(term: str, explanation: str, language: object) -> str:
    """The explanation of a flagged ``term`` in ``language``.

    ``explanation`` is the saved English text, returned for English and for
    terms the catalogue does not know.
    """
    lang = resolve_language(language)
    if lang == DEFAULT_LANGUAGE:
        return explanation
    return _explanations(lang).get(term, explanation)


def localize_warning_dicts(
    warnings: list[dict[str, Any]], language: object
) -> list[dict[str, Any]]:
    """Saved risk warnings with their explanations in ``language``."""
    return [
        {
            **warning,
            "explanation": term_explanation(
                str(warning.get("original_term", "")),
                str(warning.get("explanation", "")),
                language,
            ),
        }
        for warning in warnings
    ]


def localize_warnings(
    warnings: list[LegalTermWarning], language: object
) -> list[LegalTermWarning]:
    """Legal-term warnings with their explanations in ``language``."""
    return [
        warning.model_copy(
            update={
                "explanation": term_explanation(
                    warning.original_term, warning.explanation, language
                )
            }
        )
        for warning in warnings
    ]
