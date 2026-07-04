"""Common schemas and enums."""
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class TimestampMixin(BaseModel):
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class PaginatedResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list
