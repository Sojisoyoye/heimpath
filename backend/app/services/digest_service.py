"""Weekly digest service: the "Your properties this week" email.

One idea per email (audit §2.9): the properties the user checked this week and
one button to evaluate the next apartment. Stats for sections hidden behind a
feature flag (documents, advanced calculators) are not counted.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING

from sqlmodel import Session, func, select

if TYPE_CHECKING:
    from app.models import User

from app.core.config import settings
from app.email_i18n import email_copy, fill, format_eur, plural, resolve_language
from app.models.calculator import HiddenCostCalculation
from app.models.financing import FinancingAssessment
from app.models.notification import NotificationPreference, NotificationType
from app.models.property_evaluation import PropertyEvaluation

logger = logging.getLogger(__name__)

# Properties listed by name in the email; the count covers all of them.
MAX_LISTED_PROPERTIES = 5


def send_weekly_digest(session: Session) -> int:
    """Send the weekly email to opted-in users who saved a property this week.

    Candidates are picked in one SQL query, so only those users get their
    digest data built.

    Args:
        session: Database session.

    Returns:
        Number of digest emails successfully sent.
    """
    if not settings.NOTIFICATION_EMAILS_ENABLED:
        logger.info("Notification emails disabled — skipping weekly digest")
        return 0

    since = datetime.now(timezone.utc) - timedelta(days=7)

    sent_count = 0
    for user in _digest_candidates(session, since=since):
        digest_data = _build_digest_data(
            session, user.id, since=since, language=user.preferred_language
        )
        if not digest_data["has_activity"]:
            continue

        try:
            _send_digest_email(user, digest_data)
            sent_count += 1
        except Exception:
            logger.exception("Failed to send weekly digest to user %s", user.id)

    logger.info("Weekly digest complete: %d emails sent", sent_count)
    return sent_count


def _digest_candidates(session: Session, *, since: datetime) -> Iterator[User]:
    """Active, email-verified users with a property saved since ``since``
    who have not switched the weekly email off."""
    from app.models import User

    saved_a_property = select(PropertyEvaluation.user_id).where(
        PropertyEvaluation.created_at >= since
    )
    opted_out = select(NotificationPreference.user_id).where(
        NotificationPreference.notification_type
        == NotificationType.WEEKLY_DIGEST.value,
        NotificationPreference.is_email_enabled == False,  # noqa: E712
    )
    stmt = (
        select(User)
        .where(
            User.is_active == True,  # noqa: E712
            User.email_verified == True,  # noqa: E712
            User.email.is_not(None),  # type: ignore[union-attr]
            User.id.in_(saved_a_property),  # type: ignore[union-attr]
            User.id.not_in(opted_out),  # type: ignore[union-attr]
        )
        .execution_options(yield_per=100)
    )
    return iter(session.exec(stmt))


def _build_digest_data(
    session: Session,
    user_id: uuid.UUID,
    *,
    since: datetime,
    language: str | None = None,
) -> dict:
    """Aggregate this week's property activity for a user.

    Returns:
        Dict with properties (the latest few), stats and has_activity flag.
    """
    properties_count = _count_since(session, PropertyEvaluation, user_id, since)
    # Hidden costs and financing eligibility are MVP calculators; ROI and the
    # other advanced calculators are hidden by default, so they don't count.
    cost_calcs_count = _count_since(
        session, HiddenCostCalculation, user_id, since
    ) + _count_since(session, FinancingAssessment, user_id, since)
    properties = (
        _get_recent_properties(session, user_id, since=since, language=language)
        if properties_count
        else []
    )

    return {
        "properties": properties,
        "stats": {
            "properties_evaluated": properties_count,
            "cost_calculations_saved": cost_calcs_count,
        },
        "has_activity": properties_count > 0,
    }


def _get_recent_properties(
    session: Session,
    user_id: uuid.UUID,
    *,
    since: datetime,
    language: str | None = None,
) -> list[dict[str, str]]:
    """Name and one-line summary of the latest properties saved this week."""
    stmt = (
        select(PropertyEvaluation)
        .where(
            PropertyEvaluation.user_id == user_id,
            PropertyEvaluation.created_at >= since,
        )
        .order_by(PropertyEvaluation.created_at.desc())
        .limit(MAX_LISTED_PROPERTIES)
    )
    return [
        _property_line(evaluation, language) for evaluation in session.exec(stmt).all()
    ]


def _property_line(
    evaluation: PropertyEvaluation, language: str | None = None
) -> dict[str, str]:
    """{"name": ..., "summary": "€350,000 · 75 m² · −€120/month after tax"}."""
    strings = email_copy("weekly_digest", language)
    # Round first so -0.4 shows as "€0", not "−€0".
    cashflow = round(float(evaluation.cashflow_after_tax or 0))
    size = f"{float(evaluation.square_meters):g}"
    if resolve_language(language) == "de":
        size = size.replace(".", ",")
    summary = strings["property_summary"].format(
        price=format_eur(float(evaluation.purchase_price), language, decimals=0),
        size=size,
        cashflow=format_eur(cashflow, language, decimals=0),
    )
    return {"name": evaluation.name or strings["unnamed_property"], "summary": summary}


def _count_since(
    session: Session, model: type, user_id: uuid.UUID, since: datetime
) -> int:
    """Count rows for a model created since a given date."""
    stmt = select(func.count()).where(
        model.user_id == user_id,  # type: ignore[attr-defined]
        model.created_at >= since,  # type: ignore[attr-defined]
    )
    return session.exec(stmt).one()


def _send_digest_email(user: User, digest_data: dict) -> None:
    """Render and send the weekly digest email."""
    from app.utils import render_email_template, send_email, unsubscribe_links

    user_id = user.id
    user_email = user.email
    user_name = user.full_name or user_email
    language = user.preferred_language
    strings = email_copy("weekly_digest", language)
    stats = digest_data["stats"]
    properties = digest_data["properties"]
    more_count = stats["properties_evaluated"] - len(properties)

    unsubscribe_url, one_click_url = unsubscribe_links(
        user_id, NotificationType.WEEKLY_DIGEST.value
    )
    evaluate_url = f"{settings.FRONTEND_HOST.rstrip('/')}/evaluate"

    html_content = render_email_template(
        template_name="weekly_digest.html",
        context={
            "t": fill(
                strings,
                user_name=user_name,
                properties=plural(strings, "properties", stats["properties_evaluated"]),
                calculations=plural(
                    strings, "calculations", stats["cost_calculations_saved"]
                ),
                more_count=more_count,
            ),
            "project_name": settings.PROJECT_NAME,
            "user_name": user_name,
            "properties": properties,
            "more_count": more_count,
            "unsubscribe_url": unsubscribe_url,
            "evaluate_url": evaluate_url,
        },
        language=language,
    )

    send_email(
        email_to=user_email,
        subject=strings["subject"],
        html_content=html_content,
        unsubscribe_url=one_click_url,
    )
