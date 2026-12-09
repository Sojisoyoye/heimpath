"""Unit tests for share_link_service (opt-in share links)."""

from dataclasses import dataclass
from unittest.mock import MagicMock

import pytest
from sqlalchemy.exc import IntegrityError

from app.services import share_link_service


@dataclass
class _Record:
    share_id: str | None = None


def _collision() -> IntegrityError:
    return IntegrityError("UPDATE ...", {}, Exception("duplicate share_id"))


def test_enable_share_keeps_an_existing_id() -> None:
    session = MagicMock()
    record = _Record(share_id="existing")

    assert share_link_service.enable_share(session, record) == "existing"
    session.commit.assert_not_called()


def test_enable_share_retries_once_on_collision() -> None:
    session = MagicMock()
    session.commit.side_effect = [_collision(), None]
    record = _Record()

    share_id = share_link_service.enable_share(session, record)

    assert share_id == record.share_id
    assert share_id
    assert session.commit.call_count == 2
    session.rollback.assert_called_once()


def test_enable_share_gives_up_after_the_retry() -> None:
    session = MagicMock()
    session.commit.side_effect = [_collision(), _collision()]

    with pytest.raises(IntegrityError):
        share_link_service.enable_share(session, _Record())
    assert session.commit.call_count == share_link_service.SHARE_ID_ATTEMPTS


def test_disable_share_is_a_noop_when_not_shared() -> None:
    session = MagicMock()
    share_link_service.disable_share(session, _Record())
    session.commit.assert_not_called()
