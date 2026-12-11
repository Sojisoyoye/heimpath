"""§312f(3) BGB order confirmation for the HeimPath Pass (task #312).

The confirmation must reach the buyer on a durable medium and contain the
contract details (what the pass includes, price, start and end of access),
the immediate-start consent, the full withdrawal instructions with the model
form and the terms of service, all inline (a link is not enough).
"""

import logging
import re
import uuid
from pathlib import Path
from typing import Any, cast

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
from app.email_i18n import (
    email_copy,
    fill,
    format_date,
    format_datetime,
    format_eur,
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

# The months feature line of PassDefinition.live_features.
_MONTHS_FEATURE = re.compile(r"^(\d+) months of access, no auto-renewal$")


def _emails_enabled() -> bool:
    return bool(settings.emails_enabled)


_TERMS_FILE = Path(__file__).resolve().parent.parent / "legal" / "terms.html"


def _seller_context() -> dict[str, str]:
    """seller_name / seller_address / seller_email for the templates."""
    return {f"seller_{key}": value for key, value in seller_details().items()}


def _euros(cents: int) -> str:
    """'€89', or '€89.50' for a price with cents."""
    return f"€{cents // 100}" if cents % 100 == 0 else f"€{cents / 100:.2f}"


def _offer(definition: PassDefinition | None, price_cents: int | None = None) -> str:
    """'€89 for 12 months, incl. VAT' as on the pricing page.

    ``price_cents`` is the amount actually paid (e.g. the launch price);
    without it the regular price is shown.
    """
    if definition is None:
        return vat_note()
    term = (
        "for lifetime access"
        if definition.duration_months is None
        else f"for {definition.duration_months} months"
    )
    cents = price_cents or definition.price_eur_cents
    return f"{_euros(cents)} {term}, {vat_note()}"


def _months(months: int) -> str:
    return "1 month" if months == 1 else f"{months} months"


def _example_pass(
    definition: PassDefinition | None, price_cents: int | None = None
) -> str:
    """'the €89 pass for 12 months', the pro-rata example in terms §5."""
    if definition is None:
        return "the pass"
    term = (
        "for lifetime access"
        if definition.duration_months is None
        else f"for {_months(definition.duration_months)}"
    )
    cents = price_cents or definition.price_eur_cents
    return f"the {_euros(cents)} pass {term}"


def _example_period(definition: PassDefinition | None) -> str:
    """'the 12 months', or 'the access period' without a fixed term."""
    if definition is None or not definition.duration_months:
        return "the access period"
    return f"the {_months(definition.duration_months)}"


def render_terms_html(price_cents: int | None = None) -> str:
    """The terms of service as HTML for the confirmation email (§312f(2) BGB).

    app/legal/terms.html, generated from the /terms page source; prices, VAT
    wording and seller details are filled in here. ``price_cents`` is the
    amount the buyer paid (the launch price during the launch offer); the
    regular price is used without it.
    """
    template = _TERMS_FILE.read_text(encoding="utf-8")
    return render_email_template_string(
        template,
        {
            "offer": _offer(THE_PASS, price_cents),
            "vat_note": vat_note(),
            "example_pass": _example_pass(THE_PASS, price_cents),
            "example_period": _example_period(THE_PASS),
            **_seller_context(),
        },
    )


def _feature_text(feature: str, strings: dict[str, Any]) -> str:
    """A stored feature line in the email's language (unknown lines as is)."""
    translations: dict[str, str] = strings.get("features", {})
    if feature in translations:
        return translations[feature]
    match = _MONTHS_FEATURE.match(feature)
    if match and "feature_months" in strings:
        return str(strings["feature_months"]).format(months=match.group(1))
    return feature


def build_confirmation_email(
    session: Session, purchase: PassPurchase, language: str | None = None
) -> EmailData:
    """Render the confirmation for one purchase in ``language`` (no sending).

    The facts are the same in every language. The terms of service and the
    quoted checkout box stay in English, the language they were shown in.
    """
    strings = email_copy("pass_purchase_confirmation", language)
    definition = get_pass(purchase.pass_code)
    product = definition.name if definition else "HeimPath Pass"
    months = purchase.duration_months
    # The order date shown is the checkout; the contract is concluded, and
    # the withdrawal period starts, when the payment completed (purchased_at).
    # Access starts then too, or at the end of a pass still running (stacking).
    ordered_at = purchase.ordered_at or purchase.purchased_at
    starts_at, ends_at = pass_service.purchase_window(session, purchase)
    if months is None:
        access_period = strings["access_lifetime"]
    else:
        access_period = strings["access_months"].format(months=months)
    if months is not None and ends_at:
        end_date = format_date(ends_at, language)
    else:
        end_date = strings["no_end_date"]
    consent_at = purchase.immediate_start_consent_at
    t = fill(
        strings,
        product=product,
        contract_date=format_date(purchase.purchased_at, language),
        consented_at=format_datetime(consent_at, language) if consent_at else "",
        **_seller_context(),
    )
    paid_cents = cast(int, purchase.amount_cents)
    features = list(
        purchase.features or (definition.live_features if definition else [])
    )
    html = render_email_template(
        template_name="pass_purchase_confirmation.html",
        context={
            "t": t,
            "order_date": format_date(ordered_at, language),
            "contract_date": format_date(purchase.purchased_at, language),
            "price": format_eur(purchase.amount_cents / 100, language),
            "vat_note": strings.get(f"vat_{settings.VAT_MODE}") or vat_note(),
            "access_period": access_period,
            "start_date": format_date(starts_at, language),
            "end_date": end_date,
            "features": [_feature_text(f, strings) for f in features],
            "consent_intro": t["consent_recorded" if consent_at else "consent_missing"],
            "consent_text": IMMEDIATE_START_CONSENT_TEXT,
            **_seller_context(),
            "terms_url": f"{settings.FRONTEND_HOST.rstrip('/')}/terms",
            # The terms as agreed: with the price this buyer paid.
            "terms_html": Markup(render_terms_html(paid_cents or None)),
        },
        language=language,
    )
    return EmailData(
        html_content=html, subject=strings["subject"].format(product=product)
    )


def build_payment_failed_email(language: str | None = None) -> EmailData:
    """The 'payment did not go through' email in ``language``."""
    strings = email_copy("pass_payment_failed", language)
    product = THE_PASS.name
    html = render_email_template(
        template_name="pass_payment_failed.html",
        context={
            "t": fill(strings, product=product, seller_email=settings.CONTACT_EMAIL),
            "link": f"{settings.FRONTEND_HOST.rstrip('/')}/settings?tab=plan",
        },
        language=language,
    )
    return EmailData(
        html_content=html, subject=strings["subject"].format(product=product)
    )


def send_pass_payment_failed(session: Session, user_id: uuid.UUID) -> bool:
    """Tell the buyer that a delayed payment (e.g. SEPA) failed."""
    user = session.get(User, user_id)
    if user is None:
        logger.warning("payment failed email: user %s not found", user_id)
        return False
    if not _emails_enabled():
        logger.warning("emails disabled: payment failed email not sent")
        return False
    email = build_payment_failed_email(user.preferred_language)
    send_email(
        email_to=user.email,
        subject=email.subject,
        html_content=email.html_content,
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
    email = build_confirmation_email(session, purchase, user.preferred_language)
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
