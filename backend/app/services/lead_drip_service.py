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
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlencode

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.legal import COMBINED_DISCLAIMER_TEXT
from app.core.passes import PassCode, get_pass, vat_note
from app.models import DripEnrollment, Lead, User
from app.services import lead_service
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
    key: str
    subject: str
    heading: str
    intro: list[str]
    cta_label: str
    cta_path: str
    points: list[tuple[str, str]] = field(default_factory=list)
    outro: list[str] = field(default_factory=list)
    links: list[tuple[str, str]] = field(default_factory=list)


def _pass_pitch() -> DripEmail:
    """The pitch reads price, duration and VAT wording from the settings."""
    definition = get_pass(PassCode.BUYER)
    months = definition.duration_months if definition else None
    access = "lifetime access" if months is None else f"{months} months of access"
    price = f"€{settings.PASS_PRICE_EUR}"
    return DripEmail(
        key="pass",
        subject="When you have a flat in mind",
        heading="When you have a flat in mind",
        intro=[
            "Over the last few weeks we covered closing costs, mortgages, the "
            "Notar appointment and the costs that hide in a flat's paperwork.",
            "The free evaluation gives you a first verdict on any listing. If you "
            "are close to an offer, the HeimPath Pass adds the full picture:",
        ],
        points=[
            (
                "Full evaluation",
                "A multi-year cash-flow model, every red flag we check and a PDF "
                "you can send to your bank or partner.",
            ),
            (
                "Listing import",
                "Paste the listing text or upload the exposé and the numbers are "
                "filled in for you.",
            ),
            (
                "Your buying journey",
                "A personalised step-by-step plan and checklists from offer to keys.",
            ),
        ],
        outro=[
            f"The pass is a one-time payment of {price} ({vat_note()}) for "
            f"{access}. It does not renew.",
            "Not ready yet? The free tools stay free.",
        ],
        cta_label="See what the pass includes",
        cta_path="/pricing",
        links=[("Evaluate a listing for free", "/evaluate")],
    )


def _emails() -> list[DripEmail]:
    return [
        DripEmail(
            key="closing_costs",
            subject="The costs on top of the price (Kaufnebenkosten)",
            heading="The costs on top of the price",
            intro=[
                "The listed price is not what you pay. In Germany the buyer pays "
                "the purchase costs (Kaufnebenkosten) on top, and they usually add "
                "7% to 12% to the price, depending on the state and on whether an "
                "agent is involved.",
            ],
            points=[
                (
                    "Property transfer tax (Grunderwerbsteuer)",
                    "Set by each state: 3.5% in Bavaria, up to 6.5% in states such "
                    "as NRW, Brandenburg and Schleswig-Holstein.",
                ),
                (
                    "Notar and land registry",
                    "Together about 1.5% to 2% of the price.",
                ),
                (
                    "Agent's commission (Maklerprovision)",
                    "Often 3.57% including VAT for the buyer's half. For flats and "
                    "houses the buyer pays no more than the seller does.",
                ),
            ],
            outro=[
                "Most banks expect you to pay these costs from your own money, not "
                "from the loan. Plan for them before you look at prices.",
            ],
            cta_label="Calculate your purchase costs",
            cta_path="/tools/property-cost-calculator",
            links=[("Transfer tax rates by state", "/tools/grunderwerbsteuer")],
        ),
        DripEmail(
            key="mortgages",
            subject="Getting a German mortgage as an expat",
            heading="Getting a German mortgage as an expat",
            intro=[
                "German banks do lend to people without a German passport. What "
                "they look at is how settled your income and your residence are.",
            ],
            points=[
                (
                    "Residence permit",
                    "A permanent residence permit (Niederlassungserlaubnis) or an "
                    "EU Blue Card opens the most doors. With a temporary permit, "
                    "expect fewer banks and stricter terms.",
                ),
                (
                    "Your own money",
                    "Plan to bring at least the purchase costs plus 10% to 20% of "
                    "the price. Full financing exists, but fewer banks offer it and "
                    "the rate is higher.",
                ),
                (
                    "Job and probation",
                    "Many banks wait until your probation period (Probezeit) is "
                    "over. A permanent contract helps.",
                ),
                (
                    "Fixed rate period (Zinsbindung)",
                    "Rates are usually fixed for 10 to 15 years. Ask about yearly "
                    "special repayments (Sondertilgung).",
                ),
            ],
            outro=[
                "A mortgage broker who works with expats can compare several banks "
                "at once.",
            ],
            cta_label="Check what you could borrow",
            cta_path="/tools/mortgage-calculator",
            links=[
                ("Mortgages with an EU Blue Card", "/mortgages/eu-blue-card"),
                (
                    "Mortgage options for foreigners",
                    "/articles/mortgage-options-foreigners-germany",
                ),
            ],
        ),
        DripEmail(
            key="notary",
            subject="What happens at the Notar",
            heading="What happens at the Notar",
            intro=[
                "In Germany a property purchase is only valid once a Notar has "
                "certified it. Here is what to expect.",
            ],
            points=[
                (
                    "You get the draft first",
                    "As a private buyer you normally receive the draft contract at "
                    "least two weeks before the appointment. Use that time to read "
                    "it, get it translated and ask questions.",
                ),
                (
                    "The Notar reads the contract aloud",
                    "Every word, in German. If your German is not good enough, a "
                    "sworn interpreter must be there.",
                ),
                (
                    "The Notar is neutral",
                    "The Notar does not represent you. For advice on the contract, "
                    "ask a lawyer (Rechtsanwalt).",
                ),
                (
                    "After signing",
                    "The Notar registers a priority notice (Auflassungsvormerkung) "
                    "in the land register and tells you when to pay. You become the "
                    "owner once the transfer tax is paid and the land register is "
                    "updated.",
                ),
            ],
            cta_label="Read the full notary guide",
            cta_path="/articles/understanding-german-notary-process",
        ),
        DripEmail(
            key="hidden_costs",
            subject="Three costs that hide in a flat's paperwork",
            heading="Three costs that hide in the paperwork",
            intro=[
                "Two flats with the same price can cost very different amounts to "
                "own. Look for these three before you make an offer.",
            ],
            points=[
                (
                    "Hausgeld",
                    "The monthly payment to the owners' association. Ask for the "
                    "business plan (Wirtschaftsplan) and the last annual statement. "
                    "Only part of it can be passed on to a tenant.",
                ),
                (
                    "Sonderumlage",
                    "A special levy when the maintenance reserve cannot pay for a "
                    "repair such as a new roof. Read the minutes of the last three "
                    "owners' meetings and check the size of the reserve.",
                ),
                (
                    "Erbbaurecht",
                    "On leasehold land you pay a yearly ground rent and the right "
                    "ends after a fixed term. Banks lend less when few years are "
                    "left.",
                ),
            ],
            cta_label="Check a listing for red flags",
            cta_path="/evaluate",
            links=[
                ("Hausgeld explained", "/glossary/hausgeld"),
                ("Sonderumlage explained", "/glossary/sonderumlage"),
                ("Erbbaurecht explained", "/glossary/erbbaurecht"),
            ],
        ),
        _pass_pitch(),
    ]


def step_count() -> int:
    return len(SEND_DAYS)


def _with_utm(path: str, key: str) -> str:
    query = urlencode(
        {
            "utm_source": "heimpath",
            "utm_medium": "email",
            "utm_campaign": UTM_CAMPAIGN,
            "utm_content": key,
        }
    )
    return f"{settings.FRONTEND_HOST.rstrip('/')}{path}?{query}"


def build_email(lead_id: uuid.UUID, step: int) -> tuple[EmailData, str]:
    """The email for ``step`` (0-based) and its one-click unsubscribe URL."""
    email = _emails()[step]
    page, one_click = lead_service.unsubscribe_links(lead_id)
    context: dict[str, Any] = {
        "step_number": step + 1,
        "step_total": step_count(),
        "heading": email.heading,
        "intro": email.intro,
        "points": [{"title": t, "text": x} for t, x in email.points],
        "outro": email.outro,
        "cta_label": email.cta_label,
        "cta_url": _with_utm(email.cta_path, email.key),
        "links": [
            {"label": label, "url": _with_utm(path, email.key)}
            for label, path in email.links
        ],
        "disclaimer": COMBINED_DISCLAIMER_TEXT,
        "unsubscribe_url": page,
        "unsubscribe_text": "Unsubscribe from HeimPath tips",
    }
    html = render_email_template(template_name="lead_drip.html", context=context)
    return EmailData(html_content=html, subject=email.subject), one_click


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
            data, one_click = build_email(lead.id, enrollment.step)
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
