"""Cloudflare Turnstile check for signups.

Bots were creating accounts with made-up addresses, so every signup sent a
verification email that bounced and hurt the sending reputation. The signup
form gets a Turnstile token from Cloudflare; the backend checks it with
Cloudflare's siteverify API before it creates an account.

Without ``TURNSTILE_SECRET_KEY`` (local development, CI) the check is off.
When Cloudflare cannot be reached the signup goes through: an outage there
must not lock real people out, and the rate limits still apply.
"""

import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
SITEVERIFY_TIMEOUT_SECONDS = 5.0

CAPTCHA_FAILED_DETAIL = {
    "code": "captcha_failed",
    "message": "We could not confirm you are not a bot. Please try again.",
}


def is_enabled() -> bool:
    """Whether signups need a Turnstile token."""
    return bool(settings.TURNSTILE_SECRET_KEY)


async def _post_siteverify(data: dict[str, str]) -> httpx.Response:
    async with httpx.AsyncClient(timeout=SITEVERIFY_TIMEOUT_SECONDS) as client:
        return await client.post(SITEVERIFY_URL, data=data)


async def verify(token: str | None, remote_ip: str | None) -> bool:
    """Return whether the request may go on.

    Args:
        token: The Turnstile token the signup form sent.
        remote_ip: The visitor's IP address, passed on to Cloudflare.

    Returns:
        True when Turnstile is off, the token is valid, or Cloudflare could not
        be reached; False when the token is missing or Cloudflare refused it.
    """
    secret = settings.TURNSTILE_SECRET_KEY
    if not secret:
        return True
    if not token or not token.strip():
        return False

    data = {"secret": secret, "response": token}
    if remote_ip:
        data["remoteip"] = remote_ip
    try:
        response = await _post_siteverify(data)
    except httpx.HTTPError:
        logger.warning("Turnstile siteverify unreachable; letting signup through")
        return True
    if response.status_code != 200:
        logger.warning(
            "Turnstile siteverify returned %s; letting signup through",
            response.status_code,
        )
        return True

    body = response.json()
    if body.get("success") is True:
        return True
    logger.info("Turnstile refused a signup: %s", body.get("error-codes"))
    return False
