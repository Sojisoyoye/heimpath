"""Professionals' bios and reviews in the reader's language (task #323).

Bios: a German reader sees the professional's own German bio when there is
one, with no "automatically translated" label. Otherwise any reader whose
language differs from the bio's gets a cached machine translation, with the
original one click away.

The directory list never waits for the AI provider: it shows translations
that are already cached and the original otherwise. The detail page
translates what is missing (bio and reviews), so the list fills up as people
open profiles. A list page can hold up to 100 bios, and translating them all
on one request would make the list slow and the cost unbounded.
"""

import uuid
from collections.abc import Sequence

from sqlmodel import Session

from app.models.professional import Professional, ProfessionalReview
from app.schemas.professional import LocalizedText
from app.services.content_translation_service import (
    SOURCE_PROFESSIONAL_DESCRIPTION,
    SOURCE_PROFESSIONAL_REVIEW,
    SourceText,
    translations_for,
)


def _clean(text: str | None) -> str | None:
    return text.strip() if text and text.strip() else None


def _provided_bio(professional: Professional, language: str) -> str | None:
    """The bio the professional wrote for ``language``, if any."""
    return _clean(professional.description_de) if language == "de" else None


def _bio_source(professional: Professional) -> SourceText | None:
    """The bio to translate: the original, else the German one."""
    text = _clean(professional.description) or _clean(professional.description_de)
    if text is None:
        return None
    return SourceText(SOURCE_PROFESSIONAL_DESCRIPTION, professional.id, text)


def _review_source(review: ProfessionalReview) -> SourceText | None:
    text = _clean(review.comment)
    if text is None:
        return None
    return SourceText(SOURCE_PROFESSIONAL_REVIEW, review.id, text)


def _localized(
    source: SourceText, translations: dict[tuple[str, uuid.UUID], str]
) -> LocalizedText:
    translated = translations.get(source.key)
    if translated is None:
        return LocalizedText(text=source.text, original=source.text)
    return LocalizedText(
        text=translated, original=source.text, is_machine_translated=True
    )


def _bio_sources(
    professionals: Sequence[Professional], language: str
) -> tuple[dict[uuid.UUID, LocalizedText], list[SourceText]]:
    """Bios the professionals wrote in ``language``, and the bios to translate."""
    provided: dict[uuid.UUID, LocalizedText] = {}
    sources: list[SourceText] = []
    for professional in professionals:
        own = _provided_bio(professional, language)
        if own is not None:
            provided[professional.id] = LocalizedText(text=own, original=own)
            continue
        source = _bio_source(professional)
        if source is not None:
            sources.append(source)
    return provided, sources


async def localize_bios(
    session: Session, professionals: Sequence[Professional], language: str
) -> dict[uuid.UUID, LocalizedText]:
    """Bios for the directory list, by professional id: cached translations only."""
    result, sources = _bio_sources(professionals, language)
    translations = await translations_for(
        session, sources, language, translate_missing=False
    )
    for source in sources:
        result[source.source_id] = _localized(source, translations)
    return result


async def localize_profile(
    session: Session,
    professional: Professional,
    reviews: Sequence[ProfessionalReview],
    language: str,
) -> tuple[LocalizedText | None, dict[uuid.UUID, LocalizedText]]:
    """A profile's bio and its reviews' comments (by review id), translating
    what is not cached yet."""
    provided, sources = _bio_sources([professional], language)
    review_sources = [s for s in map(_review_source, reviews) if s is not None]
    translations = await translations_for(
        session, [*sources, *review_sources], language
    )
    bio = provided.get(professional.id)
    if sources:
        bio = _localized(sources[0], translations)
    comments = {s.source_id: _localized(s, translations) for s in review_sources}
    return bio, comments
