"""Contact form schemas."""

from pydantic import BaseModel, EmailStr, Field


class ContactMessageCreate(BaseModel):
    """A message sent through the public contact form."""

    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    message: str = Field(min_length=10, max_length=5000)


class ContactMessageResponse(BaseModel):
    """Confirmation that the message was accepted for delivery."""

    status: str = "received"
