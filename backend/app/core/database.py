"""Async database configuration for SQLAlchemy."""

import asyncio
from collections.abc import AsyncGenerator, Awaitable, Callable
from typing import TypeVar

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings

# asyncpg accepts server-side GUC overrides via server_settings.
# statement_timeout is in milliseconds (same unit as DB_STATEMENT_TIMEOUT_MS).
_async_connect_args: dict[str, object] = {
    "server_settings": {"statement_timeout": str(settings.DB_STATEMENT_TIMEOUT_MS)},
}
if settings.DATABASE_USE_SSL:
    _async_connect_args["ssl"] = True

async_engine = create_async_engine(
    str(settings.ASYNC_DATABASE_URI),
    echo=settings.ENVIRONMENT == "local",
    pool_pre_ping=True,
    connect_args=_async_connect_args,
    pool_size=settings.DB_ASYNC_POOL_SIZE,
    max_overflow=settings.DB_ASYNC_MAX_OVERFLOW,
    pool_timeout=30,
    pool_recycle=1800,
)

AsyncSessionLocal = async_sessionmaker(
    async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_async_db() -> AsyncGenerator[AsyncSession, None]:
    """Provide async database session dependency."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


T = TypeVar("T")


def run_in_fresh_loop(main: Callable[[], Awaitable[T]]) -> T:
    """Run ``main()`` with ``asyncio.run()`` for a sync Celery task.

    Each call gets a new event loop, and pooled asyncpg connections belong to
    the loop that opened them. So this run's connections are closed before
    its loop ends, and any left from an earlier run (whose loop is already
    closed and cannot close them) are dropped without closing. Closing those
    from the new loop logged "RuntimeError: Event loop is closed" on every
    scheduled task run.
    """

    async def _wrapped() -> T:
        await async_engine.dispose(close=False)
        try:
            return await main()
        finally:
            await async_engine.dispose()

    return asyncio.run(_wrapped())
