"""Schemas for opt-in share links of saved calculations."""

from pydantic import BaseModel


class ShareLinkResponse(BaseModel):
    """Share id of a saved calculation; the public URL is built client-side."""

    share_id: str
