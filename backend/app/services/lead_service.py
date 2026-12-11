"""Checklist lead magnet with double opt-in (task #315).

Flow:
1. POST /leads stores the email with the consent wording and sends a
   confirmation link. Nothing else is sent until the link is used.
2. The link confirms the lead and sends the checklist download email, which
   carries an unsubscribe link (and a List-Unsubscribe header).
3. Confirming also enrolls the lead in the five-email drip sequence
   (lead_drip_service, #316).
4. Unsubscribing records ``unsubscribed_at``; no further emails go out.

Tokens are signed JWTs with a ``purpose`` claim, like the notification
unsubscribe tokens, so no token column is needed.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from jwt.exceptions import InvalidTokenError
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core import security
from app.core.config import settings
from app.email_i18n import email_copy, fill, resolve_language
from app.models import Lead
from app.utils import EmailData, render_email_template, send_email

logger = logging.getLogger(__name__)

CHECKLIST_TITLE: str = email_copy("lead_checklist", "en")["checklist_title"]
CHECKLIST_FILE = "heimpath-expat-buying-checklist-2026.pdf"
# The checklist PDF per language, built by frontend/scripts/build-checklist-pdf.mjs
# (the "file" in scripts/checklist/content.<lang>.json) into public/downloads.
CHECKLIST_FILES = {
    "en": CHECKLIST_FILE,
    "de": "heimpath-checkliste-immobilienkauf-2026.pdf",
}
CONFIRM_VALID_DAYS = 7
UNSUBSCRIBE_VALID_DAYS = 730

# Shown next to the checkbox, in the form page's language, and stored with
# every lead as proof of consent. Change it only together with the frontend
# form and the privacy policy.
CONSENT_TEXT = (
    "Send me the checklist and occasional emails with tips for buying property "
    "in Germany. I can unsubscribe at any time with one click."
)
CONSENT_TEXTS = {
    "en": CONSENT_TEXT,
    "de": (
        "Senden Sie mir die Checkliste und gelegentlich E-Mails mit Tipps zum "
        "Immobilienkauf in Deutschland. Ich kann mich jederzeit mit einem Klick "
        "abmelden."
    ),
}


def consent_text(language: object) -> str:
    """The consent wording in ``language`` (English if unsupported)."""
    return CONSENT_TEXTS[resolve_language(language)]


# Public pages with a German version under /de, for the links in the lead
# emails. Mirrors frontend/src/common/constants/localizedPages.json: German
# recipients get the /de URL, since a public page without the prefix is
# always shown in English.
GERMAN_PAGES = (
    "/",
    "/pricing",
    "/imprint",
    "/privacy",
    "/terms",
    "/glossary",
    "/laws",
    "/articles",
    "/tools",
    "/mortgage-guide",
    "/bank-account-guide",
    "/mortgages",
    "/guides",
    "/checklist",
)
GERMAN_PAGE_PREFIXES = (
    "/articles/",
    "/glossary/",
    "/laws/",
    "/tools/",
    "/mortgages/",
    "/guides/",
    "/checklist/",
)

_PURPOSE_CONFIRM = "lead_confirm"
_PURPOSE_UNSUBSCRIBE = "lead_unsubscribe"


@dataclass
class ConfirmResult:
    download_url: str
    newly_confirmed: bool


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def normalise_email(email: str) -> str:
    return email.strip().lower()


def download_url(language: object = None) -> str:
    """The checklist PDF in ``language`` (English if unsupported)."""
    file = CHECKLIST_FILES[resolve_language(language)]
    return f"{settings.FRONTEND_HOST.rstrip('/')}/downloads/{file}"


# ---------------------------------------------------------------------------
# Tokens
# ---------------------------------------------------------------------------


def _token(lead_id: uuid.UUID, purpose: str, days: int) -> str:
    now = _utcnow()
    payload = {
        "sub": str(lead_id),
        "purpose": purpose,
        "nbf": now,
        "exp": now + timedelta(days=days),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=security.ALGORITHM)


def _read_token(token: str, purpose: str) -> uuid.UUID | None:
    try:
        claims = jwt.decode(token, settings.SECRET_KEY, algorithms=[security.ALGORITHM])
        if claims.get("purpose") != purpose:
            return None
        return uuid.UUID(claims["sub"])
    except (InvalidTokenError, KeyError, ValueError):
        return None


def localized_path(path: str, language: str | None) -> str:
    """``path`` with the /de prefix when the page exists in German."""
    if resolve_language(language) == "de" and (
        path in GERMAN_PAGES or path.startswith(GERMAN_PAGE_PREFIXES)
    ):
        return f"/de{path}"
    return path


def _frontend_url(path: str, language: str | None) -> str:
    return f"{settings.FRONTEND_HOST.rstrip('/')}{localized_path(path, language)}"


def confirm_token(lead_id: uuid.UUID) -> str:
    return _token(lead_id, _PURPOSE_CONFIRM, CONFIRM_VALID_DAYS)


def unsubscribe_token(lead_id: uuid.UUID) -> str:
    return _token(lead_id, _PURPOSE_UNSUBSCRIBE, UNSUBSCRIBE_VALID_DAYS)


def unsubscribe_links(
    lead_id: uuid.UUID, language: str | None = None
) -> tuple[str, str]:
    """(page link for the email footer, one-click URL for List-Unsubscribe).
    The page link is the German page for German leads."""
    token = unsubscribe_token(lead_id)
    page = f"{_frontend_url('/checklist/unsubscribe', language)}?token={token}"
    one_click = (
        f"{settings.backend_url.rstrip('/')}{settings.API_V1_STR}"
        f"/leads/unsubscribe/one-click?token={token}"
    )
    return page, one_click


# ---------------------------------------------------------------------------
# Emails
# ---------------------------------------------------------------------------


def build_confirm_email(lead: Lead) -> EmailData:
    link = (
        f"{_frontend_url('/checklist/confirm', lead.language)}"
        f"?token={confirm_token(lead.id)}"
    )
    strings = email_copy("lead_confirm", lead.language)
    html = render_email_template(
        template_name="lead_confirm.html",
        context={
            "t": fill(
                strings,
                checklist_title=strings["checklist_title"],
                email=lead.email,
                valid_days=CONFIRM_VALID_DAYS,
            ),
            "link": link,
        },
        language=lead.language,
    )
    return EmailData(html_content=html, subject=strings["subject"])


def build_checklist_email(lead: Lead) -> tuple[EmailData, str]:
    """The download email and its one-click unsubscribe URL."""
    page, one_click = unsubscribe_links(lead.id, lead.language)
    strings = email_copy("lead_checklist", lead.language)
    title = strings["checklist_title"]
    html = render_email_template(
        template_name="lead_checklist.html",
        context={
            "t": fill(strings, checklist_title=title),
            "download_url": download_url(lead.language),
            "evaluate_url": f"{settings.FRONTEND_HOST.rstrip('/')}/evaluate",
            "unsubscribe_url": page,
            "unsubscribe_text": strings["lead_unsubscribe"],
        },
        language=lead.language,
    )
    subject = strings["subject"].format(checklist_title=title)
    return EmailData(html_content=html, subject=subject), one_click


def _send(email_to: str, data: EmailData, unsubscribe_url: str | None = None) -> None:
    if not settings.emails_enabled:
        logger.info("emails disabled; not sending %r to a lead", data.subject)
        return
    try:
        send_email(
            email_to=email_to,
            subject=data.subject,
            html_content=data.html_content,
            unsubscribe_url=unsubscribe_url,
        )
    except Exception:
        logger.exception("failed to send %r to a lead", data.subject)


# ---------------------------------------------------------------------------
# Lifecycle
# ---------------------------------------------------------------------------


def request_checklist(
    session: Session,
    *,
    email: str,
    source: str,
    utm: dict[str, Any] | None = None,
    language: str | None = None,
) -> Lead:
    """Store or refresh the lead and send the right email. Commits.

    - New, unconfirmed or previously unsubscribed: (re)record consent and
      send a confirmation link. An unsubscribed lead must confirm again.
    - Already confirmed and subscribed: send the checklist again.

    ``language`` (the form page's) is stored when given, so the emails,
    the drip sequence included, go out in the latest language used.
    """
    email = normalise_email(email)
    now = _utcnow()
    lead = session.execute(select(Lead).where(Lead.email == email)).scalar_one_or_none()

    if lead is not None and lead.confirmed_at and not lead.unsubscribed_at:
        if language is not None and lead.language != resolve_language(language):
            lead.language = resolve_language(language)
            session.commit()
        data, one_click = build_checklist_email(lead)
        _send(lead.email, data, one_click)
        return lead

    if lead is None:
        lead = Lead(id=uuid.uuid4(), email=email)
        session.add(lead)
    if language is not None or lead.language is None:
        lead.language = resolve_language(language)
    lead.source = source[:50]
    # The wording the form showed, in the form page's language.
    lead.consent_text = consent_text(language)
    lead.consent_at = now
    lead.confirmed_at = None
    lead.unsubscribed_at = None
    lead.utm = utm or None
    session.commit()
    session.refresh(lead)
    _send(lead.email, build_confirm_email(lead))
    return lead


def confirm(session: Session, token: str) -> ConfirmResult | None:
    """Confirm a lead from its emailed link. None if the token is invalid."""
    lead_id = _read_token(token, _PURPOSE_CONFIRM)
    if lead_id is None:
        return None
    lead = session.get(Lead, lead_id)
    if lead is None:
        return None
    newly_confirmed = lead.confirmed_at is None
    if newly_confirmed:
        lead.confirmed_at = _utcnow()
        lead.unsubscribed_at = None
        session.add(lead)
        session.commit()
        data, one_click = build_checklist_email(lead)
        _send(lead.email, data, one_click)
        from app.services import lead_drip_service

        lead_drip_service.enroll(session, lead)
    return ConfirmResult(
        download_url=download_url(lead.language), newly_confirmed=newly_confirmed
    )


def unsubscribe(session: Session, token: str) -> bool:
    """Record an unsubscribe. False if the token is invalid. Idempotent."""
    lead_id = _read_token(token, _PURPOSE_UNSUBSCRIBE)
    if lead_id is None:
        return False
    lead = session.get(Lead, lead_id)
    if lead is None:
        return False
    if lead.unsubscribed_at is None:
        lead.unsubscribed_at = _utcnow()
        session.add(lead)
        session.commit()
    return True


def link_user(session: Session, *, user_id: uuid.UUID, email: str) -> None:
    """Attach an account to its lead, if one exists. Does not commit."""
    session.execute(
        update(Lead)
        .where(func.lower(Lead.email) == normalise_email(email))
        .values(user_id=user_id)
    )
