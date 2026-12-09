"""Buyer Pass lifecycle: grant, extend and revoke one-time paid access (#312).

Buying again extends from the current end date (never shortens it). A full
refund removes one pass period; if that ends the access, the pass is cleared.
"""

from datetime import datetime, timezone
from typing import Any

from dateutil.relativedelta import relativedelta

from app.core.config import settings

LIFETIME_EXPIRY = datetime(9999, 12, 31, tzinfo=timezone.utc)


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _period() -> relativedelta | None:
    months = settings.PASS_DURATION_MONTHS
    return relativedelta(months=months) if months > 0 else None


def extend_pass(user: Any, now: datetime | None = None) -> datetime:
    """Add one pass period to ``user`` and return the new expiry."""
    now = now or datetime.now(timezone.utc)
    period = _period()
    if period is None:
        new_expiry = LIFETIME_EXPIRY
    else:
        current = user.buyer_pass_expires_at
        base = max(now, _aware(current)) if current else now
        new_expiry = min(base + period, LIFETIME_EXPIRY)
    user.buyer_pass_expires_at = new_expiry
    return new_expiry


def revoke_pass_period(user: Any, now: datetime | None = None) -> datetime | None:
    """Remove one pass period after a full refund; clear it if access ends."""
    now = now or datetime.now(timezone.utc)
    current = user.buyer_pass_expires_at
    if current is None:
        return None
    period = _period()
    new_expiry = None if period is None else _aware(current) - period
    if new_expiry is None or new_expiry <= now:
        new_expiry = None
    user.buyer_pass_expires_at = new_expiry
    return new_expiry


# ---------------------------------------------------------------------------
# Expiry reminders
# ---------------------------------------------------------------------------

REMINDER_DAYS_BEFORE = 14


def users_due_for_reminder(session: Any, now: datetime | None = None) -> list[Any]:
    """Users whose pass ends between 14 and 15 days from now.

    The reminder job runs once a day, so each pass falls into this window on
    exactly one run.
    """
    from datetime import timedelta

    from sqlmodel import select

    from app.models import User

    now = now or datetime.now(timezone.utc)
    start = now + timedelta(days=REMINDER_DAYS_BEFORE)
    end = start + timedelta(days=1)
    statement = select(User).where(
        User.buyer_pass_expires_at >= start,  # type: ignore[operator]
        User.buyer_pass_expires_at < end,  # type: ignore[operator]
        User.is_active == True,  # noqa: E712
    )
    return list(session.exec(statement).all())


def build_reminder_email(full_name: str | None, expires_at: datetime) -> Any:
    """Plain, branded reminder that the Buyer Pass ends in 14 days."""
    import html

    from app.utils import EmailData

    name = html.escape(full_name or "there")
    date = _aware(expires_at).strftime("%d %B %Y")
    link = f"{settings.FRONTEND_HOST.rstrip('/')}/pricing"
    subject = f"{settings.PROJECT_NAME} - Your Buyer Pass ends on {date}"
    html_content = f"""
    <!DOCTYPE html>
    <html><head><meta charset="UTF-8"><title>Buyer Pass reminder</title></head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <p>Hi {name},</p>
        <p>Your HeimPath Buyer Pass ends on <strong>{date}</strong>.
           After that, property evaluations and listing import are locked,
           but your saved properties stay in your account.</p>
        <p>Still searching? Buying another pass adds 12 months from your
           current end date, so you don't lose any days.</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="{link}" style="background-color: #0d9488; color: white;
             padding: 12px 30px; text-decoration: none; border-radius: 5px;
             display: inline-block;">Extend my Buyer Pass</a>
        </p>
        <p style="color: #999; font-size: 12px;">
          This is a one-time reminder about your purchase. No subscription
          renews automatically.</p>
      </div>
    </body></html>
    """
    return EmailData(html_content=html_content, subject=subject)


def send_expiry_reminders(session: Any, now: datetime | None = None) -> int:
    """Email every user whose pass ends in 14 days. Returns emails sent."""
    import logging

    from app.utils import send_email

    logger = logging.getLogger(__name__)
    if not settings.emails_enabled:
        logger.info("Emails not configured — skipping Buyer Pass reminders")
        return 0
    sent = 0
    for user in users_due_for_reminder(session, now):
        email = build_reminder_email(user.full_name, user.buyer_pass_expires_at)
        try:
            send_email(
                email_to=user.email,
                subject=email.subject,
                html_content=email.html_content,
            )
            sent += 1
        except Exception:
            logger.exception("Buyer Pass reminder failed for user %s", user.id)
    return sent
