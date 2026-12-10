"""Tests for the weekly digest ("Your properties this week")."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest

from app.models.notification import NotificationType
from app.services import digest_service

NOW = datetime.now(timezone.utc)
SINCE = NOW - timedelta(days=7)


@pytest.fixture
def mock_session():
    return MagicMock()


@pytest.fixture
def user_id():
    return uuid.uuid4()


class TestBuildDigestData:
    @patch("app.services.digest_service._get_recent_properties")
    @patch("app.services.digest_service._count_since")
    def test_cost_calculations_alone_do_not_trigger_a_digest(
        self, mock_count, mock_properties, mock_session, user_id
    ) -> None:
        # properties, hidden costs, financing
        mock_count.side_effect = [0, 2, 1]

        data = digest_service._build_digest_data(mock_session, user_id, since=SINCE)

        assert data["has_activity"] is False
        assert data["stats"]["cost_calculations_saved"] == 3
        mock_properties.assert_not_called()

    @patch("app.services.digest_service._get_recent_properties")
    @patch("app.services.digest_service._count_since")
    def test_does_not_count_hidden_features(
        self, mock_count, mock_properties, mock_session, user_id
    ) -> None:
        mock_count.return_value = 0

        data = digest_service._build_digest_data(mock_session, user_id, since=SINCE)

        counted = {call.args[1].__name__ for call in mock_count.call_args_list}
        assert counted == {
            "PropertyEvaluation",
            "HiddenCostCalculation",
            "FinancingAssessment",
        }
        assert "documents_translated" not in data["stats"]


class TestPropertyLine:
    def test_formats_price_size_and_negative_cashflow(self) -> None:
        evaluation = MagicMock(
            purchase_price=350000.0, square_meters=75.5, cashflow_after_tax=-120.4
        )
        evaluation.name = "Altbau in Leipzig"

        line = digest_service._property_line(evaluation)

        assert line == {
            "name": "Altbau in Leipzig",
            "summary": "€350,000 · 75.5 m² · −€120/month after tax",
        }

    def test_small_negative_cashflow_rounds_to_zero_without_sign(self) -> None:
        evaluation = MagicMock(
            purchase_price=200000.0, square_meters=50.0, cashflow_after_tax=-0.4
        )
        evaluation.name = None

        line = digest_service._property_line(evaluation)

        assert line["name"] == "Unnamed property"
        assert line["summary"].endswith(" €0/month after tax")


# ── sending ──────────────────────────────────────────────────────────────


def _data(properties_evaluated: int) -> dict:
    return {
        "properties": [],
        "stats": {
            "properties_evaluated": properties_evaluated,
            "cost_calculations_saved": 0,
        },
        "has_activity": properties_evaluated > 0,
    }


class TestSendWeeklyDigest:
    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._digest_candidates")
    def test_builds_data_only_for_candidates(
        self, mock_candidates, mock_build, mock_send, mock_session
    ) -> None:
        user = MagicMock(id=uuid.uuid4())
        mock_candidates.return_value = iter([user])
        mock_build.return_value = _data(1)

        count = digest_service.send_weekly_digest(mock_session)

        assert count == 1
        mock_build.assert_called_once()
        assert mock_build.call_args.args[1] == user.id
        mock_send.assert_called_once_with(user, mock_build.return_value)

    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._digest_candidates")
    def test_skips_candidates_without_properties(
        self, mock_candidates, mock_build, mock_send, mock_session
    ) -> None:
        mock_candidates.return_value = iter([MagicMock(id=uuid.uuid4())])
        mock_build.return_value = _data(0)

        assert digest_service.send_weekly_digest(mock_session) == 0
        mock_send.assert_not_called()

    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._digest_candidates")
    def test_continues_on_send_failure(
        self, mock_candidates, mock_build, mock_send, mock_session
    ) -> None:
        mock_candidates.return_value = iter(
            [MagicMock(id=uuid.uuid4()), MagicMock(id=uuid.uuid4())]
        )
        mock_build.return_value = _data(1)
        mock_send.side_effect = [Exception("SMTP error"), None]

        assert digest_service.send_weekly_digest(mock_session) == 1
        assert mock_send.call_count == 2

    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", False)
    @patch("app.services.digest_service._digest_candidates")
    def test_does_nothing_when_notification_emails_are_off(
        self, mock_candidates, mock_session
    ) -> None:
        assert digest_service.send_weekly_digest(mock_session) == 0
        mock_candidates.assert_not_called()


class TestSendDigestEmail:
    @patch("app.utils.send_email")
    @patch("app.utils.render_email_template")
    @patch("app.utils.unsubscribe_links")
    def test_renders_and_sends_digest(self, mock_links, mock_render, mock_send) -> None:
        mock_links.return_value = (
            "https://app.example.com/unsubscribe?token=t",
            "https://api.example.com/api/v1/notifications/unsubscribe/one-click?token=t",
        )
        mock_render.return_value = "<html>digest</html>"
        user = MagicMock(id=uuid.uuid4(), email="user@example.com")
        user.full_name = "Test User"

        digest_service._send_digest_email(user, _data(1))

        mock_links.assert_called_once_with(
            user.id, NotificationType.WEEKLY_DIGEST.value
        )
        context = mock_render.call_args.kwargs["context"]
        assert context["unsubscribe_url"].endswith("/unsubscribe?token=t")
        kwargs = mock_send.call_args.kwargs
        assert kwargs["email_to"] == "user@example.com"
        assert kwargs["unsubscribe_url"].endswith("/unsubscribe/one-click?token=t")

    @patch("app.utils.send_email")
    @patch("app.utils.render_email_template")
    def test_uses_email_when_no_full_name(self, mock_render, mock_send) -> None:
        mock_render.return_value = "<html></html>"
        user = MagicMock(id=uuid.uuid4(), email="noname@example.com")
        user.full_name = None

        digest_service._send_digest_email(user, _data(1))

        assert mock_render.call_args.kwargs["context"]["user_name"] == (
            "noname@example.com"
        )
