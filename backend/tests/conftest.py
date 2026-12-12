from collections.abc import AsyncGenerator, Generator

import pytest
import pytest_asyncio
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlmodel import Session, delete

from app.core.config import settings
from app.core.db import engine, init_db
from app.main import app
from app.models import User
from tests.utils.user import authentication_token_from_email
from tests.utils.utils import get_superuser_token_headers


# Sync fixtures (backward compatibility)
@pytest.fixture(scope="session", autouse=True)
def db() -> Generator[Session, None, None]:
    alembic_cfg = Config("alembic.ini")
    command.upgrade(alembic_cfg, "head")
    with Session(engine) as session:
        init_db(session)
        yield session
        statement = delete(User)
        session.execute(statement)
        session.commit()


@pytest.fixture(scope="module")
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as c:
        yield c


_MVP_FEATURE_FLAGS = (
    "FEATURE_RENTAL_JOURNEY_ENABLED",
    "FEATURE_DOCUMENTS_ENABLED",
    "FEATURE_CONTRACT_EXPLAINER_ENABLED",
    "FEATURE_PROFESSIONALS_ENABLED",
)


@pytest.fixture(autouse=True)
def enable_mvp_feature_flags(monkeypatch: pytest.MonkeyPatch) -> None:
    """Enable hidden-at-launch features so their existing tests keep running.

    Tests that check the disabled behaviour set the flag back to False.
    """
    for flag in _MVP_FEATURE_FLAGS:
        monkeypatch.setattr(settings, flag, True)


@pytest.fixture(autouse=True)
def no_content_translation_provider(monkeypatch: pytest.MonkeyPatch) -> None:
    """Never send bios or reviews to the real AI provider from a test.

    Professional profiles translate on view (task #323); tests that exercise
    translation patch in a fake client and fake call themselves.
    """
    from app.services import content_translation_service

    monkeypatch.setattr(
        content_translation_service, "_get_anthropic_client", lambda: None
    )


@pytest.fixture(autouse=True)
def unlimited_share_views(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep the per-IP share-view limit out of unrelated tests.

    Every test client shares one IP, so share-link tests across the suite would
    otherwise add up against the 60-per-minute cap. test_share_view_rate_limit
    patches in its own limiter.
    """
    from app.services import rate_limit_service

    monkeypatch.setattr(
        rate_limit_service,
        "record_share_view",
        lambda _ip: rate_limit_service.RateLimitInfo(
            is_locked=False, attempts_remaining=60, lockout_expires_at=None
        ),
    )


@pytest.fixture(autouse=True)
def clear_client_cookies(request: pytest.FixtureRequest) -> None:
    """Clear the module-scoped client's cookie jar before each test.

    Login endpoints now set HttpOnly cookies.  Without this fixture, cookies
    from one test would leak into the next, causing "unauthenticated" tests to
    accidentally pass because the cookie jar still holds a valid access_token.

    Only active when the ``client`` fixture is already used by the current test
    so that unit/seed test modules without an HTTP client are not affected.
    """
    if "client" in request.fixturenames:
        http_client: TestClient = request.getfixturevalue("client")
        http_client.cookies.clear()


@pytest.fixture(scope="module")
def superuser_token_headers(client: TestClient) -> dict[str, str]:
    return get_superuser_token_headers(client)


@pytest.fixture(scope="module")
def normal_user_token_headers(client: TestClient, db: Session) -> dict[str, str]:
    return authentication_token_from_email(
        client=client, email=settings.EMAIL_TEST_USER, db=db
    )


# Async fixtures (new)
@pytest.fixture(scope="session")
def async_engine():
    """Create async engine for tests."""
    return create_async_engine(
        str(settings.ASYNC_DATABASE_URI),
        echo=False,
    )


@pytest.fixture(scope="session")
def async_session_factory(async_engine):
    """Create async session factory for tests."""
    return async_sessionmaker(
        async_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )


@pytest_asyncio.fixture
async def async_db(async_session_factory) -> AsyncGenerator[AsyncSession, None]:
    """Provide async database session for tests."""
    async with async_session_factory() as session:
        yield session


@pytest_asyncio.fixture
async def async_client() -> AsyncGenerator[AsyncClient, None]:
    """Provide async HTTP client for tests."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        yield client
