import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Literal

from pydantic import EmailStr, model_validator
from sqlalchemy import Column, DateTime
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

# Languages the product is available in (task #323). Keep in sync with
# SUPPORTED_LOCALES in frontend/src/i18n/locales.ts.
PreferredLanguage = Literal["en", "de"]


def get_datetime_utc() -> datetime:
    return datetime.now(timezone.utc)


class SubscriptionTier(str, Enum):
    """User subscription tier levels."""

    FREE = "free"
    PREMIUM = "premium"
    ENTERPRISE = "enterprise"


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    full_name: str | None = Field(default=None, max_length=255)
    citizenship: str | None = Field(default=None, max_length=50)


# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)
    email_verified: bool = True


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on update, all are optional
class UserUpdate(UserBase):
    email: EmailStr | None = Field(default=None, max_length=255)  # type: ignore
    password: str | None = Field(default=None, min_length=8, max_length=128)


class UserUpdateMe(SQLModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)
    citizenship: str | None = Field(default=None, max_length=50)
    preferred_language: PreferredLanguage | None = None


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    email_verified: bool = Field(default=False)
    # The retired onboarding columns (onboarding_completed, onboarding_persona)
    # are no longer mapped; a follow-up migration drops them. Until then the
    # database fills onboarding_completed with its server default on insert.
    # Language for the app, emails and checkout (task #323).
    preferred_language: str = Field(default="en", max_length=5)
    subscription_tier: SubscriptionTier = Field(
        default=SubscriptionTier.FREE,
        sa_column=Column(
            SAEnum(SubscriptionTier, values_callable=lambda x: [e.value for e in x]),
            nullable=False,
        ),
    )
    stripe_customer_id: str | None = Field(
        default=None, max_length=255, unique=True, index=True
    )
    stripe_subscription_id: str | None = Field(
        default=None, max_length=255, unique=True
    )
    avatar_url: str | None = Field(default=None)
    # One-time pass (#312). Derived from the pass_purchase ledger; kept on the
    # user row so entitlement checks need no join. pass_code set with
    # pass_expires_at NULL = lifetime access. See app.services.pass_service.
    pass_code: str | None = Field(default=None, max_length=20)
    pass_expires_at: datetime | None = Field(
        default=None,
        index=True,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    pass_reminder_sent_at: datetime | None = Field(
        default=None,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    # Access and refresh tokens issued before this are rejected, so a password
    # change or reset signs out every other session. See
    # app.core.security.token_revoked_by_password_change.
    password_changed_at: datetime | None = Field(
        default=None,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
        sa_column_kwargs={"onupdate": get_datetime_utc},
    )


# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    email_verified: bool = False
    preferred_language: str = "en"
    avatar_url: str | None = None
    subscription_tier: SubscriptionTier = SubscriptionTier.FREE
    pass_code: str | None = None
    pass_expires_at: datetime | None = None
    created_at: datetime | None = None

    @model_validator(mode="after")
    def _report_effective_tier(self) -> "UserPublic":
        """Report the tier a one-time pass unlocks, so clients gate on one field."""
        from app.services.pass_service import active_pass, effective_tier

        self.subscription_tier = effective_tier(self)
        if active_pass(self) is None:
            # An expired pass is history, not a plan; keep the end date only.
            self.pass_code = None
        return self


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


# Generic message
class Message(SQLModel):
    message: str


# JSON payload containing access token
class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


# Contents of JWT token
class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)
