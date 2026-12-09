"""Tests for Sentry PII scrubbing."""

from unittest.mock import patch

from app.core import sentry
from app.core.sentry import scrub_event


def test_scrub_event_removes_request_body_cookies_and_auth() -> None:
    event = {
        "request": {
            "data": {"text": "Verkäufer: Max Mustermann, IBAN DE89..."},
            "cookies": {"access_token": "abc"},
            "headers": {"Authorization": "Bearer x", "Cookie": "a=b", "Accept": "*/*"},
        }
    }

    scrubbed = scrub_event(event, {})

    assert scrubbed["request"]["data"] == "[Filtered]"
    assert "cookies" not in scrubbed["request"]
    assert scrubbed["request"]["headers"]["Authorization"] == "[Filtered]"
    assert scrubbed["request"]["headers"]["Cookie"] == "[Filtered]"
    assert scrubbed["request"]["headers"]["Accept"] == "*/*"


def test_scrub_event_drops_frame_local_variables() -> None:
    event = {
        "exception": {
            "values": [
                {
                    "stacktrace": {
                        "frames": [{"function": "f", "vars": {"text": "Mustermann"}}]
                    }
                }
            ]
        }
    }

    scrubbed = scrub_event(event, {})

    frame = scrubbed["exception"]["values"][0]["stacktrace"]["frames"][0]
    assert "vars" not in frame
    assert frame["function"] == "f"


def test_scrub_event_tolerates_minimal_events() -> None:
    assert scrub_event({"message": "x"}, {}) == {"message": "x"}


def test_init_sentry_disables_pii_and_registers_scrubber() -> None:
    with (
        patch.object(
            sentry.settings, "SENTRY_DSN", "https://key@o0.ingest.sentry.io/1"
        ),
        patch.object(sentry.settings, "ENVIRONMENT", "production"),
        patch("app.core.sentry.sentry_sdk.init") as mock_init,
    ):
        sentry.init_sentry()

    kwargs = mock_init.call_args.kwargs
    assert kwargs["send_default_pii"] is False
    assert kwargs["max_request_body_size"] == "never"
    assert kwargs["include_local_variables"] is False
    assert kwargs["before_send"] is scrub_event


def test_init_sentry_skipped_in_local() -> None:
    with (
        patch.object(sentry.settings, "ENVIRONMENT", "local"),
        patch("app.core.sentry.sentry_sdk.init") as mock_init,
    ):
        sentry.init_sentry()

    mock_init.assert_not_called()
