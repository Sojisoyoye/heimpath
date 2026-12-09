"""Sentry configuration that keeps uploaded-document content out of events.

Uploaded contracts contain personal data (names, addresses, bank details).
Request bodies, cookies and local variables can carry that data into error
events, so they are disabled at the SDK level and stripped again in
``before_send`` as a second line of defence.
"""

from typing import Any

import sentry_sdk

from app.core.config import settings

_REDACTED = "[Filtered]"


def scrub_event(event: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any]:
    """Remove request bodies, cookies and frame locals from a Sentry event."""
    request = event.get("request")
    if isinstance(request, dict):
        if "data" in request:
            request["data"] = _REDACTED
        request.pop("cookies", None)
        headers = request.get("headers")
        if isinstance(headers, dict):
            for name in list(headers):
                if name.lower() in ("cookie", "authorization"):
                    headers[name] = _REDACTED

    for exception in (event.get("exception") or {}).get("values") or []:
        for frame in (exception.get("stacktrace") or {}).get("frames") or []:
            frame.pop("vars", None)
    return event


def init_sentry() -> None:
    """Initialise Sentry for staging/production when a DSN is configured."""
    if not settings.SENTRY_DSN or settings.ENVIRONMENT not in ("staging", "production"):
        return
    sentry_sdk.init(
        dsn=str(settings.SENTRY_DSN),
        environment=settings.ENVIRONMENT,
        enable_tracing=True,
        traces_sample_rate=1.0 if settings.ENVIRONMENT == "staging" else 0.1,
        send_default_pii=False,
        max_request_body_size="never",
        include_local_variables=False,
        before_send=scrub_event,
    )
