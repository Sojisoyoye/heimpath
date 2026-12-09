"""§312f(3) BGB order confirmation for the HeimPath Pass (task #312).

The confirmation must reach the buyer on a durable medium and contain the
contract details, the immediate-start consent and the full withdrawal
instructions with the model form, inline (a link is not enough).
"""

import logging
import uuid
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.passes import IMMEDIATE_START_CONSENT_TEXT, VAT_NOTE, get_pass
from app.models import PassPurchase, User
from app.services import pass_service
from app.utils import EmailData, render_email_template, send_email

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


def build_confirmation_email(purchase: PassPurchase) -> EmailData:
    """Render the confirmation for one purchase (pure; no sending)."""
    definition = get_pass(purchase.pass_code)
    product = definition.name if definition else "HeimPath Pass"
    price = f"€{purchase.amount_cents / 100:,.2f}".replace(".00", "")
    months = purchase.duration_months
    purchased_at = purchase.purchased_at
    if months is None:
        access_period = "Lifetime access"
        end_date = "No end date (lifetime access)"
    else:
        access_period = f"{months} months from the order date"
        end_date = _berlin(purchased_at + relativedelta(months=int(months)))
        end_date += " (later if you already had an active pass: the new period starts when it ends)"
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
    html = render_email_template(
        template_name="pass_purchase_confirmation.html",
        context={
            "product": product,
            "order_date": _berlin(purchased_at),
            "price": price,
            "vat_note": VAT_NOTE,
            "access_period": access_period,
            "end_date": end_date,
            "consent_intro": consent_intro,
            "consent_text": IMMEDIATE_START_CONSENT_TEXT,
            "seller_name": settings.LEGAL_ENTITY_NAME,
            "seller_address": settings.LEGAL_ENTITY_ADDRESS,
            "seller_email": settings.CONTACT_EMAIL,
            "terms_url": f"{settings.FRONTEND_HOST.rstrip('/')}/terms",
        },
    )
    return EmailData(html_content=html, subject=f"Your {product} order confirmation")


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
    email = build_confirmation_email(purchase)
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
