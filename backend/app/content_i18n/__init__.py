"""Public Learn content (glossary, laws, articles) in the reader's language.

Task #323. The content is written in English and stored in the database.
Translations live in JSON catalogues next to this module, one per language and
content type: ``<language>/<content type>.json`` (e.g. ``de/glossary.json``).
An entry is keyed by the row's stable key (glossary and article slug, law
citation) and holds the translated values of the row's text fields, under the
model's field names, plus ``source_hash``: the hash of the English text the
entry was translated from (see ``source_hash`` below and README.md).

At read time a row is shown in the request language only when its entry's
``source_hash`` still matches the row's current English text. Edited English
content therefore falls back to English until a translator updates (and
re-stamps) the entry, instead of showing a stale translation.

Translations are applied to response schemas, never to ORM rows, so nothing
translated can be flushed back to the database.
"""

import hashlib
import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any, Literal, TypeVar

from pydantic import BaseModel
from sqlalchemy import select
from sqlmodel import Session

from app.email_i18n import DEFAULT_LANGUAGE, resolve_language

ContentType = Literal["glossary", "laws", "articles"]

CATALOGUE_DIR = Path(__file__).parent
SOURCE_HASH = "source_hash"

_M = TypeVar("_M", bound=BaseModel)


@dataclass(frozen=True)
class ChildSpec:
    """Translatable rows that belong to a parent row (a law's court rulings)."""

    relation: str  # attribute on the parent row, also the key in the entry
    key_field: str  # stable key of a child within its parent
    fields: tuple[str, ...]


@dataclass(frozen=True)
class ContentSpec:
    """Which rows a catalogue covers and which of their fields it translates."""

    key_field: str
    fields: tuple[str, ...]
    children: tuple[ChildSpec, ...] = ()


SPECS: dict[ContentType, ContentSpec] = {
    "glossary": ContentSpec(
        key_field="slug",
        fields=(
            "term_en",
            "definition_short",
            "definition_long",
            "example_usage",
            "deep_dive",
        ),
    ),
    "laws": ContentSpec(
        key_field="citation",
        fields=(
            "title_en",
            "one_line_summary",
            "short_summary",
            "detailed_explanation",
            "real_world_example",
            "common_disputes",
            "buyer_implications",
            "seller_implications",
            "landlord_implications",
            "tenant_implications",
        ),
        children=(
            ChildSpec(
                relation="court_rulings",
                key_field="case_number",
                fields=("title", "summary", "significance"),
            ),
            ChildSpec(
                relation="state_variations",
                key_field="state_code",
                fields=(
                    "state_name",
                    "variation_title",
                    "variation_value",
                    "variation_description",
                ),
            ),
        ),
    ),
    "articles": ContentSpec(
        key_field="slug",
        fields=("title", "meta_description", "excerpt", "content", "key_takeaways"),
    ),
}


# ---------------------------------------------------------------------------
# Source text and its hash
# ---------------------------------------------------------------------------


def _value(row: object, field: str) -> Any:
    if isinstance(row, Mapping):
        return row.get(field)
    return getattr(row, field, None)


def _fields(row: object, fields: Iterable[str]) -> dict[str, Any]:
    return {field: _value(row, field) for field in fields}


def row_key(content_type: ContentType, row: object) -> str:
    """The catalogue key of a row: its slug, or a law's citation."""
    return str(_value(row, SPECS[content_type].key_field))


def english_source(content_type: ContentType, row: object) -> dict[str, Any]:
    """The English text an entry translates: every translatable field of the
    row (None when empty) and, for laws, of its child rows keyed by their
    stable key."""
    spec = SPECS[content_type]
    source = _fields(row, spec.fields)
    for child in spec.children:
        source[child.relation] = {
            str(_value(item, child.key_field)): _fields(item, child.fields)
            for item in _value(row, child.relation) or []
        }
    return source


def source_hash(content_type: ContentType, row: object) -> str:
    """First 16 hex digits of the SHA-256 of the English source as canonical
    JSON (sorted keys, no whitespace, UTF-8, non-ASCII kept)."""
    canonical = json.dumps(
        english_source(content_type, row),
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
        default=str,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


# ---------------------------------------------------------------------------
# Catalogues
# ---------------------------------------------------------------------------


@cache
def catalogue(language: str, content_type: ContentType) -> dict[str, dict[str, Any]]:
    """The entries for one language and content type ({} when there is no file)."""
    path = CATALOGUE_DIR / language / f"{content_type}.json"
    if not path.is_file():
        return {}
    data: dict[str, dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    return data


def _other_language(language: object) -> str | None:
    lang = resolve_language(language)
    return None if lang == DEFAULT_LANGUAGE else lang


def translation(
    content_type: ContentType, row: object, language: object
) -> dict[str, Any] | None:
    """The row's entry in ``language`` if it is up to date with the English
    text, else None (English, or no entry, or a stale entry)."""
    lang = _other_language(language)
    if lang is None:
        return None
    entry = catalogue(lang, content_type).get(row_key(content_type, row))
    if entry is None or entry.get(SOURCE_HASH) != source_hash(content_type, row):
        return None
    return entry


def _update(
    entry: Mapping[str, Any], fields: Iterable[str], model: BaseModel
) -> dict[str, Any]:
    allowed = set(fields) & set(type(model).model_fields)
    return {k: v for k, v in entry.items() if k in allowed and v is not None}


def _with(model: _M, update: Mapping[str, Any]) -> _M:
    """A copy of ``model`` with ``update`` applied and validated (so nested
    values such as a glossary deep dive become their schema again)."""
    if not update:
        return model
    return type(model).model_validate({**model.model_dump(), **update})


def localize(content_type: ContentType, model: _M, row: object, language: object) -> _M:
    """``model`` (a response schema built from ``row``) with the row's text
    fields in ``language`` when an up-to-date entry exists. Child rows are
    left alone; see ``localize_child``."""
    entry = translation(content_type, row, language)
    if entry is None:
        return model
    return _with(model, _update(entry, SPECS[content_type].fields, model))


def localize_child(
    content_type: ContentType,
    relation: str,
    model: _M,
    parent: object,
    child: object,
    language: object,
) -> _M:
    """``model`` (built from ``child``, a row of ``parent.<relation>``) with
    its text in ``language`` when the parent's entry is up to date."""
    entry = translation(content_type, parent, language)
    if entry is None:
        return model
    spec = next(c for c in SPECS[content_type].children if c.relation == relation)
    child_entry = entry.get(relation, {}).get(str(_value(child, spec.key_field)))
    if not child_entry:
        return model
    return _with(model, _update(child_entry, spec.fields, model))


def matching_keys(content_type: ContentType, language: object, query: str) -> list[str]:
    """Keys of entries in ``language`` whose translated text contains every
    word of ``query`` (case-insensitive), so a search in the reader's language
    finds translated rows. Callers still check that each match is up to date
    (``translation``) before relying on it."""
    lang = _other_language(language)
    words = query.casefold().split()
    if lang is None or not words:
        return []
    return [
        key
        for key, entry in catalogue(lang, content_type).items()
        if all(word in _entry_text(entry) for word in words)
    ]


def translated_matches(
    session: Session,
    model: type,
    content_type: ContentType,
    query: str,
    language: object,
    *,
    exclude: Iterable[str] = (),
    limit: int = 20,
    where: Iterable[Any] = (),
) -> list[Any]:
    """Rows of ``model`` whose up-to-date translation matches ``query`` (see
    ``matching_keys``), ordered by key, leaving out the keys in ``exclude``
    (rows the full-text search already found) and rows failing ``where``
    (extra SQL conditions, e.g. published articles only)."""
    skip = set(exclude)
    keys = [k for k in matching_keys(content_type, language, query) if k not in skip]
    if not keys or limit <= 0:
        return []
    column = getattr(model, SPECS[content_type].key_field)
    statement: Any = select(model).where(column.in_(keys), *where).order_by(column)
    rows = session.execute(statement).scalars()
    fresh = [r for r in rows if translation(content_type, r, language)]
    return fresh[:limit]


def _strings(value: object) -> Iterable[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, Mapping):
        for item in value.values():
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)


def _entry_text(entry: Mapping[str, Any]) -> str:
    """All translated text of an entry, lower-cased, for matching."""
    texts = {k: v for k, v in entry.items() if k != SOURCE_HASH}
    return "\n".join(_strings(texts)).casefold()
