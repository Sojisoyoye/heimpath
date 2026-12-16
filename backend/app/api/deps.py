import logging
from collections.abc import AsyncGenerator, Generator
from typing import Annotated, NoReturn

import jwt
import sentry_sdk
from fastapi import Depends, Header, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeoutError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import Session

from app.core import security
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.db import engine, get_pool_stats
from app.email_i18n import DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, resolve_language
from app.models import TokenPayload, User
from app.services import rate_limit_service, turnstile_service
from app.services.share_link_service import PUBLIC_SHARE_HEADERS

CREDENTIALS_INVALID_DETAIL = "Could not validate credentials"

logger = logging.getLogger(__name__)

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token"
)

reusable_oauth2_optional = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token",
    auto_error=False,
)


def _raise_statement_timeout(exc: OperationalError) -> NoReturn:
    """Log DB statement timeout to Sentry at WARNING and raise HTTP 504."""
    logger.warning("DB statement timeout: %s", exc)
    with sentry_sdk.new_scope() as scope:
        scope.set_tag("error_type", "statement_timeout")
        sentry_sdk.capture_exception(exc)
    raise HTTPException(
        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
        detail="Database query timed out. Please try again later.",
    ) from exc


def _raise_pool_exhausted(stats: dict[str, int]) -> NoReturn:
    """Log pool exhaustion to Sentry and raise HTTP 503 with Retry-After."""
    logger.warning(
        "DB pool exhausted: checked_out=%d/%d",
        stats["checked_out"],
        stats["effective_max_per_worker"],
    )
    with sentry_sdk.new_scope() as scope:
        scope.set_context("pool", stats)
        sentry_sdk.capture_message("DB pool exhausted", level="warning")
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Service temporarily unavailable — please retry in a moment",
        headers={"Retry-After": str(settings.POOL_EXHAUSTION_BACKOFF_SECONDS)},
    )


def get_db() -> Generator[Session, None, None]:
    # Pre-check: fail immediately when pool is at capacity rather than
    # queuing for up to pool_timeout (30 s) waiting for a slot to free up.
    stats = get_pool_stats()
    if stats["checked_out"] >= stats["effective_max_per_worker"]:
        _raise_pool_exhausted(stats)
    try:
        with Session(engine) as session:
            try:
                yield session
            except OperationalError as exc:
                if "statement timeout" in str(exc).lower():
                    _raise_statement_timeout(exc)
                raise
    except PoolTimeoutError:
        # Fallback for the race between pre-check and session acquisition.
        _raise_pool_exhausted(get_pool_stats())


async def get_async_db() -> AsyncGenerator[AsyncSession, None]:
    """Provide async database session dependency."""
    try:
        async with AsyncSessionLocal() as session:
            try:
                yield session
            except OperationalError as exc:
                if "statement timeout" in str(exc).lower():
                    _raise_statement_timeout(exc)
                raise
            finally:
                await session.close()
    except PoolTimeoutError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service temporarily unavailable — please retry in a moment",
            headers={"Retry-After": str(settings.POOL_EXHAUSTION_BACKOFF_SECONDS)},
        )


SessionDep = Annotated[Session, Depends(get_db)]
AsyncSessionDep = Annotated[AsyncSession, Depends(get_async_db)]
# Kept for Swagger UI compatibility (Bearer token via OAuth2 flow)
TokenDep = Annotated[str, Depends(reusable_oauth2)]


def _resolve_token(
    request: Request,
    bearer: Annotated[str | None, Depends(reusable_oauth2_optional)] = None,
) -> str | None:
    """Return the best available access token: Bearer header first, then cookie.

    Reading the cookie via ``request.cookies`` (not via FastAPI's ``Cookie()``
    parameter type) prevents the cookie from being documented in the OpenAPI
    schema, which would pollute every endpoint's generated SDK input type.

    A state-changing request authenticated by the cookie must also carry
    X-Requested-With (see :func:`check_cookie_csrf`).
    """
    if bearer:
        return bearer
    token = request.cookies.get("access_token")
    if token:
        check_cookie_csrf(request)
    return token


def get_current_user(
    session: SessionDep,
    token: Annotated[str | None, Depends(_resolve_token)] = None,
) -> User:
    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        # Reject refresh tokens — only access tokens are valid here
        if payload.get("type") == "refresh":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=CREDENTIALS_INVALID_DETAIL,
            )
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=CREDENTIALS_INVALID_DETAIL,
        )
    user = session.get(User, token_data.sub)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    # A password change or reset signs out sessions issued before it.
    if security.token_revoked_by_password_change(payload, user.password_changed_at):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=CREDENTIALS_INVALID_DETAIL,
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_optional_current_user(
    session: SessionDep,
    token: Annotated[str | None, Depends(_resolve_token)] = None,
) -> User | None:
    """Return the current user if a valid token is provided, otherwise None."""
    if not token:
        return None
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        # Reject refresh tokens
        if payload.get("type") == "refresh":
            return None
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        return None
    user = session.get(User, token_data.sub)
    if not user or not user.is_active:
        return None
    if security.token_revoked_by_password_change(payload, user.password_changed_at):
        return None
    return user


OptionalCurrentUser = Annotated[User | None, Depends(get_optional_current_user)]


def accepted_language(header: str | None) -> str | None:
    """The most preferred supported language in an Accept-Language header.

    "de-DE,de;q=0.9,en;q=0.8" -> "de"; "fr" -> None. Ties keep header order.
    """
    choices: list[tuple[float, int, str]] = []
    for index, part in enumerate((header or "").split(",")):
        tag, _, params = part.partition(";")
        code = tag.strip().lower().replace("_", "-").split("-")[0]
        if code not in SUPPORTED_LANGUAGES:
            continue
        quality = 1.0
        params = params.strip().lower()
        if params.startswith("q="):
            try:
                quality = float(params[2:])
            except ValueError:
                continue
        if quality > 0:
            choices.append((-quality, index, code))
    return min(choices)[2] if choices else None


def get_request_language(request: Request, user: OptionalCurrentUser) -> str:
    """The language to answer in (task #323).

    The request's Accept-Language when it names a supported language (the app
    sends its current language), else the signed-in user's saved language,
    else English. Read from ``request.headers`` so the header stays out of the
    OpenAPI schema and the generated client.
    """
    language = accepted_language(request.headers.get("accept-language"))
    if language:
        return language
    if user is not None:
        return resolve_language(user.preferred_language)
    return DEFAULT_LANGUAGE


RequestLanguage = Annotated[str, Depends(get_request_language)]


def get_optional_current_user_or_401(
    request: Request,
    session: SessionDep,
    token: Annotated[str | None, Depends(_resolve_token)] = None,
) -> User | None:
    """None for anonymous visitors; 401 when a signed-in session needs a refresh.

    For public endpoints whose answer depends on the plan (the evaluation's
    free part vs. the full report): a pass holder whose access token expired
    must get a 401, so the client refreshes the token, instead of a silently
    reduced anonymous answer. That covers an invalid or expired token, and
    no access token at all while a refresh_token cookie is present: the
    access_token cookie expires with the token, so the browser drops it.
    """
    if not token:
        if request.cookies.get("refresh_token"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Access token expired",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return None
    user = get_optional_current_user(session, token)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


OptionalCurrentUserOr401 = Annotated[
    User | None, Depends(get_optional_current_user_or_401)
]


def get_current_active_superuser(current_user: CurrentUser) -> User:
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403, detail="The user doesn't have enough privileges"
        )
    return current_user


CONTENT_CACHE_HEADERS = {
    "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
    "Vary": "Accept-Language",
}


def content_cache_headers(response: Response) -> None:
    """Let the browser reuse public reference content for a few minutes.

    Glossary, law and article listings change only when the content is
    reseeded. ``private`` keeps shared caches out (the language can come from
    the signed-in user), and ``Vary`` keys the copy by the requested language.
    Routes whose answer depends on the user (bookmarks, ratings) must not use
    this.
    """
    response.headers.update(CONTENT_CACHE_HEADERS)


def public_share_headers(response: Response) -> None:
    """Mark a public share-link response as uncacheable and unindexable.

    Shared views are private links that their owner can revoke at any time:
    no browser, proxy or CDN may keep a copy, and search engines must not
    index them.
    """
    response.headers.update(PUBLIC_SHARE_HEADERS)


def share_view_rate_limit(request: Request) -> None:
    """Limit public share-link lookups per client IP (429 past the cap).

    Share ids are random, but the lookups need no login, so this caps how fast
    one client can guess. Fails open when Redis is down, like the other limits.
    """
    client_ip = request.client.host if request.client else None
    if not client_ip:
        return
    info = rate_limit_service.record_share_view(client_ip)
    if info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            info, rate_limit_service.SHARE_VIEW_LOCKOUT
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again in a minute.",
            headers={"Retry-After": str(retry_after), **PUBLIC_SHARE_HEADERS},
        )


_ALWAYS_ALLOWED_METHODS = frozenset({"GET", "HEAD", "OPTIONS", "DELETE"})


def require_pass_for_changes(request: Request, current_user: CurrentUser) -> None:
    """Router dependency: changes need the HeimPath Pass (task #312).

    Superusers and legacy subscribers pass via ``has_paid_access``. Reading
    (GET/HEAD) and DELETE are always allowed, so people without a pass can
    still see, export and remove their own data (GDPR Art. 15, 17, 20).
    Raises 402 with ``code="pass_required"``.
    """
    from app.services.entitlements import has_paid_access  # avoid import cycle

    if request.method in _ALWAYS_ALLOWED_METHODS or has_paid_access(current_user):
        return
    raise HTTPException(
        status_code=status.HTTP_402_PAYMENT_REQUIRED,
        detail={
            "code": "pass_required",
            "message": "This feature needs the HeimPath Pass.",
        },
    )


async def require_turnstile(
    request: Request,
    x_turnstile_token: Annotated[str | None, Header()] = None,
) -> None:
    """Refuse a signup without a valid Cloudflare Turnstile token.

    A no-op while ``TURNSTILE_SECRET_KEY`` is unset. See turnstile_service.
    """
    client_ip = request.client.host if request.client else None
    if not await turnstile_service.verify(x_turnstile_token, client_ip):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=turnstile_service.CAPTCHA_FAILED_DETAIL,
        )


CSRF_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS", "TRACE"})
CSRF_FAILED_DETAIL = "Missing required X-Requested-With header."


def check_cookie_csrf(request: Request) -> None:
    """Refuse a cookie-authenticated change without X-Requested-With (403).

    Called wherever a session cookie authenticates a request: every route that
    resolves the user from the ``access_token`` cookie (``_resolve_token``),
    and ``/auth/refresh`` and ``/auth/logout`` for the ``refresh_token``
    cookie. A cross-site page can make the browser send cookies with a plain
    form POST, but it cannot add a custom header without a CORS preflight,
    which CORS refuses for other origins. The app's API client sends the header
    on every call. Requests authenticated by an Authorization header never get
    here, and routes that use no session cookie (login, register, the Stripe
    webhook) are not affected.
    """
    if request.method in CSRF_SAFE_METHODS:
        return
    if not request.headers.get("x-requested-with"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=CSRF_FAILED_DETAIL,
        )


def require_csrf_header(request: Request) -> None:
    """Require X-Requested-With on cookie-authenticated multipart mutations.

    HTML forms can submit multipart/form-data cross-site without a CORS
    preflight (relevant if COOKIE_SAMESITE=none is enabled for cross-site
    previews). Requests authenticated via an Authorization header are immune
    to cookie CSRF, so only cookie-backed calls must carry X-Requested-With.
    Runs before the upload is read; ``_resolve_token`` applies the same rule
    to every other cookie-authenticated change.
    """
    has_auth_header = bool(request.headers.get("authorization"))
    has_auth_cookie = bool(request.cookies.get("access_token"))
    if has_auth_cookie and not has_auth_header:
        check_cookie_csrf(request)
