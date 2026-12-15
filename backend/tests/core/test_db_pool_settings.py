"""Database pool sizes come from settings, so production can scale them."""

import pytest

from app.core import config
from app.core.config import Settings
from app.core.database import async_engine
from app.core.db import engine


def test_pool_size_defaults() -> None:
    fields = Settings.model_fields
    assert fields["DB_POOL_SIZE"].default == 3
    assert fields["DB_MAX_OVERFLOW"].default == 5
    assert fields["DB_ASYNC_POOL_SIZE"].default == 3
    assert fields["DB_ASYNC_MAX_OVERFLOW"].default == 5


def test_pool_sizes_read_from_the_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DB_POOL_SIZE", "5")
    monkeypatch.setenv("DB_MAX_OVERFLOW", "10")
    monkeypatch.setenv("DB_ASYNC_POOL_SIZE", "4")
    monkeypatch.setenv("DB_ASYNC_MAX_OVERFLOW", "6")

    settings = config.Settings()  # type: ignore[call-arg]

    assert settings.DB_POOL_SIZE == 5
    assert settings.DB_MAX_OVERFLOW == 10
    assert settings.DB_ASYNC_POOL_SIZE == 4
    assert settings.DB_ASYNC_MAX_OVERFLOW == 6


def test_engines_use_the_configured_pool_sizes() -> None:
    settings = config.settings
    assert engine.pool.size() == settings.DB_POOL_SIZE
    assert engine.pool._max_overflow == settings.DB_MAX_OVERFLOW  # type: ignore[attr-defined]
    assert async_engine.pool.size() == settings.DB_ASYNC_POOL_SIZE  # type: ignore[attr-defined]
    assert (
        async_engine.pool._max_overflow  # type: ignore[attr-defined]
        == settings.DB_ASYNC_MAX_OVERFLOW
    )
