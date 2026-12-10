"""Weekly digest service: the "Your properties this week" email.

One idea per email (audit §2.9): the properties the user checked this week and
one button to evaluate the next flat. Stats for sections hidden behind a
feature flag (documents, advanced calculators) are not counted.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING

from sqlmodel import Session, func, select

if TYPE_CHECKING:
    from app.models import User

from app.core.config import settings
from app.models.calculator import HiddenCostCalculation
from app.models.financing import FinancingAssessment
from app.models.notification import NotificationPreference, NotificationType
from app.models.property_evaluation import PropertyEvaluation

logger = logging.getLogger(__name__)

# Properties listed by name in the email; the count covers all of them.
MAX_LISTED_PROPERTIES = 5


def send_weekly_digest(session: Session) -> int:
    """Send weekly digest emails to opted-in users with recent activity.

    Args:
        session: Database session.

    Returns:
        Number of digest emails successfully sent.
    """
    if not settings.NOTIFICATION_EMAILS_ENABLED:
        logger.info("Notification emails disabled — skipping weekly digest")
        return 0

    from app.models import User

    one_week_ago = datetime.now(timezone.utc) - timedelta(days=7)

    # Stream users in batches to avoid loading all into memory
    stmt = select(User).where(User.is_active == True).execution_options(yield_per=100)  # noqa: E712
    users = session.exec(stmt)

    sent_count = 0
    for user in users:
        if not user.email:
            continue

        # Check if user has opted out of weekly digest emails
        if not _is_digest_enabled(session, user.id):
            continue

        digest_data = _build_digest_data(session, user.id, since=one_week_ago)

        # Skip users with no activity
        if not digest_data["has_activity"]:
            continue

        try:
            _send_digest_email(user, digest_data)
            sent_count += 1
        except Exception:
            logger.exception("Failed to send weekly digest to user %s", user.id)

    logger.info("Weekly digest complete: %d emails sent", sent_count)
    return sent_count


def _is_digest_enabled(session: Session, user_id: uuid.UUID) -> bool:
    """Check whether the user has email enabled for weekly_digest (default True)."""
    stmt = select(NotificationPreference).where(
        NotificationPreference.user_id == user_id,
        NotificationPreference.notification_type
        == NotificationType.WEEKLY_DIGEST.value,
    )
    pref = session.execute(stmt).scalar_one_or_none()
    return pref.is_email_enabled if pref else True


def _build_digest_data(
    session: Session,
    user_id: uuid.UUID,
    *,
    since: datetime,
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
        _get_recent_properties(session, user_id, since=since)
        if properties_count
        else []
    )

    return {
        "properties": properties,
        "stats": {
            "properties_evaluated": properties_count,
            "cost_calculations_saved": cost_calcs_count,
        },
        "has_activity": properties_count > 0 or cost_calcs_count > 0,
    }


def _get_recent_properties(
    session: Session,
    user_id: uuid.UUID,
    *,
    since: datetime,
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
    return [_property_line(evaluation) for evaluation in session.exec(stmt).all()]


def _property_line(evaluation: PropertyEvaluation) -> dict[str, str]:
    """{"name": ..., "summary": "€350,000 · 75 m² · −€120/month after tax"}."""
    cashflow = float(evaluation.cashflow_after_tax or 0)
    sign = "−" if cashflow < 0 else ""
    summary = (
        f"€{float(evaluation.purchase_price):,.0f} · "
        f"{float(evaluation.square_meters):g} m² · "
        f"{sign}€{abs(cashflow):,.0f}/month after tax"
    )
    return {"name": evaluation.name or "Unnamed property", "summary": summary}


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
    from app.utils import (
        generate_unsubscribe_token,
        render_email_template,
        send_email,
    )

    user_id = user.id
    user_email = user.email
    user_name = user.full_name or user_email

    token = generate_unsubscribe_token(user_id, NotificationType.WEEKLY_DIGEST.value)
    unsubscribe_url = f"{settings.FRONTEND_HOST}/unsubscribe?token={token}"
    evaluate_url = f"{settings.FRONTEND_HOST.rstrip('/')}/evaluate"

    html_content = render_email_template(
        template_name="weekly_digest.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "user_name": user_name,
            "properties": digest_data["properties"],
            "stats": digest_data["stats"],
            "unsubscribe_url": unsubscribe_url,
            "evaluate_url": evaluate_url,
        },
    )

    send_email(
        email_to=user_email,
        subject="Your properties this week",
        html_content=html_content,
        unsubscribe_url=unsubscribe_url,
    )
