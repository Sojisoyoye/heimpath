"""Public contact form: validation, rate limit, delivery."""

from collections.abc import Iterator
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.api.routes import contact
from app.core.config import settings
from app.schemas.contact import ContactMessageCreate
from app.services import rate_limit_service

URL = f"{settings.API_V1_STR}/contact/"
VALID = {
    "name": "Ada Buyer",
    "email": "ada@example.com",
    "message": "I have a question about the pass.",
}


def _info(locked: bool) -> rate_limit_service.RateLimitInfo:
    return rate_limit_service.RateLimitInfo(
        is_locked=locked, attempts_remaining=0 if locked else 4, lockout_expires_at=None
    )


@pytest.fixture
def emails_on() -> Iterator[MagicMock]:
    with patch.object(contact, "settings") as mock_settings:
        mock_settings.emails_enabled = True
        mock_settings.CONTACT_EMAIL = "support@heimpath.com"
        yield mock_settings


@pytest.mark.usefixtures("emails_on")
def test_accepts_a_message_and_sends_it_in_the_background(client: TestClient) -> None:
    with (
        patch.object(
            rate_limit_service, "record_contact_message", return_value=_info(False)
        ),
        patch.object(contact, "send_email") as send,
    ):
        response = client.post(URL, json=VALID)

    assert response.status_code == 202
    assert response.json() == {"status": "received"}
    send.assert_called_once()
    kwargs = send.call_args.kwargs
    assert kwargs["email_to"] == "support@heimpath.com"
    assert kwargs["reply_to"] == "ada@example.com"


@pytest.mark.usefixtures("emails_on")
def test_rate_limited_sender_gets_429(client: TestClient) -> None:
    with (
        patch.object(
            rate_limit_service, "record_contact_message", return_value=_info(True)
        ),
        patch.object(contact, "send_email") as send,
    ):
        response = client.post(URL, json=VALID)

    assert response.status_code == 429
    assert "Retry-After" in response.headers
    send.assert_not_called()


def test_without_email_delivery_the_form_says_so(client: TestClient) -> None:
    with patch.object(contact, "settings") as mock_settings:
        mock_settings.emails_enabled = False
        response = client.post(URL, json=VALID)

    assert response.status_code == 503
    assert response.json()["detail"] == contact.UNAVAILABLE_DETAIL


@pytest.mark.parametrize(
    "field,value",
    [("name", ""), ("email", "not-an-email"), ("message", "short")],
)
@pytest.mark.usefixtures("emails_on")
def test_invalid_fields_are_rejected(
    client: TestClient, field: str, value: str
) -> None:
    response = client.post(URL, json={**VALID, field: value})

    assert response.status_code == 422


def test_message_html_is_escaped() -> None:
    data = ContactMessageCreate(
        name="Eve\n<b>", email="eve@example.com", message="<script>alert(1)</script>"
    )
    with patch.object(contact, "send_email") as send:
        contact._deliver(data)

    kwargs = send.call_args.kwargs
    assert "<script>" not in kwargs["html_content"]
    assert "&lt;script&gt;" in kwargs["html_content"]
    assert "\n" not in kwargs["subject"]
