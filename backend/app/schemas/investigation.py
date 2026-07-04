"""Investigation schemas (Arvion V2)."""
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class InvestigationCreate(BaseModel):
    project_id: UUID
    priority: str = "medium"  # low, medium, high, critical


class InvestigationUpdate(BaseModel):
    status: Optional[str] = None  # open, in_progress, closed
    priority: Optional[str] = None
    assigned_officer_id: Optional[UUID] = None
    resolution_notes: Optional[str] = None


class InvestigationResponse(BaseModel):
    id: UUID
    project_id: UUID
    authority_id: UUID
    status: str
    priority: str
    assigned_officer_id: Optional[UUID] = None
    assigned_officer_name: Optional[str] = None
    resolution_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
