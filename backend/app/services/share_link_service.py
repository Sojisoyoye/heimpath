"""Opt-in share links for saved calculations.

A saved calculation is private until its owner creates a share link. The link
is a random ``share_id``; revoking it sets the column back to NULL, so the
public lookup by share id stops matching.
"""

import secrets
from typing import Protocol

from sqlmodel import Session

SHARE_ID_BYTES = 8  # secrets.token_urlsafe(8) -> 11 URL-safe characters


class Shareable(Protocol):
    """A persisted record with a nullable ``share_id`` column."""

    share_id: str | None


def enable_share(session: Session, record: Shareable) -> str:
    """Create a share link for the record, or return the existing one.

    Idempotent: calling it again keeps the current ``share_id``.

    Args:
        session: Sync database session.
        record: Ownership-checked record to share.

    Returns:
        The record's share id.
    """
    if not record.share_id:
        record.share_id = secrets.token_urlsafe(SHARE_ID_BYTES)
        session.add(record)
        session.commit()
        session.refresh(record)
    return str(record.share_id)


def disable_share(session: Session, record: Shareable) -> None:
    """Revoke the record's share link (no-op when it is not shared).

    Args:
        session: Sync database session.
        record: Ownership-checked record to stop sharing.
    """
    if record.share_id is None:
        return
    record.share_id = None
    session.add(record)
    session.commit()
