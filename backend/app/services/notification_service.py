"""Notification service — module-level functions for notification CRUD and preferences."""

import logging
import uuid
from typing import Any
from urllib.parse import urlsplit

from sqlalchemy import func, select, update
from sqlmodel import Session

from app.core.config import settings
from app.email_i18n import email_copy, format_eur
from app.models.notification import (
    Notification,
    NotificationPreference,
    NotificationType,
)
from app.schemas.notification import (
    NotificationListResponse,
    NotificationPreferenceItem,
    NotificationPreferencesResponse,
    NotificationResponse,
)
from app.services import notification_i18n

logger = logging.getLogger(__name__)


def create_notification(
    session: Session,
    *,
    user_id: uuid.UUID,
    type: NotificationType,
    title: str,
    message: str,
    action_url: str | None = None,
    params: dict[str, Any] | None = None,
) -> Notification | None:
    """Create a notification if the user's in-app preference allows it.

    Also sends an email notification if the user's email preference is enabled.
    Returns the created Notification or None if in-app was disabled.

    ``title`` and ``message`` are the English text; ``params`` (from
    ``notification_i18n.notification_copy``) lets them be shown in the
    reader's language later.
    """
    pref = _get_preference(session, user_id, type)
    is_in_app_enabled = pref.is_in_app_enabled if pref else True
    is_email_enabled = pref.is_email_enabled if pref else True

    notification = None
    if is_in_app_enabled:
        notification = Notification(
            user_id=user_id,
            type=type.value,
            title=title,
            message=message,
            action_url=action_url,
            params=params,
        )
        session.add(notification)
        session.commit()
        session.refresh(notification)

    if is_email_enabled:
        _send_notification_email(
            session, user_id, type, title, message, action_url, params=params
        )

    return notification


def get_notifications(
    session: Session,
    user_id: uuid.UUID,
    *,
    limit: int = 20,
    offset: int = 0,
    unread_only: bool = False,
    language: str = "en",
) -> NotificationListResponse:
    """Get paginated notifications for a user, their text in ``language``."""
    base_filter = select(Notification).where(Notification.user_id == user_id)
    if unread_only:
        base_filter = base_filter.where(Notification.is_read == False)  # noqa: E712

    # Total count matching filter
    count_stmt = select(func.count()).select_from(base_filter.subquery())
    count = session.execute(count_stmt).scalar() or 0

    # Unread count (always unfiltered)
    unread_stmt = select(func.count()).where(
        Notification.user_id == user_id,
        Notification.is_read == False,  # noqa: E712
    )
    unread_count = session.execute(unread_stmt).scalar() or 0

    # Fetch page
    stmt = (
        base_filter.order_by(Notification.created_at.desc()).offset(offset).limit(limit)
    )
    notifications = session.execute(stmt).scalars().all()

    return NotificationListResponse(
        data=[notification_response(n, language) for n in notifications],
        count=count,
        unread_count=unread_count,
    )


def localized_text(notification: Notification, language: str) -> tuple[str, str]:
    """A notification's (title, message) in ``language``, else as stored."""
    rendered = notification_i18n.render(notification.params, language)
    if rendered is None:
        return notification.title, notification.message
    return rendered


def notification_response(
    notification: Notification, language: str = "en"
) -> NotificationResponse:
    """The API response for one notification, its text in ``language``."""
    title, message = localized_text(notification, language)
    return NotificationResponse(
        id=notification.id,
        type=notification.type,
        title=title,
        message=message,
        is_read=notification.is_read,
        action_url=notification.action_url,
        created_at=notification.created_at,
    )


def get_unread_count(session: Session, user_id: uuid.UUID) -> int:
    """Return number of unread notifications for a user."""
    stmt = select(func.count()).where(
        Notification.user_id == user_id,
        Notification.is_read == False,  # noqa: E712
    )
    return session.execute(stmt).scalar() or 0


def mark_as_read(
    session: Session,
    notification_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Notification | None:
    """Mark a single notification as read. Returns None if not found."""
    stmt = select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == user_id,
    )
    notification = session.execute(stmt).scalar_one_or_none()
    if not notification:
        return None

    notification.is_read = True
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def mark_all_read(session: Session, user_id: uuid.UUID) -> int:
    """Mark all unread notifications as read. Returns count of updated rows."""
    stmt = (
        update(Notification)
        .where(
            Notification.user_id == user_id,
            Notification.is_read == False,  # noqa: E712
        )
        .values(is_read=True)
    )
    result = session.execute(stmt)
    session.commit()
    return result.rowcount  # type: ignore[return-value]


def delete_notification(
    session: Session,
    notification_id: uuid.UUID,
    user_id: uuid.UUID,
) -> bool:
    """Delete a notification. Returns True if deleted, False if not found."""
    stmt = select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == user_id,
    )
    notification = session.execute(stmt).scalar_one_or_none()
    if not notification:
        return False

    session.delete(notification)
    session.commit()
    return True


def get_preferences(
    session: Session,
    user_id: uuid.UUID,
) -> NotificationPreferencesResponse:
    """Get user preferences, returning defaults for missing types."""
    stmt = select(NotificationPreference).where(
        NotificationPreference.user_id == user_id
    )
    existing = session.execute(stmt).scalars().all()
    existing_map = {p.notification_type: p for p in existing}

    items = []
    for nt in NotificationType:
        pref = existing_map.get(nt.value)
        items.append(
            NotificationPreferenceItem(
                notification_type=nt,
                is_in_app_enabled=pref.is_in_app_enabled if pref else True,
                is_email_enabled=pref.is_email_enabled if pref else True,
            )
        )

    return NotificationPreferencesResponse(preferences=items)


def update_preferences(
    session: Session,
    user_id: uuid.UUID,
    preferences: list[NotificationPreferenceItem],
) -> NotificationPreferencesResponse:
    """Upsert notification preferences for the given types."""
    for item in preferences:
        stmt = select(NotificationPreference).where(
            NotificationPreference.user_id == user_id,
            NotificationPreference.notification_type == item.notification_type.value,
        )
        existing = session.execute(stmt).scalar_one_or_none()

        if existing:
            existing.is_in_app_enabled = item.is_in_app_enabled
            existing.is_email_enabled = item.is_email_enabled
            session.add(existing)
        else:
            pref = NotificationPreference(
                user_id=user_id,
                notification_type=item.notification_type.value,
                is_in_app_enabled=item.is_in_app_enabled,
                is_email_enabled=item.is_email_enabled,
            )
            session.add(pref)

    session.commit()
    return get_preferences(session, user_id)


def disable_email_for_type(
    session: Session,
    *,
    user_id: uuid.UUID,
    notification_type: str,
) -> None:
    """Disable email notifications for a specific type (used by unsubscribe)."""
    valid_values = {t.value for t in NotificationType}
    if notification_type not in valid_values:
        msg = f"Invalid notification type: {notification_type}"
        raise ValueError(msg)
    stmt = select(NotificationPreference).where(
        NotificationPreference.user_id == user_id,
        NotificationPreference.notification_type == notification_type,
    )
    existing = session.execute(stmt).scalar_one_or_none()

    if existing:
        existing.is_email_enabled = False
        session.add(existing)
    else:
        pref = NotificationPreference(
            user_id=user_id,
            notification_type=notification_type,
            is_in_app_enabled=True,
            is_email_enabled=False,
        )
        session.add(pref)

    session.commit()


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


def _get_preference(
    session: Session,
    user_id: uuid.UUID,
    notification_type: NotificationType,
) -> NotificationPreference | None:
    """Fetch a single preference row, or None (meaning defaults apply)."""
    stmt = select(NotificationPreference).where(
        NotificationPreference.user_id == user_id,
        NotificationPreference.notification_type == notification_type.value,
    )
    return session.execute(stmt).scalar_one_or_none()


# Email button labels name the target (audit §3.4), by action_url path prefix.
# The labels are in the email catalogue (app/email-templates/i18n).
_ACTION_LABELS: tuple[tuple[str, str], ...] = (
    ("/journeys/", "action_journey"),
    ("/evaluate", "action_evaluation"),
    ("/calculators", "action_calculation"),
    ("/laws/", "action_law"),
    ("/documents/", "action_document"),
    ("/settings?tab=plan", "action_pass"),
)


def action_label(
    notification_type: NotificationType,
    action_url: str | None,
    language: str | None = None,
    session: Session | None = None,
) -> str | None:
    """The email button label for a notification, or None without a link.

    ``session`` lets the pass expiry button quote the price checkout charges
    now; without it the button shows the regular price.
    """
    if not action_url:
        return None
    strings = email_copy("notification", language)
    if notification_type == NotificationType.SUBSCRIPTION_EXPIRING:
        return _extend_pass_label(strings, language, session)
    path = urlsplit(action_url)._replace(scheme="", netloc="").geturl()
    for prefix, key in _ACTION_LABELS:
        if path.startswith(prefix):
            return str(strings[key])
    return str(strings["action_default"])


def _extend_pass_label(
    strings: dict[str, Any], language: str | None, session: Session | None
) -> str:
    """'Extend 12 months – €89' for the pass expiry reminder (audit §2.9),
    with the price checkout would charge now (the launch price while the
    launch offer is open)."""
    from app.core.passes import THE_PASS
    from app.services import pass_pricing

    cents = pass_pricing.price_for_email(session, THE_PASS).price_eur_cents
    price = format_eur(cents / 100, language)
    months = THE_PASS.duration_months
    if months is None:
        return str(strings["action_buy_pass"]).format(price=price)
    return str(strings["action_extend"]).format(months=months, price=price)


def _absolute_url(action_url: str | None) -> str | None:
    """Notifications store app paths ("/evaluate"); emails need full links.

    Absolute http(s) URLs pass through; any other value is joined to
    FRONTEND_HOST as a path, with or without its leading slash.
    """
    if not action_url:
        return action_url
    if urlsplit(action_url).scheme in ("http", "https"):
        return action_url
    return f"{settings.FRONTEND_HOST.rstrip('/')}/{action_url.lstrip('/')}"


def _send_notification_email(
    session: Session,
    user_id: uuid.UUID,
    notification_type: NotificationType,
    title: str,
    message: str,
    action_url: str | None,
    params: dict[str, Any] | None = None,
) -> None:
    """Send a branded email notification with unsubscribe link. Fails silently.

    ``title`` and ``message`` are the stored English; the email is written in
    the user's language when ``params`` allow it.
    """
    try:
        if not settings.emails_enabled:
            return
        if not settings.NOTIFICATION_EMAILS_ENABLED:
            return

        from app.models import User

        user = session.get(User, user_id)
        if not user or not user.email:
            return

        from app.utils import render_email_template, send_email, unsubscribe_links

        unsubscribe_url, one_click_url = unsubscribe_links(
            user_id, notification_type.value
        )

        language = user.preferred_language
        title, message = notification_i18n.render(params, language) or (
            title,
            message,
        )
        html_content = render_email_template(
            template_name="notification.html",
            context={
                "project_name": settings.PROJECT_NAME,
                "title": title,
                "message": message,
                "action_url": _absolute_url(action_url),
                "action_text": action_label(
                    notification_type, action_url, language, session
                ),
                "unsubscribe_url": unsubscribe_url,
            },
            language=language,
        )

        send_email(
            email_to=user.email,
            subject=f"{settings.PROJECT_NAME}: {title}",
            html_content=html_content,
            unsubscribe_url=one_click_url,
        )
    except Exception:
        logger.exception("Failed to send notification email to user %s", user_id)
