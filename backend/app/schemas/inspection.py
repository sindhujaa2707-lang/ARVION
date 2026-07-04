"""Inspection schemas."""
from datetime import datetime, date
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class InspectionBase(BaseModel):
    inspection_date: Optional[date] = None
    inspection_status: str = "scheduled"
    findings: Optional[str] = None
    report_document_url: Optional[str] = None


class InspectionCreate(InspectionBase):
    project_id: UUID
    inspector_id: Optional[UUID] = None


class InspectionResponse(InspectionBase):
    id: UUID
    project_id: UUID
    inspector_id: Optional[UUID] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
