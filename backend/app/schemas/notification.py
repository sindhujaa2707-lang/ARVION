"""Notification schemas."""
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class NotificationBase(BaseModel):
    type: str
    message: str


class NotificationCreate(NotificationBase):
    authority_id: UUID
    project_id: Optional[UUID] = None
    user_id: Optional[UUID] = None


class NotificationResponse(NotificationBase):
    id: UUID
    authority_id: UUID
    project_id: Optional[UUID] = None
    user_id: Optional[UUID] = None
    status: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NotificationReadUpdate(BaseModel):
    status: str = "read"
