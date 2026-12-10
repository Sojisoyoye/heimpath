"""Redeem codes for a free HeimPath Pass (task #320).

Admins create single-use codes (e.g. for beta testers). Redeeming one adds a
zero-amount row to the ``pass_purchase`` ledger, so the free months stack
with paid passes and every entitlement check keeps working unchanged.

Each account can redeem one code: codes are a beta perk, not a way to chain
free passes.
"""

import logging
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.passes import get_pass
from app.models import PassPurchase, PassRedeemCode
from app.services.pass_service import has_lifetime_pass, lock_user, recompute_user_pass

logger = logging.getLogger(__name__)

# No 0/O or 1/I/L, so codes survive being read out or typed from a screenshot.
_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
_GROUP = 4
_GROUPS = 2
CODE_PREFIX = "BETA"
# Ledger key for a redemption; stripe_checkout_session_id is unique, which
# makes redeeming a code idempotent.
LEDGER_KEY_PREFIX = "redeem:"
MAX_CODES_PER_BATCH = 200


class RedeemError(Exception):
    """A code cannot be redeemed. ``code`` is a stable machine-readable reason."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class RedeemResult:
    duration_months: int
    pass_expires_at: datetime | None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def normalise_code(raw: str) -> str:
    """Upper-case, strip spaces; accept codes typed without dashes."""
    cleaned = "".join(ch for ch in raw.upper() if ch.isalnum())
    if cleaned.startswith(CODE_PREFIX):
        body = cleaned[len(CODE_PREFIX) :]
        groups = [body[i : i + _GROUP] for i in range(0, len(body), _GROUP)]
        return "-".join([CODE_PREFIX, *groups])
    return raw.strip().upper()


def _new_code() -> str:
    groups = [
        "".join(secrets.choice(_ALPHABET) for _ in range(_GROUP))
        for _ in range(_GROUPS)
    ]
    return "-".join([CODE_PREFIX, *groups])


def create_codes(
    session: Session,
    *,
    count: int,
    duration_months: int,
    source: str | None,
    note: str | None,
    expires_at: datetime | None,
    created_by_id: uuid.UUID | None,
) -> list[PassRedeemCode]:
    """Create ``count`` unused codes. Commits."""
    if not 1 <= count <= MAX_CODES_PER_BATCH:
        raise ValueError(f"count must be between 1 and {MAX_CODES_PER_BATCH}")
    existing = set(session.execute(select(PassRedeemCode.code)).scalars())
    codes: list[PassRedeemCode] = []
    while len(codes) < count:
        candidate = _new_code()
        if candidate in existing:
            continue
        existing.add(candidate)
        codes.append(
            PassRedeemCode(
                id=uuid.uuid4(),
                code=candidate,
                duration_months=duration_months,
                source=source,
                note=note,
                expires_at=expires_at,
                created_by_id=created_by_id,
            )
        )
    session.add_all(codes)
    session.commit()
    for code in codes:
        session.refresh(code)
    return codes


def redeem_code(session: Session, *, user_id: uuid.UUID, raw_code: str) -> RedeemResult:
    """Redeem a code for ``user_id``. Commits on success.

    Raises RedeemError with reason:
    - ``code_invalid``: unknown, already used or expired (one message, so codes
      cannot be probed for their state);
    - ``already_redeemed``: this account has redeemed a code before;
    - ``lifetime_pass``: the account already has lifetime access.
    """
    definition = get_pass("buyer")
    assert definition is not None
    code_value = normalise_code(raw_code)

    user = lock_user(session, user_id)
    if user is None:
        raise RedeemError("code_invalid", "This code is not valid.")

    previous = session.execute(
        select(PassRedeemCode.id).where(PassRedeemCode.redeemed_by_id == user_id)
    ).first()
    if previous is not None:
        raise RedeemError(
            "already_redeemed", "This account has already redeemed a code."
        )
    if has_lifetime_pass(user):
        raise RedeemError("lifetime_pass", "You already have lifetime access.")

    code = session.execute(
        select(PassRedeemCode)
        .where(PassRedeemCode.code == code_value)
        .with_for_update()
    ).scalar_one_or_none()
    now = _utcnow()
    expires_at = code.expires_at if code is not None else None
    if expires_at is not None and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if (
        code is None
        or code.redeemed_at is not None
        or (expires_at is not None and expires_at <= now)
    ):
        session.rollback()
        raise RedeemError("code_invalid", "This code is not valid.")

    session.add(
        PassPurchase(
            id=uuid.uuid4(),
            user_id=user.id,
            pass_code=definition.code.value,
            duration_months=code.duration_months,
            amount_cents=0,
            currency="eur",
            stripe_checkout_session_id=f"{LEDGER_KEY_PREFIX}{code.id}",
            stripe_payment_intent_id=None,
            purchased_at=now,
            ordered_at=now,
            features=list(definition.live_features),
        )
    )
    code.redeemed_by_id = user.id
    code.redeemed_at = now
    session.add(code)
    session.flush()
    recompute_user_pass(session, user, now=now)
    session.commit()
    session.refresh(user)
    logger.info("user %s redeemed pass code %s", user.id, code.id)
    return RedeemResult(
        duration_months=int(code.duration_months),
        pass_expires_at=user.pass_expires_at,
    )
