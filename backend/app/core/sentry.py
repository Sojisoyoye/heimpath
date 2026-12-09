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
# Breadcrumb categories whose ``data`` carries URLs, query strings or SQL params.
_SENSITIVE_BREADCRUMB_CATEGORIES = ("httplib", "http", "query", "redis")


def _strip_query(url: str) -> str:
    """Drop the query string and fragment from a URL (search terms, filenames)."""
    return url.split("?", 1)[0].split("#", 1)[0]


def _scrub_request(request: dict[str, Any]) -> None:
    if "data" in request:
        request["data"] = _REDACTED
    request.pop("cookies", None)
    if request.get("query_string"):
        request["query_string"] = _REDACTED
    if isinstance(request.get("url"), str):
        request["url"] = _strip_query(request["url"])
    headers = request.get("headers")
    if isinstance(headers, dict):
        for name in list(headers):
            if name.lower() in ("cookie", "authorization"):
                headers[name] = _REDACTED


def _scrub_breadcrumbs(event: dict[str, Any]) -> None:
    breadcrumbs = event.get("breadcrumbs")
    values = breadcrumbs.get("values") if isinstance(breadcrumbs, dict) else breadcrumbs
    for crumb in values or []:
        if not isinstance(crumb, dict):
            continue
        if crumb.get("category") in _SENSITIVE_BREADCRUMB_CATEGORIES:
            crumb.pop("data", None)


def _scrub_extra(event: dict[str, Any]) -> None:
    """Keep only identifier keys (``*_id``) in ``extra``; drop everything else."""
    extra = event.get("extra")
    if isinstance(extra, dict):
        event["extra"] = {
            key: value for key, value in extra.items() if key.endswith("_id")
        }


def scrub_event(event: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any]:
    """Remove personal data from a Sentry error or transaction event.

    Strips request bodies, cookies, auth headers, query strings, URL queries,
    sensitive breadcrumb data, non-identifier ``extra`` values and frame locals.
    """
    request = event.get("request")
    if isinstance(request, dict):
        _scrub_request(request)
    _scrub_breadcrumbs(event)
    _scrub_extra(event)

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
        before_send_transaction=scrub_event,
    )
