"""Weekly digest against a real database: candidates, window and limit."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from sqlmodel import Session

from app import crud
from app.models import UserCreate
from app.models.calculator import HiddenCostCalculation
from app.models.notification import NotificationPreference, NotificationType
from app.models.property_evaluation import PropertyEvaluation
from app.services import digest_service
from tests.utils.utils import random_email, random_lower_string

NOW = datetime.now(timezone.utc)
SINCE = NOW - timedelta(days=7)


# ── helpers for the real-DB tests ────────────────────────────────────────


def _user(db: Session, *, verified: bool = True, active: bool = True):
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    user.email_verified = verified
    user.is_active = active
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _evaluation(
    db: Session,
    user_id: uuid.UUID,
    created_at: datetime,
    name: str = "Flat",
    cashflow: float = -50.0,
) -> PropertyEvaluation:
    evaluation = PropertyEvaluation(
        user_id=user_id,
        name=name,
        purchase_price=300000.0,
        square_meters=70.0,
        inputs={},
        cashflow_after_tax=cashflow,
        gross_rental_yield=4.0,
        return_on_equity=5.0,
        is_positive_cashflow=cashflow >= 0,
        results={},
    )
    db.add(evaluation)
    db.commit()
    evaluation.created_at = created_at
    db.add(evaluation)
    db.commit()
    return evaluation


def _opt_out(db: Session, user_id: uuid.UUID) -> None:
    db.add(
        NotificationPreference(
            user_id=user_id,
            notification_type=NotificationType.WEEKLY_DIGEST.value,
            is_in_app_enabled=True,
            is_email_enabled=False,
        )
    )
    db.commit()


# ── candidates (SQL) ─────────────────────────────────────────────────────


class TestDigestCandidates:
    def test_selects_only_eligible_users(self, db: Session) -> None:
        eligible = _user(db)
        _evaluation(db, eligible.id, NOW - timedelta(days=1))

        old_only = _user(db)
        _evaluation(db, old_only.id, NOW - timedelta(days=8))

        calcs_only = _user(db)
        db.add(
            HiddenCostCalculation(
                user_id=calcs_only.id,
                property_price=300000.0,
                state_code="BE",
                property_type="apartment",
                transfer_tax=18000.0,
                notary_fee=4500.0,
                land_registry_fee=1500.0,
                agent_commission=10000.0,
                renovation_estimate=0.0,
                moving_costs=0.0,
                total_additional_costs=34000.0,
                total_cost_of_ownership=334000.0,
                additional_cost_percentage=11.3,
            )
        )
        db.commit()

        unverified = _user(db, verified=False)
        _evaluation(db, unverified.id, NOW - timedelta(days=1))

        inactive = _user(db, active=False)
        _evaluation(db, inactive.id, NOW - timedelta(days=1))

        opted_out = _user(db)
        _evaluation(db, opted_out.id, NOW - timedelta(days=1))
        _opt_out(db, opted_out.id)

        ids = {u.id for u in digest_service._digest_candidates(db, since=SINCE)}

        assert eligible.id in ids
        for excluded in (old_only, calcs_only, unverified, inactive, opted_out):
            assert excluded.id not in ids


# ── digest data (real DB) ────────────────────────────────────────────────


class TestBuildDigestDataDb:
    def test_window_boundary_other_users_and_limit(self, db: Session) -> None:
        user = _user(db)
        other = _user(db)
        for day in range(6):  # six inside the window
            _evaluation(db, user.id, NOW - timedelta(days=day, hours=1), f"In {day}")
        _evaluation(db, user.id, SINCE - timedelta(minutes=1), "Just outside")
        _evaluation(db, other.id, NOW - timedelta(hours=1), "Someone else's")

        data = digest_service._build_digest_data(db, user.id, since=SINCE)

        assert data["has_activity"] is True
        assert data["stats"]["properties_evaluated"] == 6
        names = [p["name"] for p in data["properties"]]
        assert names == ["In 0", "In 1", "In 2", "In 3", "In 4"]  # newest 5
        assert "Just outside" not in names
        assert "Someone else's" not in names

    def test_no_property_means_no_digest(self, db: Session) -> None:
        user = _user(db)
        _evaluation(db, user.id, SINCE - timedelta(hours=1))

        data = digest_service._build_digest_data(db, user.id, since=SINCE)

        assert data["has_activity"] is False
        assert data["properties"] == []


class TestSendWeeklyDigestDb:
    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    @patch("app.services.digest_service._send_digest_email")
    def test_end_to_end_sends_to_the_eligible_user(
        self, mock_send, db: Session
    ) -> None:
        user = _user(db)
        _evaluation(db, user.id, NOW - timedelta(hours=2), "Neubau in Köln")

        digest_service.send_weekly_digest(db)

        sent = {call.args[0].id: call.args[1] for call in mock_send.call_args_list}
        assert user.id in sent
        assert sent[user.id]["properties"][0]["name"] == "Neubau in Köln"
