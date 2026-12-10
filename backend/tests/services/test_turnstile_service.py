"""Unit tests for the Cloudflare Turnstile check on signup."""

import httpx
import pytest

from app.services import turnstile_service

pytestmark = pytest.mark.asyncio


class _Response:
    def __init__(self, status_code: int, body: dict[str, object]) -> None:
        self.status_code = status_code
        self._body = body

    def json(self) -> dict[str, object]:
        return self._body


@pytest.fixture
def siteverify(monkeypatch: pytest.MonkeyPatch) -> dict[str, object]:
    """Capture the siteverify request and let each test pick the answer."""
    captured: dict[str, object] = {"response": _Response(200, {"success": True})}

    async def fake_post(data: dict[str, str]) -> _Response:
        captured["data"] = data
        response = captured["response"]
        if isinstance(response, Exception):
            raise response
        assert isinstance(response, _Response)
        return response

    monkeypatch.setattr(turnstile_service, "_post_siteverify", fake_post)
    monkeypatch.setattr(turnstile_service.settings, "TURNSTILE_SECRET_KEY", "secret")
    return captured


async def test_passes_a_token_cloudflare_accepts(
    siteverify: dict[str, object],
) -> None:
    assert await turnstile_service.verify("tok", "203.0.113.7") is True
    assert siteverify["data"] == {
        "secret": "secret",
        "response": "tok",
        "remoteip": "203.0.113.7",
    }


async def test_rejects_a_token_cloudflare_refuses(
    siteverify: dict[str, object],
) -> None:
    siteverify["response"] = _Response(
        200, {"success": False, "error-codes": ["invalid-input-response"]}
    )
    assert await turnstile_service.verify("tok", None) is False


@pytest.mark.parametrize("token", [None, "", "   "])
async def test_rejects_a_missing_token_without_asking_cloudflare(
    siteverify: dict[str, object], token: str | None
) -> None:
    assert await turnstile_service.verify(token, None) is False
    assert "data" not in siteverify


@pytest.mark.parametrize(
    "failure",
    [httpx.ConnectTimeout("timeout"), _Response(503, {})],
)
async def test_lets_signups_through_when_cloudflare_is_unreachable(
    siteverify: dict[str, object], failure: object
) -> None:
    """An outage at Cloudflare must not block real people from signing up."""
    siteverify["response"] = failure
    assert await turnstile_service.verify("tok", None) is True


async def test_is_off_without_a_secret_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(turnstile_service.settings, "TURNSTILE_SECRET_KEY", None)
    assert turnstile_service.is_enabled() is False
    assert await turnstile_service.verify(None, None) is True
