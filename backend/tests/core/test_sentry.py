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


def test_scrub_event_removes_query_string_and_url_query() -> None:
    event = {
        "request": {
            "url": "https://api.example.com/api/v1/documents?search=Kaufvertrag_Mueller",
            "query_string": "search=Kaufvertrag_Mueller",
        }
    }

    scrubbed = scrub_event(event, {})

    assert scrubbed["request"]["url"] == "https://api.example.com/api/v1/documents"
    assert scrubbed["request"]["query_string"] == "[Filtered]"


def test_scrub_event_drops_sensitive_breadcrumb_data() -> None:
    event = {
        "breadcrumbs": {
            "values": [
                {"category": "httplib", "data": {"url": "https://x/?q=Mueller"}},
                {"category": "query", "data": {"params": ["Mueller"]}},
                {"category": "ui.click", "data": {"target": "button"}},
                {
                    "category": "redis",
                    "message": "GET rate_limit:attempts:max@example.com",
                },
            ]
        }
    }

    crumbs = scrub_event(event, {})["breadcrumbs"]["values"]

    assert "data" not in crumbs[0]
    assert "data" not in crumbs[1]
    assert crumbs[2]["data"] == {"target": "button"}
    assert crumbs[3]["message"] == "[Filtered]"


def test_scrub_event_redacts_redis_and_http_spans() -> None:
    event = {
        "type": "transaction",
        "spans": [
            {
                "op": "db.redis",
                "description": "INCR rate_limit:attempts:max@example.com",
                "data": {"db.redis.key": "rate_limit:attempts:max@example.com"},
            },
            {
                "op": "http.client",
                "description": "GET https://api.example.com/search?q=Mueller",
                "data": {
                    "url": "https://api.example.com/search?q=Mueller",
                    "http.query": "q=Mueller",
                },
            },
            {"op": "db", "description": "SELECT document.id FROM document"},
        ],
    }

    spans = scrub_event(event, {})["spans"]

    assert spans[0]["description"] == "[Filtered]"
    assert "db.redis.key" not in spans[0]["data"]
    assert spans[1]["description"] == "GET https://api.example.com/search"
    assert spans[1]["data"] == {"url": "https://api.example.com/search"}
    assert spans[2]["description"] == "SELECT document.id FROM document"


def test_scrub_event_keeps_only_identifier_extras() -> None:
    event = {
        "extra": {
            "document_id": "123",
            "user_id": "456",
            "filename": "Kaufvertrag_Mueller.pdf",
        }
    }

    scrubbed = scrub_event(event, {})

    assert scrubbed["extra"] == {"document_id": "123", "user_id": "456"}


def test_scrub_event_keeps_allowlisted_extras_and_celery_task_name() -> None:
    event = {
        "extra": {
            "max_retries": 3,
            "celery-job": {
                "task_name": "app.tasks.document_tasks.process_document_task",
                "args": ["Kaufvertrag_Mueller.pdf"],
                "kwargs": {"email": "max@example.com"},
            },
            "email": "max@example.com",
        }
    }

    scrubbed = scrub_event(event, {})

    assert scrubbed["extra"] == {
        "max_retries": 3,
        "celery-job": {"task_name": "app.tasks.document_tasks.process_document_task"},
    }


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
    assert kwargs["before_send_transaction"] is scrub_event


def test_init_sentry_skipped_in_local() -> None:
    with (
        patch.object(sentry.settings, "ENVIRONMENT", "local"),
        patch("app.core.sentry.sentry_sdk.init") as mock_init,
    ):
        sentry.init_sentry()

    mock_init.assert_not_called()
