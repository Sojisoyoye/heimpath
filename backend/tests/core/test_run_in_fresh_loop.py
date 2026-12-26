"""run_in_fresh_loop: Celery tasks reuse the async engine across event loops."""

import logging

import pytest
from sqlalchemy import text

from app.core.database import AsyncSessionLocal, run_in_fresh_loop


async def _select_one() -> int:
    async with AsyncSessionLocal() as session:
        return int((await session.execute(text("SELECT 1"))).scalar_one())


def test_repeated_runs_log_no_closed_loop_errors(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Each run opens connections in its own loop; none leak to the next one.

    Before, the next run closed the previous run's pooled connections from a
    new loop and SQLAlchemy logged "RuntimeError: Event loop is closed" (sent
    to Sentry from every scheduled task).
    """
    caplog.set_level(logging.ERROR, logger="sqlalchemy.pool")

    results = [run_in_fresh_loop(_select_one) for _ in range(3)]

    assert results == [1, 1, 1]
    assert not [r for r in caplog.records if r.levelno >= logging.ERROR]
