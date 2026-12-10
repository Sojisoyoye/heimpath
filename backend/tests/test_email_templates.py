"""Rendered email snapshots (audit §4 row 11).

Every user-facing email is rendered with sample data and checked for the
shared design: black text on white, one teal button whose label names the
target, and a footer with the one-liner, the legal address and an Imprint
link. Notification and digest emails must keep their unsubscribe link.
"""

import re
import uuid
from collections.abc import Callable
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

import pytest
from jinja2 import StrictUndefined

from app.core.config import settings
from app.models.notification import NotificationType
from app.services import digest_service, lead_drip_service, notification_service
from app.services.pass_confirmation import build_confirmation_email
from app.utils import (
    EMAIL_FOOTER_ONE_LINER,
    _jinja_env,
    generate_email_verification_email,
    generate_new_account_email,
    generate_reset_password_email,
    generate_test_email,
    render_email_template,
)

TEAL = "#009688"
OLD_COLOURS = ("#3498db", "#e74c3c", "#1e3a5f", "#2c3e50", "#0f766e", "#333")
LEGAL_NAME = "HeimPath GmbH"
LEGAL_ADDRESS = "Musterstraße 1, 10115 Berlin, Germany"
UNSUBSCRIBE_URL = "https://app.example.com/unsubscribe?token=abc"


@pytest.fixture(autouse=True)
def strict_templates(monkeypatch: pytest.MonkeyPatch) -> None:
    """A variable a template uses but the caller didn't pass fails the test."""
    monkeypatch.setattr(_jinja_env, "undefined", StrictUndefined)


@pytest.fixture(autouse=True)
def legal_entity(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "LEGAL_ENTITY_NAME", LEGAL_NAME)
    monkeypatch.setattr(settings, "LEGAL_ENTITY_ADDRESS", LEGAL_ADDRESS)


def _frontend() -> str:
    return settings.FRONTEND_HOST.rstrip("/")


def _button_labels(html: str) -> list[str]:
    """Text of every teal MJML button in the email."""
    return [
        label.strip()
        for label in re.findall(
            rf'bgcolor="{TEAL}".*?<a [^>]*>(.*?)</a>', html, flags=re.S
        )
    ]


# White on #009688 is 3.7:1: the label must be WCAG large text (>= 18.66px bold).
BUTTON_TEXT_STYLE = "font-size:19px;font-weight:bold"


def _button_styles(html: str) -> list[str]:
    """Font size and weight of every teal button label."""
    styles = re.findall(rf'bgcolor="{TEAL}".*?<a [^>]*style="([^"]*)"', html, re.S)
    return [
        ";".join(
            part
            for part in style.split(";")
            if part.startswith("font-size") or part.startswith("font-weight")
        )
        for style in styles
    ]


def _notification_html(
    notification_type: NotificationType, action_url: str | None
) -> str:
    """Render a notification through the real service, capturing the email."""
    user = MagicMock(email="buyer@example.com")
    session = MagicMock()
    session.get.return_value = user
    fake_settings = MagicMock(
        emails_enabled=True,
        NOTIFICATION_EMAILS_ENABLED=True,
        FRONTEND_HOST=settings.FRONTEND_HOST,
        PROJECT_NAME=settings.PROJECT_NAME,
    )
    with (
        patch.object(notification_service, "settings", fake_settings),
        patch("app.utils.send_email") as send,
    ):
        notification_service._send_notification_email(
            session,
            uuid.uuid4(),
            notification_type,
            "Property Evaluation Saved",
            "Your property evaluation has been saved.",
            action_url,
        )
    send.assert_called_once()
    assert send.call_args.kwargs["unsubscribe_url"].startswith(
        f"{settings.backend_url}{settings.API_V1_STR}"
        "/notifications/unsubscribe/one-click?token="
    )
    return str(send.call_args.kwargs["html_content"])


def _digest_html(properties_evaluated: int = 1) -> str:
    user = MagicMock(id=uuid.uuid4(), email="buyer@example.com")
    user.full_name = "Ada"
    data = {
        "properties": [
            {"name": "Altbau in Leipzig", "summary": "€250,000 · 70 m²"},
        ],
        "stats": {
            "properties_evaluated": properties_evaluated,
            "cost_calculations_saved": 2,
        },
    }
    with patch("app.utils.send_email") as send:
        digest_service._send_digest_email(user, data)
    assert send.call_args.kwargs["subject"] == "Your properties this week"
    return str(send.call_args.kwargs["html_content"])


def _verify_html() -> str:
    return generate_email_verification_email("buyer@example.com", "tok").html_content


def _reset_html() -> str:
    return generate_reset_password_email(
        "buyer@example.com", "buyer@example.com", "tok"
    ).html_content


def _new_account_html() -> str:
    return generate_new_account_email(
        "new@example.com", "new@example.com", "tok123"
    ).html_content


def _payment_failed_html() -> str:
    return render_email_template(
        template_name="pass_payment_failed.html",
        context={
            "product": "HeimPath Pass",
            "link": f"{_frontend()}/settings?tab=plan",
            "seller_email": "support@heimpath.com",
        },
    )


def _test_email_html() -> str:
    return generate_test_email("admin@example.com").html_content


# (template, renderer, button label or None, needs an unsubscribe link)
CASES: list[tuple[str, Callable[[], str], str | None, bool]] = [
    ("verify_email", _verify_html, "Confirm my email", False),
    ("reset_password", _reset_html, "Choose a new password", False),
    ("new_account", _new_account_html, "Set my password", False),
    ("test_email", _test_email_html, None, False),
    (
        "notification",
        lambda: _notification_html(NotificationType.CALCULATION_SAVED, "/evaluate"),
        "See my evaluation",
        True,
    ),
    ("weekly_digest", _digest_html, "Evaluate your next flat", True),
    ("pass_payment_failed", _payment_failed_html, "Try the payment again", False),
    *[
        (
            f"lead_drip_{step + 1}",
            lambda step=step: (
                lead_drip_service.build_email(uuid.uuid4(), step)[0].html_content
            ),
            label,
            True,
        )
        for step, label in enumerate(
            [
                "Calculate your purchase costs",
                "Check what you could borrow",
                "Read the full notary guide",
                "Check a listing for red flags",
                "See what the pass includes",
            ]
        )
    ],
]


@pytest.mark.parametrize(
    ("render", "label", "needs_unsubscribe"),
    [case[1:] for case in CASES],
    ids=[case[0] for case in CASES],
)
def test_email_snapshot(
    render: Callable[[], str], label: str | None, needs_unsubscribe: bool
) -> None:
    html = render()

    if label is None:
        assert _button_labels(html) == []
    else:
        assert _button_labels(html) == [label]  # exactly one teal button
        assert f"background:{TEAL}" in html
        assert _button_styles(html) == [BUTTON_TEXT_STYLE]
    assert "color:#000000" in html
    assert "background-color:#ffffff" in html
    for colour in OLD_COLOURS:
        assert f"{colour};" not in html and f'"{colour}"' not in html

    assert EMAIL_FOOTER_ONE_LINER in html
    assert f'href="{_frontend()}/imprint"' in html
    assert ">Imprint</a>" in html
    assert f"{LEGAL_NAME}, {LEGAL_ADDRESS}" in html

    assert ("/unsubscribe?token=" in html) is needs_unsubscribe
    assert "{{" not in html and "{%" not in html
    assert "Docs Translated" not in html


def test_new_account_email_sends_a_link_not_a_password() -> None:
    email = generate_new_account_email("new@example.com", "new@example.com", "tok123")
    html = email.html_content
    assert (
        email.subject
        == f"Your {settings.PROJECT_NAME} account is ready: set your password"
    )
    assert f'href="{_frontend()}/reset-password?token=tok123"' in html
    assert "Password:" not in html
    assert "expires in 7 days" in html


def test_test_email_template_exists() -> None:
    email = generate_test_email("admin@example.com")
    assert "Test email" in email.subject
    assert "admin@example.com" in email.html_content


def test_verify_email_subject_and_link() -> None:
    email = generate_email_verification_email("a&b@example.com", "tok", 24)
    assert email.subject == "Confirm your email to start checking flats"
    assert f"{_frontend()}/verify-email?token=tok" in email.html_content
    assert "a&amp;b@example.com" in email.html_content  # escaped
    assert "expires in 24 hours" in email.html_content


def test_reset_password_expiry_is_singular_for_one_hour(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "EMAIL_RESET_TOKEN_EXPIRE_HOURS", 1)
    email = generate_reset_password_email("a@example.com", "a@example.com", "tok")
    assert email.subject == f"Choose a new {settings.PROJECT_NAME} password"
    assert "expires in 1 hour." in email.html_content


def test_digest_is_about_properties_only() -> None:
    html = _digest_html()
    assert "Your properties this week" in html
    assert "Altbau in Leipzig" in html
    assert "you checked 1 property and saved 2 cost calculations" in html
    assert f'href="{_frontend()}/evaluate"' in html
    assert "Unsubscribe from the weekly email" in html
    for hidden in ("Docs Translated", "Translated", "Laws Bookmarked", "Dashboard"):
        assert hidden not in html


def test_notification_link_is_absolute() -> None:
    html = _notification_html(NotificationType.STEP_COMPLETED, "/journeys/123")
    assert f'href="{_frontend()}/journeys/123"' in html
    assert _button_labels(html) == ["Open my buying plan"]
    assert "Unsubscribe from these emails" in html


def test_notification_without_link_has_no_button() -> None:
    html = _notification_html(NotificationType.SYSTEM_ANNOUNCEMENT, None)
    assert _button_labels(html) == []
    assert "/unsubscribe?token=" in html


@pytest.mark.parametrize(
    ("notification_type", "action_url", "label"),
    [
        (NotificationType.STEP_COMPLETED, "/journeys/1", "Open my buying plan"),
        (NotificationType.JOURNEY_DEADLINE, "/journeys/1", "Open my buying plan"),
        (NotificationType.CALCULATION_SAVED, "/evaluate", "See my evaluation"),
        (
            NotificationType.CALCULATION_SAVED,
            "/calculators?tab=costs",
            "See my calculation",
        ),
        (NotificationType.LAW_BOOKMARKED, "/laws/abc", "Read this law"),
        (NotificationType.DOCUMENT_TRANSLATED, "/documents/1", "See my document"),
        (NotificationType.PAYMENT_REMINDER, "/settings?tab=plan", "See my pass"),
        (NotificationType.SYSTEM_ANNOUNCEMENT, "/somewhere", "Open HeimPath"),
        (NotificationType.SYSTEM_ANNOUNCEMENT, None, None),
    ],
)
def test_notification_action_labels_name_the_target(
    notification_type: NotificationType, action_url: str | None, label: str | None
) -> None:
    assert notification_service.action_label(notification_type, action_url) == label


def test_pass_expiry_reminder_offers_the_extension() -> None:
    from app.core.passes import THE_PASS

    label = notification_service.action_label(
        NotificationType.SUBSCRIPTION_EXPIRING, "/settings?tab=plan"
    )
    months = THE_PASS.duration_months
    price = THE_PASS.price_eur_cents // 100
    expected = (
        f"Extend {months} months – €{price}" if months else f"Buy the pass – €{price}"
    )
    assert label == expected
    assert "View details" not in str(label)


def test_pass_confirmation_keeps_legal_content_and_gets_the_footer(db) -> None:  # type: ignore[no-untyped-def]
    from tests.api.routes.test_pass_confirmation import _purchase

    purchase = _purchase(db, purchased_at=datetime(2026, 12, 1, tzinfo=timezone.utc))
    html = build_confirmation_email(db, purchase).html_content

    assert "Right of withdrawal" in html
    assert "Model withdrawal form" in html
    assert _button_labels(html) == []  # the confirmation has no call to action
    assert f'href="{_frontend()}/imprint"' in html
    assert f"{LEGAL_NAME}, {LEGAL_ADDRESS}" in html
    assert "/unsubscribe?token=" not in html
    for colour in OLD_COLOURS:
        assert f"{colour};" not in html and f'"{colour}"' not in html


def test_digest_says_how_many_more_properties_are_not_listed() -> None:
    assert "and 6 more" in _digest_html(properties_evaluated=7)
    assert " more<" not in _digest_html(properties_evaluated=1)


def test_digest_list_unsubscribe_points_at_the_one_click_endpoint() -> None:
    user = MagicMock(id=uuid.uuid4(), email="buyer@example.com")
    user.full_name = None
    data = {
        "properties": [],
        "stats": {"properties_evaluated": 1, "cost_calculations_saved": 0},
    }
    with patch("app.utils.send_email") as send:
        digest_service._send_digest_email(user, data)
    header_url = send.call_args.kwargs["unsubscribe_url"]
    assert header_url.startswith(
        f"{settings.backend_url}{settings.API_V1_STR}"
        "/notifications/unsubscribe/one-click?token="
    )
    html = send.call_args.kwargs["html_content"]
    assert f'href="{_frontend()}/unsubscribe?token=' in html


@pytest.mark.parametrize(
    ("action_url", "expected"),
    [
        ("/evaluate", "{host}/evaluate"),
        ("evaluate", "{host}/evaluate"),
        ("/settings?tab=plan", "{host}/settings?tab=plan"),
        ("//evaluate", "{host}/evaluate"),
        ("https://other.example.com/x", "https://other.example.com/x"),
        (None, None),
        ("", ""),
    ],
)
def test_absolute_url(action_url: str | None, expected: str | None) -> None:
    host = _frontend()
    want = expected.format(host=host) if expected else expected
    assert notification_service._absolute_url(action_url) == want
