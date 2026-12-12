"""Cached machine translation of bios and reviews (task #323).

The AI provider is always faked here: ``_get_anthropic_client`` returns a
placeholder and ``_call_claude`` is replaced.
"""

import asyncio
import uuid
from collections.abc import Callable, Generator
from typing import Any

import pytest
from sqlalchemy import delete, select
from sqlmodel import Session

from app.core.circuit_breakers import anthropic_breaker
from app.models.content_translation import ContentTranslation
from app.services import content_translation_service as svc
from app.services.content_translation_service import SourceText

ENGLISH_BIO = "Helps international buyers with notary appointments in Berlin."
GERMAN_REVIEW = "Sehr kompetent und hat uns bei dem Kaufvertrag sehr geholfen."


class FakeProvider:
    """Stands in for Claude: records each call and answers from ``reply``."""

    def __init__(self, reply: Callable[[str, str], dict[str, Any]]) -> None:
        self.reply = reply
        self.calls: list[tuple[str, str]] = []

    def __call__(self, _client: object, text: str, target: str) -> dict[str, Any]:
        self.calls.append((text, target))
        return self.reply(text, target)


def _german(text: str, _target: str) -> dict[str, Any]:
    return {"source_language": "en", "translated_text": f"DE: {text}"}


@pytest.fixture
def provider(monkeypatch: pytest.MonkeyPatch) -> FakeProvider:
    fake = FakeProvider(_german)
    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(svc, "_call_claude", fake)
    return fake


@pytest.fixture(autouse=True)
def clean_cache(db: Session) -> Generator[None, None, None]:
    yield
    db.rollback()
    db.execute(delete(ContentTranslation))
    db.commit()
    anthropic_breaker.close()


def _source(text: str = ENGLISH_BIO, source_id: uuid.UUID | None = None) -> SourceText:
    return SourceText(
        svc.SOURCE_PROFESSIONAL_DESCRIPTION, source_id or uuid.uuid4(), text
    )


def _translate(
    db: Session, sources: list[SourceText], target: str = "de", **kwargs: Any
) -> dict[tuple[str, uuid.UUID], str]:
    return asyncio.run(svc.translations_for(db, sources, target, **kwargs))


def _rows(db: Session, source: SourceText) -> list[ContentTranslation]:
    return list(
        db.execute(
            select(ContentTranslation).where(
                ContentTranslation.source_id == source.source_id
            )
        ).scalars()
    )


def test_cache_miss_translates_and_stores(db: Session, provider: FakeProvider) -> None:
    source = _source()

    result = _translate(db, [source])

    assert result == {source.key: f"DE: {ENGLISH_BIO}"}
    assert provider.calls == [(ENGLISH_BIO, "de")]
    [row] = _rows(db, source)
    assert row.target_language == "de"
    assert row.source_language == "en"
    assert row.source_hash == svc.source_hash(ENGLISH_BIO)
    assert row.translated_text == f"DE: {ENGLISH_BIO}"


def test_cache_hit_does_not_call_the_provider(
    db: Session, provider: FakeProvider
) -> None:
    source = _source()
    _translate(db, [source])

    result = _translate(db, [source])

    assert result == {source.key: f"DE: {ENGLISH_BIO}"}
    assert len(provider.calls) == 1


def test_changed_text_is_translated_again(db: Session, provider: FakeProvider) -> None:
    source = _source()
    _translate(db, [source])
    edited = _source("Now also helps with Grundbuch questions.", source.source_id)

    result = _translate(db, [edited])

    assert result == {edited.key: "DE: Now also helps with Grundbuch questions."}
    assert len(provider.calls) == 2
    [row] = _rows(db, source)  # the old version's translation is gone
    assert row.source_hash == svc.source_hash(edited.text)


def test_provider_error_falls_back_to_the_original(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(_text: str, _target: str) -> dict[str, Any]:
        raise RuntimeError("provider down")

    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(svc, "_call_claude", FakeProvider(broken))
    source = _source()

    assert _translate(db, [source]) == {}
    assert _rows(db, source) == []  # nothing cached: the next view retries


def test_unusable_answer_is_not_cached(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(
        svc,
        "_call_claude",
        FakeProvider(lambda _t, _l: {"source_language": "en", "translated_text": ""}),
    )
    source = _source()

    assert _translate(db, [source]) == {}
    assert _rows(db, source) == []


def test_text_already_in_target_language_is_cached_as_nothing_to_show(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake = FakeProvider(
        lambda text, _l: {"source_language": "de", "translated_text": text}
    )
    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(svc, "_call_claude", fake)
    source = _source("Notarin in Leipzig.")  # too short for the word check

    assert _translate(db, [source]) == {}
    assert _translate(db, [source]) == {}
    assert len(fake.calls) == 1
    [row] = _rows(db, source)
    assert row.translated_text is None
    assert row.source_language == "de"


def test_detected_language_answers_the_other_direction(
    db: Session, provider: FakeProvider
) -> None:
    """A text known to be English needs no call for English readers."""
    source = _source("Notary in Leipzig.")
    _translate(db, [source], "de")

    assert _translate(db, [source], "en") == {}
    assert len(provider.calls) == 1


def test_obvious_language_is_not_sent(db: Session, provider: FakeProvider) -> None:
    review = SourceText(svc.SOURCE_PROFESSIONAL_REVIEW, uuid.uuid4(), GERMAN_REVIEW)

    assert _translate(db, [review], "de") == {}
    assert provider.calls == []


def test_cache_only_mode_never_calls_the_provider(
    db: Session, provider: FakeProvider
) -> None:
    cached, fresh = _source(), _source("Tax adviser for expats.")
    _translate(db, [cached])

    result = _translate(db, [cached, fresh], translate_missing=False)

    assert result == {cached.key: f"DE: {ENGLISH_BIO}"}
    assert len(provider.calls) == 1


def test_unconfigured_provider_shows_originals(db: Session) -> None:
    # The autouse conftest fixture leaves the provider unconfigured.
    assert _translate(db, [_source()]) == {}


def test_limits_length_and_count_per_request(
    db: Session, provider: FakeProvider
) -> None:
    too_long = _source("word " * (svc.MAX_SOURCE_CHARS // 5 + 1))
    many = [_source(f"Bio number {i}.") for i in range(svc.MAX_NEW_PER_REQUEST + 2)]

    result = _translate(db, [too_long, *many])

    assert too_long.key not in result
    assert len(result) == svc.MAX_NEW_PER_REQUEST
    assert len(provider.calls) == svc.MAX_NEW_PER_REQUEST


def test_unsupported_target_language_is_ignored(
    db: Session, provider: FakeProvider
) -> None:
    assert _translate(db, [_source()], "fr") == {}
    assert provider.calls == []


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (GERMAN_REVIEW, "de"),
        ("Very helpful with the purchase and the notary, I can recommend her.", "en"),
        ("Notar.", None),
    ],
)
def test_guess_language(text: str, expected: str | None) -> None:
    assert svc.guess_language(text) == expected


def test_result_from_model_rejects_runaway_output() -> None:
    source = _source("Short bio.")
    raw = {"source_language": "en", "translated_text": "x" * 1000}
    assert svc._result_from_model(source, raw, "de") is None


def test_call_claude_reads_the_tool_answer() -> None:
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    block = SimpleNamespace(
        type="tool_use", input={"source_language": "en", "translated_text": "Hallo"}
    )
    client = MagicMock()
    client.messages.create.return_value = SimpleNamespace(content=[block])

    assert svc._call_claude(client, "Hello", "de") == {
        "source_language": "en",
        "translated_text": "Hallo",
    }
    kwargs = client.messages.create.call_args.kwargs
    assert "into German" in kwargs["messages"][0]["content"]
    assert "<text>\nHello\n</text>" in kwargs["messages"][0]["content"]


def test_call_claude_without_tool_answer_raises() -> None:
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    client = MagicMock()
    client.messages.create.return_value = SimpleNamespace(
        content=[SimpleNamespace(type="text", text="Hallo")]
    )
    with pytest.raises(ValueError):
        svc._call_claude(client, "Hello", "de")
