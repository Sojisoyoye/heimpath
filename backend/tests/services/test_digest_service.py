"""Tests for weekly digest service."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest

from app.models.notification import NotificationType
from app.services import digest_service


@pytest.fixture
def mock_session():
    return MagicMock()


@pytest.fixture
def user_id():
    return uuid.uuid4()


class TestIsDigestEnabled:
    def test_returns_true_when_no_preference_exists(
        self, mock_session, user_id
    ) -> None:
        mock_session.execute.return_value.scalar_one_or_none.return_value = None
        assert digest_service._is_digest_enabled(mock_session, user_id) is True

    def test_returns_true_when_enabled(self, mock_session, user_id) -> None:
        pref = MagicMock()
        pref.is_email_enabled = True
        mock_session.execute.return_value.scalar_one_or_none.return_value = pref
        assert digest_service._is_digest_enabled(mock_session, user_id) is True

    def test_returns_false_when_disabled(self, mock_session, user_id) -> None:
        pref = MagicMock()
        pref.is_email_enabled = False
        mock_session.execute.return_value.scalar_one_or_none.return_value = pref
        assert digest_service._is_digest_enabled(mock_session, user_id) is False


class TestBuildDigestData:
    @patch("app.services.digest_service._get_recent_properties")
    @patch("app.services.digest_service._count_since")
    def test_has_activity_true_when_a_property_was_saved(
        self, mock_count, mock_properties, mock_session, user_id
    ) -> None:
        mock_count.return_value = 1
        mock_properties.return_value = [{"name": "Flat", "summary": "€1"}]

        since = datetime.now(timezone.utc) - timedelta(days=7)
        data = digest_service._build_digest_data(mock_session, user_id, since=since)

        assert data["has_activity"] is True
        assert data["properties"] == [{"name": "Flat", "summary": "€1"}]
        assert data["stats"] == {
            "properties_evaluated": 1,
            "cost_calculations_saved": 2,
        }

    @patch("app.services.digest_service._get_recent_properties")
    @patch("app.services.digest_service._count_since")
    def test_has_activity_false_when_no_activity(
        self, mock_count, mock_properties, mock_session, user_id
    ) -> None:
        mock_count.return_value = 0

        since = datetime.now(timezone.utc) - timedelta(days=7)
        data = digest_service._build_digest_data(mock_session, user_id, since=since)

        assert data["has_activity"] is False
        mock_properties.assert_not_called()

    @patch("app.services.digest_service._get_recent_properties")
    @patch("app.services.digest_service._count_since")
    def test_does_not_count_hidden_features(
        self, mock_count, mock_properties, mock_session, user_id
    ) -> None:
        mock_count.return_value = 0

        since = datetime.now(timezone.utc) - timedelta(days=7)
        data = digest_service._build_digest_data(mock_session, user_id, since=since)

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
            purchase_price=350000.0,
            square_meters=75.5,
            cashflow_after_tax=-120.4,
        )
        evaluation.name = "Altbau in Leipzig"

        line = digest_service._property_line(evaluation)

        assert line == {
            "name": "Altbau in Leipzig",
            "summary": "€350,000 · 75.5 m² · −€120/month after tax",
        }

    def test_unnamed_property(self) -> None:
        evaluation = MagicMock(
            purchase_price=200000.0, square_meters=50.0, cashflow_after_tax=80.0
        )
        evaluation.name = None

        line = digest_service._property_line(evaluation)

        assert line["name"] == "Unnamed property"
        assert line["summary"].endswith("€80/month after tax")


class TestSendWeeklyDigest:
    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._is_digest_enabled")
    def test_skips_users_with_no_activity(
        self, mock_enabled, mock_build, mock_send, mock_session
    ) -> None:
        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = "test@example.com"
        user.is_active = True

        mock_session.exec.return_value = iter([user])
        mock_enabled.return_value = True
        mock_build.return_value = {
            "properties": [],
            "stats": {
                "properties_evaluated": 0,
                "cost_calculations_saved": 0,
            },
            "has_activity": False,
        }

        count = digest_service.send_weekly_digest(mock_session)

        assert count == 0
        mock_send.assert_not_called()

    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._is_digest_enabled")
    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    def test_sends_to_users_with_activity(
        self, mock_enabled, mock_build, mock_send, mock_session
    ) -> None:
        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = "active@example.com"
        user.is_active = True

        mock_session.exec.return_value = iter([user])
        mock_enabled.return_value = True
        mock_build.return_value = {
            "properties": [],
            "stats": {
                "properties_evaluated": 2,
                "cost_calculations_saved": 1,
            },
            "has_activity": True,
        }

        count = digest_service.send_weekly_digest(mock_session)

        assert count == 1
        mock_send.assert_called_once()

    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._is_digest_enabled")
    def test_skips_users_with_digest_disabled(
        self, mock_enabled, mock_build, mock_send, mock_session
    ) -> None:
        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = "optout@example.com"
        user.is_active = True

        mock_session.exec.return_value = iter([user])
        mock_enabled.return_value = False

        count = digest_service.send_weekly_digest(mock_session)

        assert count == 0
        mock_build.assert_not_called()
        mock_send.assert_not_called()

    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._is_digest_enabled")
    def test_skips_users_without_email(
        self, mock_enabled, mock_build, mock_send, mock_session
    ) -> None:
        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = None
        user.is_active = True

        mock_session.exec.return_value = iter([user])

        count = digest_service.send_weekly_digest(mock_session)

        assert count == 0
        mock_enabled.assert_not_called()

    @patch("app.services.digest_service._send_digest_email")
    @patch("app.services.digest_service._build_digest_data")
    @patch("app.services.digest_service._is_digest_enabled")
    @patch("app.services.digest_service.settings.NOTIFICATION_EMAILS_ENABLED", True)
    def test_continues_on_send_failure(
        self, mock_enabled, mock_build, mock_send, mock_session
    ) -> None:
        user1 = MagicMock()
        user1.id = uuid.uuid4()
        user1.email = "fail@example.com"
        user1.is_active = True

        user2 = MagicMock()
        user2.id = uuid.uuid4()
        user2.email = "ok@example.com"
        user2.is_active = True

        mock_session.exec.return_value = iter([user1, user2])
        mock_enabled.return_value = True
        mock_build.return_value = {
            "properties": [],
            "stats": {
                "properties_evaluated": 1,
                "cost_calculations_saved": 0,
            },
            "has_activity": True,
        }
        mock_send.side_effect = [Exception("SMTP error"), None]

        count = digest_service.send_weekly_digest(mock_session)

        # Only user2 succeeded
        assert count == 1
        assert mock_send.call_count == 2


class TestSendDigestEmail:
    @patch("app.utils.send_email")
    @patch("app.utils.render_email_template")
    @patch("app.utils.generate_unsubscribe_token")
    def test_renders_and_sends_digest(self, mock_token, mock_render, mock_send) -> None:
        mock_token.return_value = "test-token"
        mock_render.return_value = "<html>digest</html>"

        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = "user@example.com"
        user.full_name = "Test User"

        digest_data = {
            "properties": [],
            "stats": {
                "properties_evaluated": 2,
                "cost_calculations_saved": 1,
            },
        }

        digest_service._send_digest_email(user, digest_data)

        mock_token.assert_called_once_with(
            user.id, NotificationType.WEEKLY_DIGEST.value
        )
        mock_render.assert_called_once()
        mock_send.assert_called_once()
        call_kwargs = mock_send.call_args[1]
        assert call_kwargs["email_to"] == "user@example.com"
        assert "unsubscribe" in call_kwargs["unsubscribe_url"]

    @patch("app.utils.send_email")
    @patch("app.utils.render_email_template")
    @patch("app.utils.generate_unsubscribe_token")
    def test_uses_email_when_no_full_name(
        self, mock_token, mock_render, mock_send
    ) -> None:
        mock_token.return_value = "tok"
        mock_render.return_value = "<html></html>"

        user = MagicMock()
        user.id = uuid.uuid4()
        user.email = "noname@example.com"
        user.full_name = None

        digest_data = {
            "properties": [],
            "stats": {
                "properties_evaluated": 0,
                "cost_calculations_saved": 0,
            },
        }

        digest_service._send_digest_email(user, digest_data)

        render_ctx = mock_render.call_args[1]["context"]
        assert render_ctx["user_name"] == "noname@example.com"


class _MockColumn:
    """Plain mock supporting SQLAlchemy-style comparison operators."""

    def __ge__(self, other):
        return True

    def __le__(self, other):
        return True

    def __eq__(self, other):
        return True

    def __hash__(self):
        return id(self)


class TestCountSince:
    @patch("app.services.digest_service.select")
    def test_counts_rows(self, mock_select) -> None:
        mock_session = MagicMock()
        mock_session.exec.return_value.one.return_value = 5

        since = datetime.now(timezone.utc) - timedelta(days=7)
        model = MagicMock()
        model.created_at = _MockColumn()
        model.user_id = _MockColumn()

        result = digest_service._count_since(mock_session, model, uuid.uuid4(), since)

        assert result == 5
        mock_session.exec.assert_called_once()
