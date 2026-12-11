"""Five-email drip sequence for confirmed checklist leads (task #316).

Who gets it: leads who confirmed the double opt-in (``lead_service.confirm``).
Their consent covers "occasional emails with tips for buying property in
Germany". An account without a confirmed lead is never enrolled: signing up
is not consent to marketing email (UWG §7). An account that matches a lead's
email is linked to it at signup, so one person never gets the sequence twice.

Schedule: one email per step, on days 1, 3, 7, 12 and 18 after confirmation
(the checklist itself goes out on day 0). ``LEAD_DRIP_DAY_MINUTES`` shortens a
"day" on staging.

Stops: an unsubscribed lead gets nothing more. A lead whose account holds an
active HeimPath Pass is stopped before the next email, so a customer never
gets the pass pitch.

Sending: ``send_due`` locks one due enrollment at a time (FOR UPDATE SKIP
LOCKED), sends, moves the step forward and commits, so two workers never send
the same step. If sending fails the step stays where it is, the run ends and the
next run tries again.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlencode

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.legal import COMBINED_DISCLAIMER_TEXT
from app.core.passes import PassCode, get_pass, vat_note
from app.email_i18n import email_copy, fill, format_eur
from app.models import DripEnrollment, Lead, User
from app.services import lead_service, pass_pricing
from app.services.pass_service import active_pass
from app.utils import EmailData, render_email_template, send_email

logger = logging.getLogger(__name__)

SEQUENCE = "buyer_basics"
# Days after confirmation on which each step is sent.
SEND_DAYS = (1, 3, 7, 12, 18)
UTM_CAMPAIGN = "lead_drip"

STOP_UNSUBSCRIBED = "unsubscribed"
STOP_PASS_HOLDER = "pass_holder"


# ---------------------------------------------------------------------------
# Email content
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class DripEmail:
    """One step's links; its words are in the email catalogue under
    ``lead_drip.emails.<key>`` (app/email-templates/i18n)."""

    key: str
    cta_path: str
    link_paths: tuple[str, ...] = ()


# The sequence, in sending order.
EMAILS: tuple[DripEmail, ...] = (
    DripEmail(
        key="closing_costs",
        cta_path="/tools/property-cost-calculator",
        link_paths=("/tools/grunderwerbsteuer",),
    ),
    DripEmail(
        key="mortgages",
        cta_path="/tools/mortgage-calculator",
        link_paths=(
            "/mortgages/eu-blue-card",
            "/articles/mortgage-options-foreigners-germany",
        ),
    ),
    DripEmail(key="notary", cta_path="/articles/understanding-german-notary-process"),
    DripEmail(
        key="hidden_costs",
        cta_path="/evaluate",
        link_paths=(
            "/glossary/hausgeld",
            "/glossary/sonderumlage",
            "/glossary/erbbaurecht",
        ),
    ),
    DripEmail(key="pass", cta_path="/pricing", link_paths=("/evaluate",)),
)


def _pitch_values(
    strings: dict[str, Any], language: str | None, session: Session | None
) -> tuple[dict[str, str], str | None]:
    """Price, duration and VAT wording for the pass pitch, and the launch
    offer line while the offer is open.

    The price is what checkout would charge now (pass_pricing); without a
    session it is the regular price.
    """
    definition = get_pass(PassCode.BUYER)
    months = definition.duration_months if definition else None
    access = (
        strings["access_lifetime"]
        if months is None
        else strings["access_months"].format(months=months)
    )
    cents = int(settings.PASS_PRICE_EUR) * 100
    launch_line = None
    if definition is not None:
        price = pass_pricing.price_for_email(session, definition)
        cents = price.price_eur_cents
        if price.launch:
            launch_line = strings["launch_offer"].format(
                limit=price.offer.limit,
                regular=format_eur(price.offer.regular_price_eur_cents / 100, language),
            )
    values = {
        "price": format_eur(cents / 100, language),
        "vat": strings.get(f"vat_{settings.VAT_MODE}") or vat_note(),
        "access": access,
    }
    return values, launch_line


def _outro(
    paragraphs: list[str], values: dict[str, str], launch_line: str | None
) -> list[str]:
    """The closing paragraphs, with the launch line right after the price."""
    outro = []
    for paragraph in paragraphs:
        outro.append(paragraph.format(**values))
        if launch_line and "{price}" in paragraph:
            outro.append(launch_line)
    return outro


def step_count() -> int:
    return len(SEND_DAYS)


def _with_utm(path: str, key: str, language: str | None) -> str:
    query = urlencode(
        {
            "utm_source": "heimpath",
            "utm_medium": "email",
            "utm_campaign": UTM_CAMPAIGN,
            "utm_content": key,
        }
    )
    return f"{settings.FRONTEND_HOST.rstrip('/')}{lead_service.localized_path(path, language)}?{query}"


def build_email(
    lead_id: uuid.UUID,
    step: int,
    language: str | None = None,
    session: Session | None = None,
) -> tuple[EmailData, str]:
    """The email for ``step`` (0-based) in ``language`` and its one-click
    unsubscribe URL.

    ``session`` is used to quote the price checkout charges now in the pass
    pitch; without it the pitch shows the regular price.
    """
    email = EMAILS[step]
    strings = email_copy("lead_drip", language)
    text = strings["emails"][email.key]
    values: dict[str, str] = {}
    launch_line = None
    if email.key == "pass":
        values, launch_line = _pitch_values(strings, language, session)
    page, one_click = lead_service.unsubscribe_links(lead_id, language)
    context: dict[str, Any] = {
        "t": fill(strings, step_number=step + 1, step_total=step_count()),
        "heading": text["heading"],
        "intro": text["intro"],
        "points": [{"title": title, "text": body} for title, body in text["points"]],
        "outro": _outro(text["outro"], values, launch_line),
        "cta_label": text["cta_label"],
        "cta_url": _with_utm(email.cta_path, email.key, language),
        "links": [
            {"label": label, "url": _with_utm(path, email.key, language)}
            for label, path in zip(text["links"], email.link_paths, strict=True)
        ],
        "disclaimer": strings.get("disclaimer", COMBINED_DISCLAIMER_TEXT),
        "unsubscribe_url": page,
        "unsubscribe_text": strings["lead_unsubscribe"],
    }
    html = render_email_template(
        template_name="lead_drip.html", context=context, language=language
    )
    return EmailData(html_content=html, subject=text["subject"]), one_click


# ---------------------------------------------------------------------------
# Scheduling
# ---------------------------------------------------------------------------


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _days(n: int) -> timedelta:
    return timedelta(minutes=n * settings.LEAD_DRIP_DAY_MINUTES)


def enroll(session: Session, lead: Lead, now: datetime | None = None) -> DripEnrollment:
    """Start (or resume) the sequence for a confirmed lead. Commits.

    A lead that unsubscribed and confirmed again picks up where it stopped.
    A finished sequence is never restarted.
    """
    now = now or _utcnow()
    enrollment = session.execute(
        select(DripEnrollment).where(
            DripEnrollment.lead_id == lead.id, DripEnrollment.sequence == SEQUENCE
        )
    ).scalar_one_or_none()
    if enrollment is None:
        enrollment = DripEnrollment(
            id=uuid.uuid4(),
            lead_id=lead.id,
            sequence=SEQUENCE,
            step=0,
            next_send_at=now + _days(SEND_DAYS[0]),
        )
        session.add(enrollment)
    elif enrollment.completed_at is None and enrollment.stopped_at is not None:
        enrollment.stopped_at = None
        enrollment.stop_reason = None
        enrollment.next_send_at = now + _days(1)
    session.commit()
    return enrollment


def _stop(enrollment: DripEnrollment, reason: str, now: datetime) -> None:
    enrollment.stopped_at = now
    enrollment.stop_reason = reason
    enrollment.next_send_at = None


def _send(email_to: str, data: EmailData, one_click: str) -> bool:
    """True once the email was handed to the provider."""
    if not settings.emails_enabled:
        logger.info("emails disabled; drip email %r not sent", data.subject)
        return False
    try:
        send_email(
            email_to=email_to,
            subject=data.subject,
            html_content=data.html_content,
            unsubscribe_url=one_click,
        )
    except Exception:
        logger.exception("failed to send drip email %r", data.subject)
        return False
    return True


@dataclass
class SendResult:
    sent: int = 0
    stopped: int = 0
    failed: int = 0


def _next_due(session: Session, now: datetime) -> DripEnrollment | None:
    return session.execute(
        select(DripEnrollment)
        .where(
            DripEnrollment.next_send_at <= now,
            DripEnrollment.completed_at.is_(None),
            DripEnrollment.stopped_at.is_(None),
        )
        .order_by(DripEnrollment.next_send_at)
        .limit(1)
        .with_for_update(skip_locked=True)
    ).scalar_one_or_none()


def send_due(
    session: Session, now: datetime | None = None, limit: int = 500
) -> SendResult:
    """Send every drip email that is due. Safe to run from several workers."""
    now = now or _utcnow()
    result = SendResult()
    for _ in range(limit):
        enrollment = _next_due(session, now)
        if enrollment is None:
            session.rollback()
            break
        lead = session.get(Lead, enrollment.lead_id)
        user = session.get(User, lead.user_id) if lead and lead.user_id else None

        if lead is None or lead.unsubscribed_at or not lead.confirmed_at:
            _stop(enrollment, STOP_UNSUBSCRIBED, now)
            result.stopped += 1
        elif user is not None and active_pass(user, now) is not None:
            _stop(enrollment, STOP_PASS_HOLDER, now)
            result.stopped += 1
        else:
            data, one_click = build_email(
                lead.id, enrollment.step, lead.language, session
            )
            if not _send(lead.email, data, one_click):
                # Leave it due; the next run retries. Stop here: the oldest
                # due email failed, so the provider is probably down.
                session.rollback()
                result.failed += 1
                break
            enrollment.step += 1
            enrollment.last_sent_at = now
            if enrollment.step >= step_count():
                enrollment.completed_at = now
                enrollment.next_send_at = None
            else:
                gap = SEND_DAYS[enrollment.step] - SEND_DAYS[enrollment.step - 1]
                enrollment.next_send_at = now + _days(gap)
            result.sent += 1
        session.commit()
    return result
