"""Opt-in share links for saved calculations.

A saved calculation is private until its owner creates a share link. The link
is a random ``share_id``; revoking it sets the column back to NULL, so the
public lookup by share id stops matching.
"""

import secrets
from typing import Protocol

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

SHARE_ID_BYTES = 16  # secrets.token_urlsafe(16) -> 22 URL-safe characters (128 bits)
SHARE_ID_ATTEMPTS = 2

# Sent on every public share-link response, errors included: shared views
# are private links that can be revoked, so nothing may cache or index them.
PUBLIC_SHARE_HEADERS = {
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
}


class Shareable(Protocol):
    """A persisted record with a nullable ``share_id`` column."""

    share_id: str | None


def enable_share(session: Session, record: Shareable) -> str:
    """Create a share link for the record, or return the existing one.

    Idempotent: calling it again keeps the current ``share_id``. Retries once
    with a new id if the random id collides with an existing one.

    Args:
        session: Sync database session.
        record: Ownership-checked record to share.

    Returns:
        The record's share id.
    """
    if record.share_id:
        return str(record.share_id)

    for attempt in range(1, SHARE_ID_ATTEMPTS + 1):
        record.share_id = secrets.token_urlsafe(SHARE_ID_BYTES)
        session.add(record)
        try:
            session.commit()
        except IntegrityError:
            # share_id is unique: a collision is astronomically rare, so one
            # retry with a fresh id is enough
            session.rollback()
            if attempt == SHARE_ID_ATTEMPTS:
                raise
            continue
        break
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


def shared_not_found(detail: str) -> HTTPException:
    """404 for an unknown or revoked share id, with the public share headers."""
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=detail,
        headers=PUBLIC_SHARE_HEADERS,
    )
