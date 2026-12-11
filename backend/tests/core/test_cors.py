"""CORS preflight for the headers the frontend sends."""

from fastapi.testclient import TestClient

from app.core.config import settings


def test_preflight_allows_turnstile_header(client: TestClient) -> None:
    """Signup sends X-Turnstile-Token; the preflight must allow it."""
    origin = settings.FRONTEND_HOST.rstrip("/")
    response = client.options(
        f"{settings.API_V1_STR}/auth/register",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-turnstile-token",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    allowed = response.headers["access-control-allow-headers"].lower()
    assert "x-turnstile-token" in allowed
