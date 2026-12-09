"""DB-backed tests for Buyer Pass expiry reminders (#312)."""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.services import buyer_pass_service as svc
from tests.utils.utils import random_email, random_lower_string

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)


def test_users_due_for_reminder_window(db: Session) -> None:
    def make(days: float) -> object:
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=random_email(), password=random_lower_string()
            ),
        )
        user.buyer_pass_expires_at = NOW + timedelta(days=days)
        db.add(user)
        db.commit()
        return user

    due = make(14.5)
    make(13.5)
    make(15.5)
    ids = {u.id for u in svc.users_due_for_reminder(db, now=NOW)}
    assert due.id in ids
    assert len([i for i in ids if i == due.id]) == 1


def test_send_reminders_emails_due_users(db: Session) -> None:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    user.buyer_pass_expires_at = NOW + timedelta(days=14, hours=6)
    db.add(user)
    db.commit()
    with (
        patch("app.utils.send_email") as send,
        patch.object(type(settings), "emails_enabled", new=True),
    ):
        sent = svc.send_expiry_reminders(db, now=NOW)
    assert sent >= 1
    assert any(c.kwargs["email_to"] == user.email for c in send.call_args_list)
