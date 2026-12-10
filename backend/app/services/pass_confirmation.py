"""§312f(3) BGB order confirmation for the HeimPath Pass (task #312).

The confirmation must reach the buyer on a durable medium and contain the
contract details (what the pass includes, price, start and end of access),
the immediate-start consent, the full withdrawal instructions with the model
form and the terms of service, all inline (a link is not enough).
"""

import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from markupsafe import Markup
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.passes import (
    IMMEDIATE_START_CONSENT_TEXT,
    THE_PASS,
    PassDefinition,
    get_pass,
    seller_details,
    vat_note,
)
from app.models import PassPurchase, User
from app.services import pass_service
from app.utils import (
    EmailData,
    render_email_template,
    render_email_template_string,
    send_email,
)

logger = logging.getLogger(__name__)

_BERLIN = ZoneInfo("Europe/Berlin")


def _berlin(value: datetime, with_time: bool = False) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    local = value.astimezone(_BERLIN)
    return (
        local.strftime("%d %B %Y, %H:%M %Z")
        if with_time
        else local.strftime("%d %B %Y")
    )


def _emails_enabled() -> bool:
    return bool(settings.emails_enabled)


_TERMS_FILE = Path(__file__).resolve().parent.parent / "legal" / "terms.html"


def _seller_context() -> dict[str, str]:
    """seller_name / seller_address / seller_email for the templates."""
    return {f"seller_{key}": value for key, value in seller_details().items()}


def _offer(definition: PassDefinition | None) -> str:
    """'€89 for 12 months, incl. VAT' as on the pricing page."""
    if definition is None:
        return vat_note()
    term = (
        "for lifetime access"
        if definition.duration_months is None
        else f"for {definition.duration_months} months"
    )
    return f"€{definition.price_eur_cents // 100} {term}, {vat_note()}"


def _months(months: int) -> str:
    return "1 month" if months == 1 else f"{months} months"


def _example_pass(definition: PassDefinition | None) -> str:
    """'the €89 pass for 12 months', the pro-rata example in terms §5."""
    if definition is None:
        return "the pass"
    term = (
        "for lifetime access"
        if definition.duration_months is None
        else f"for {_months(definition.duration_months)}"
    )
    return f"the €{definition.price_eur_cents // 100} pass {term}"


def _example_period(definition: PassDefinition | None) -> str:
    """'the 12 months', or 'the access period' without a fixed term."""
    if definition is None or not definition.duration_months:
        return "the access period"
    return f"the {_months(definition.duration_months)}"


def render_terms_html() -> str:
    """The terms of service as HTML for the confirmation email (§312f(2) BGB).

    app/legal/terms.html, generated from the /terms page source; prices, VAT
    wording and seller details are filled in here.
    """
    template = _TERMS_FILE.read_text(encoding="utf-8")
    return render_email_template_string(
        template,
        {
            "offer": _offer(THE_PASS),
            "vat_note": vat_note(),
            "example_pass": _example_pass(THE_PASS),
            "example_period": _example_period(THE_PASS),
            **_seller_context(),
        },
    )


def build_confirmation_email(session: Session, purchase: PassPurchase) -> EmailData:
    """Render the confirmation for one purchase (no sending)."""
    definition = get_pass(purchase.pass_code)
    product = definition.name if definition else "HeimPath Pass"
    price = f"€{purchase.amount_cents / 100:,.2f}".replace(".00", "")
    months = purchase.duration_months
    # The order date shown is the checkout; the contract is concluded, and
    # the withdrawal period starts, when the payment completed (purchased_at).
    # Access starts then too, or at the end of a pass still running (stacking).
    ordered_at = purchase.ordered_at or purchase.purchased_at
    starts_at, ends_at = pass_service.purchase_window(session, purchase)
    if months is None:
        access_period = "Lifetime access"
        end_date = "No end date (lifetime access)"
    else:
        access_period = f"{months} months"
        end_date = _berlin(ends_at) if ends_at else "No end date (lifetime access)"
    if purchase.immediate_start_consent_at is not None:
        consent_intro = (
            "Before checkout, on "
            f"{_berlin(purchase.immediate_start_consent_at, with_time=True)}, "
            "you confirmed:"
        )
    else:
        consent_intro = (
            "We have no record of this confirmation for your order, so your "
            "right of withdrawal applies in full. The checkout box reads:"
        )
    features = list(
        purchase.features or (definition.live_features if definition else [])
    )
    html = render_email_template(
        template_name="pass_purchase_confirmation.html",
        context={
            "product": product,
            "order_date": _berlin(ordered_at),
            "contract_date": _berlin(purchase.purchased_at),
            "price": price,
            "vat_note": vat_note(),
            "access_period": access_period,
            "start_date": _berlin(starts_at),
            "end_date": end_date,
            "features": features,
            "consent_intro": consent_intro,
            "consent_text": IMMEDIATE_START_CONSENT_TEXT,
            **_seller_context(),
            "terms_url": f"{settings.FRONTEND_HOST.rstrip('/')}/terms",
            "terms_html": Markup(render_terms_html()),
        },
    )
    return EmailData(html_content=html, subject=f"Your {product} order confirmation")


def send_pass_payment_failed(session: Session, user_id: uuid.UUID) -> bool:
    """Tell the buyer that a delayed payment (e.g. SEPA) failed."""
    user = session.get(User, user_id)
    if user is None:
        logger.warning("payment failed email: user %s not found", user_id)
        return False
    if not _emails_enabled():
        logger.warning("emails disabled: payment failed email not sent")
        return False
    product = THE_PASS.name
    html = render_email_template(
        template_name="pass_payment_failed.html",
        context={
            "product": product,
            "link": f"{settings.FRONTEND_HOST.rstrip('/')}/settings?tab=plan",
            "seller_email": settings.CONTACT_EMAIL,
        },
    )
    send_email(
        email_to=user.email,
        subject=f"Your {product} payment did not go through",
        html_content=html,
    )
    return True


def send_pass_confirmation(session: Session, purchase_id: uuid.UUID) -> bool:
    """Send the confirmation once. Returns True if this call sent it.

    The row is claimed atomically first, so concurrent or repeated tasks send
    at most one email. A failed send releases the claim and re-raises, so the
    task can retry.
    """
    purchase = session.get(PassPurchase, purchase_id)
    if purchase is None or purchase.user_id is None:
        logger.warning("pass confirmation: purchase %s not found", purchase_id)
        return False
    user = session.get(User, purchase.user_id)
    if user is None:
        return False
    if not _emails_enabled():
        logger.warning("emails disabled: pass confirmation %s not sent", purchase_id)
        return False
    if not pass_service.claim_confirmation(session, purchase_id):
        logger.info("pass confirmation %s already sent", purchase_id)
        return False
    email = build_confirmation_email(session, purchase)
    try:
        send_email(
            email_to=user.email,
            subject=email.subject,
            html_content=email.html_content,
        )
    except Exception:
        pass_service.release_confirmation(session, purchase_id)
        raise
    return True
