"""The request language dependency (task #323)."""

import pytest

from app.api.deps import accepted_language


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        ("de", "de"),
        ("de-DE,de;q=0.9,en;q=0.8", "de"),
        ("en-GB,en;q=0.9,de;q=0.8", "en"),
        ("fr-FR,fr;q=0.9,de;q=0.5", "de"),
        ("en;q=0.4, de;q=0.7", "de"),
        ("de_AT", "de"),
        ("de;q=0,en", "en"),
        ("de;q=abc,en;q=0.1", "en"),
        ("fr", None),
        ("*", None),
        ("", None),
        (None, None),
    ],
)
def test_accepted_language(header: str | None, expected: str | None) -> None:
    assert accepted_language(header) == expected
