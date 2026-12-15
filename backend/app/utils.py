import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import emails  # type: ignore
import jwt
from jinja2 import Environment, FileSystemLoader, select_autoescape
from jwt.exceptions import InvalidTokenError

from app.core import security
from app.core.config import settings
from app.email_i18n import email_copy, fill, plural

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@dataclass
class EmailData:
    html_content: str
    subject: str


_jinja_env = Environment(
    loader=FileSystemLoader(Path(__file__).parent / "email-templates" / "build"),
    autoescape=select_autoescape(default=True, default_for_string=True),
)


# Shareable one-liner shown in every email footer (audit §1, principle 30).
EMAIL_FOOTER_ONE_LINER: str = email_copy("footer", "en")["one_liner"]


def email_footer_context(language: str | None = None) -> dict[str, Any]:
    """Values for the shared email footer: one-liner, legal address, Imprint.

    The address comes from the LEGAL_ENTITY_* settings via seller_details(),
    the same source as the /terms page and the pass order confirmation.
    The footer's words (``ft``) are in ``language``.
    """
    from app.core.passes import seller_details

    seller = seller_details()
    return {
        "footer_brand": settings.PROJECT_NAME,
        "ft": fill(email_copy("footer", language)),
        "legal_name": seller["name"],
        "legal_address": seller["address"],
        "imprint_url": f"{settings.FRONTEND_HOST.rstrip('/')}/imprint",
        # Transactional emails have no unsubscribe link; callers override it.
        "unsubscribe_url": None,
    }


def render_email_template(
    *, template_name: str, context: dict[str, Any], language: str | None = None
) -> str:
    """Render a compiled email template; the footer values are filled in.

    ``context["t"]`` holds the email's own words (see app.email_i18n);
    ``language`` picks the footer's.
    """
    template = _jinja_env.get_template(template_name)
    return template.render({**email_footer_context(language), **context})


def render_email_template_string(source: str, context: dict[str, Any]) -> str:
    """Render a template given as a string (values are HTML-escaped)."""
    return _jinja_env.from_string(source).render(context)


def send_email(
    *,
    email_to: str,
    subject: str = "",
    html_content: str = "",
    unsubscribe_url: str | None = None,
    reply_to: str | None = None,
) -> None:
    """Send an email. ``unsubscribe_url`` becomes the List-Unsubscribe header
    and must accept the RFC 8058 one-click POST (see unsubscribe_links).
    ``reply_to`` sets Reply-To (Resend only; other transports ignore it)."""
    assert settings.emails_enabled, "no provided configuration for email variables"

    if settings.resend_enabled:
        _send_email_resend(
            email_to=email_to,
            subject=subject,
            html_content=html_content,
            unsubscribe_url=unsubscribe_url,
            reply_to=reply_to,
        )
    elif settings.sendgrid_enabled:
        _send_email_sendgrid(
            email_to=email_to,
            subject=subject,
            html_content=html_content,
            unsubscribe_url=unsubscribe_url,
        )
    else:
        _send_email_smtp(
            email_to=email_to,
            subject=subject,
            html_content=html_content,
        )


def _send_email_resend(
    *,
    email_to: str,
    subject: str,
    html_content: str,
    unsubscribe_url: str | None = None,
    reply_to: str | None = None,
) -> None:
    """Send email via Resend API (preferred — resend.com, free tier 3k/month)."""
    import resend

    resend.api_key = settings.RESEND_API_KEY
    from_address = (
        f"{settings.EMAILS_FROM_NAME} <{settings.EMAILS_FROM_EMAIL}>"
        if settings.EMAILS_FROM_NAME
        else str(settings.EMAILS_FROM_EMAIL)
    )
    params: resend.Emails.SendParams = {
        "from": from_address,
        "to": [email_to],
        "subject": subject,
        "html": html_content,
    }
    if reply_to:
        params["reply_to"] = reply_to
    if unsubscribe_url:
        params["headers"] = {
            "List-Unsubscribe": f"<{unsubscribe_url}>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
    email = resend.Emails.send(params)
    logger.info("Resend email id: %s", email.get("id"))


def _send_email_sendgrid(
    *,
    email_to: str,
    subject: str,
    html_content: str,
    unsubscribe_url: str | None = None,
) -> None:
    """Send email via SendGrid API."""
    from sendgrid import SendGridAPIClient
    from sendgrid.helpers.mail import Header, Mail

    message = Mail(
        from_email=(settings.EMAILS_FROM_EMAIL, settings.EMAILS_FROM_NAME),
        to_emails=email_to,
        subject=subject,
        html_content=html_content,
    )
    if unsubscribe_url:
        message.header = [
            Header("List-Unsubscribe", f"<{unsubscribe_url}>"),
            Header("List-Unsubscribe-Post", "List-Unsubscribe=One-Click"),
        ]

    sg = SendGridAPIClient(settings.SENDGRID_API_KEY)
    response = sg.send(message)
    logger.info("SendGrid response: %s", response.status_code)


def _send_email_smtp(
    *,
    email_to: str,
    subject: str,
    html_content: str,
) -> None:
    """Send email via SMTP (legacy fallback)."""
    message = emails.Message(
        subject=subject,
        html=html_content,
        mail_from=(settings.EMAILS_FROM_NAME, settings.EMAILS_FROM_EMAIL),
    )
    smtp_options: dict[str, Any] = {
        "host": settings.SMTP_HOST,
        "port": settings.SMTP_PORT,
        "timeout": 10,
    }
    if settings.SMTP_TLS:
        smtp_options["tls"] = True
    elif settings.SMTP_SSL:
        smtp_options["ssl"] = True
    if settings.SMTP_USER:
        smtp_options["user"] = settings.SMTP_USER
    if settings.SMTP_PASSWORD:
        smtp_options["password"] = settings.SMTP_PASSWORD
    response = message.send(to=email_to, smtp=smtp_options)
    logger.info("SMTP email result: %s", response)


def generate_test_email(email_to: str) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - Test email"
    html_content = render_email_template(
        template_name="test_email.html",
        context={"project_name": settings.PROJECT_NAME, "email": email_to},
    )
    return EmailData(html_content=html_content, subject=subject)


def _with_expiry(strings: dict[str, Any], valid_hours: int) -> dict[str, Any]:
    """The strings plus ``expires``: 'The link expires in {valid_hours} hours.'"""
    key = "expires_hours_one" if valid_hours == 1 else "expires_hours_other"
    return {**strings, "expires": strings[key]}


def generate_reset_password_email(
    email_to: str, email: str, token: str, language: str | None = None
) -> EmailData:
    strings = email_copy("reset_password", language)
    values = {"project_name": settings.PROJECT_NAME, "username": email}
    valid_hours = settings.EMAIL_RESET_TOKEN_EXPIRE_HOURS
    html_content = render_email_template(
        template_name="reset_password.html",
        context={
            "t": fill(
                _with_expiry(strings, valid_hours), **values, valid_hours=valid_hours
            ),
            "email": email_to,
            "link": f"{settings.FRONTEND_HOST}/reset-password?token={token}",
        },
        language=language,
    )
    return EmailData(
        html_content=html_content, subject=strings["subject"].format(**values)
    )


def _duration_text(hours: int, strings: dict[str, Any]) -> str:
    """'7 days' for whole days, else '5 hours' (in the strings' language)."""
    if hours >= 24 and hours % 24 == 0:
        return plural(strings, "days", hours // 24)
    return plural(strings, "hours", hours)


def generate_new_account_email(
    email_to: str, username: str, token: str, language: str | None = None
) -> EmailData:
    """Email for an admin-created account: a set-password link, no password.

    The token comes from password_reset_service, so the link opens the normal
    /reset-password page.
    """
    strings = email_copy("new_account", language)
    values = {"project_name": settings.PROJECT_NAME, "username": username}
    valid_for = _duration_text(settings.EMAIL_NEW_ACCOUNT_TOKEN_EXPIRE_HOURS, strings)
    html_content = render_email_template(
        template_name="new_account.html",
        context={
            "t": fill(strings, **values, valid_for=valid_for),
            "email": email_to,
            "link": f"{settings.FRONTEND_HOST.rstrip('/')}/reset-password?token={token}",
        },
        language=language,
    )
    return EmailData(
        html_content=html_content, subject=strings["subject"].format(**values)
    )


def generate_unsubscribe_token(user_id: uuid.UUID, notification_type: str) -> str:
    """Generate a JWT for one-click email unsubscribe.

    Args:
        user_id: The user to unsubscribe.
        notification_type: The notification type value to disable.

    Returns:
        Signed JWT string valid for 90 days.
    """
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=90)
    payload = {
        "exp": expires,
        "nbf": now,
        "sub": str(user_id),
        "type": notification_type,
        "purpose": "unsubscribe",
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=security.ALGORITHM)


def unsubscribe_links(user_id: uuid.UUID, notification_type: str) -> tuple[str, str]:
    """(page link for the email footer, one-click URL for List-Unsubscribe).

    The footer link opens the /unsubscribe page. The List-Unsubscribe header
    points at the backend endpoint, which accepts the RFC 8058 one-click POST.
    """
    token = generate_unsubscribe_token(user_id, notification_type)
    page = f"{settings.FRONTEND_HOST.rstrip('/')}/unsubscribe?token={token}"
    one_click = (
        f"{settings.backend_url.rstrip('/')}{settings.API_V1_STR}"
        f"/notifications/unsubscribe/one-click?token={token}"
    )
    return page, one_click


def verify_unsubscribe_token(token: str) -> dict[str, str] | None:
    """Verify an unsubscribe JWT and return its claims.

    Returns:
        Dict with ``user_id`` and ``notification_type``, or None if invalid.
    """
    try:
        decoded = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        if decoded.get("purpose") != "unsubscribe":
            return None
        return {
            "user_id": decoded["sub"],
            "notification_type": decoded["type"],
        }
    except (InvalidTokenError, KeyError):
        return None


def generate_email_verification_email(
    email_to: str,
    token: str,
    valid_hours: int = 24,
    language: str | None = None,
) -> EmailData:
    """Generate email verification email content.

    Args:
        email_to: Recipient email address.
        token: Verification token.
        valid_hours: Hours until token expires.
        language: The recipient's language; English if unknown.

    Returns:
        EmailData with subject and HTML content.
    """
    strings = email_copy("verify_email", language)
    html_content = render_email_template(
        template_name="verify_email.html",
        context={
            "t": fill(
                _with_expiry(strings, valid_hours),
                email=email_to,
                project_name=settings.PROJECT_NAME,
                valid_hours=valid_hours,
            ),
            "link": f"{settings.FRONTEND_HOST}/verify-email?token={token}",
        },
        language=language,
    )
    return EmailData(html_content=html_content, subject=strings["subject"])
