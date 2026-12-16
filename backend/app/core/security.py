from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher
from pwdlib.hashers.bcrypt import BcryptHasher

from app.core.config import settings

password_hash = PasswordHash(
    (
        Argon2Hasher(),
        BcryptHasher(),
    )
)


ALGORITHM = "HS256"


def create_access_token(subject: str | Any, expires_delta: timedelta) -> str:
    now = datetime.now(timezone.utc)
    expire = now + expires_delta
    to_encode = {"exp": expire, "iat": now, "sub": str(subject)}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def token_revoked_by_password_change(
    payload: dict[str, Any], password_changed_at: datetime | None
) -> bool:
    """True when a token was issued before the user's last password change.

    A password change or reset signs out every session issued before it.
    ``iat`` has second precision, so the change time is truncated to whole
    seconds: tokens issued in the same second as the change (the fresh login
    cookies of ``PATCH /users/me/password``) stay valid. A token without
    ``iat`` predates this check and so predates any recorded change.
    """
    if password_changed_at is None:
        return False
    iat = payload.get("iat")
    if not isinstance(iat, int | float):
        return True
    if password_changed_at.tzinfo is None:
        password_changed_at = password_changed_at.replace(tzinfo=timezone.utc)
    return int(iat) < int(password_changed_at.timestamp())


def verify_password(
    plain_password: str, hashed_password: str
) -> tuple[bool, str | None]:
    return password_hash.verify_and_update(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return password_hash.hash(password)
