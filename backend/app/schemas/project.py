"""Project, allocation, commitment, milestone schemas."""
from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel


# Land allocation
class LandAllocationBase(BaseModel):
    plot_number: str
    land_area: float
    allocation_date: datetime
    agreement_document_url: Optional[str] = None
    project_name: str


class LandAllocationCreate(LandAllocationBase):
    park_id: UUID
    company_id: UUID


class LandAllocationResponse(LandAllocationBase):
    id: UUID
    park_id: UUID
    company_id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Project
class ProjectBase(BaseModel):
    status: str = "active"


class ProjectCreate(BaseModel):
    allocation_id: UUID
    authority_id: UUID
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class ProjectResponse(ProjectBase):
    id: UUID
    allocation_id: UUID
    authority_id: UUID
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ProjectListItem(ProjectResponse):
    """Project row for list endpoints (includes allocation for display name)."""

    allocation: Optional[LandAllocationResponse] = None


class ProjectMapItem(BaseModel):
    id: UUID
    project_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    risk_level: Optional[str] = None
    status: str = "active"

    class Config:
        from_attributes = True


class ProjectDetail(ProjectResponse):
    allocation: Optional[LandAllocationResponse] = None
    commitment: Optional["CommitmentResponse"] = None
    milestones: List["MilestoneResponse"] = []
    latest_update: Optional["ProjectUpdateResponse"] = None
    risk_score: Optional[float] = None
    risk_level: Optional[str] = None


# Commitment
class CommitmentBase(BaseModel):
    investment_committed: Decimal
    jobs_committed: int
    construction_start_date: Optional[date] = None
    construction_completion_date: Optional[date] = None
    production_start_date: Optional[date] = None


class CommitmentCreate(CommitmentBase):
    project_id: UUID


class CommitmentResponse(CommitmentBase):
    id: UUID
    project_id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Milestone
class MilestoneBase(BaseModel):
    milestone_name: str
    planned_date: Optional[date] = None
    actual_date: Optional[date] = None
    status: str = "pending"


class MilestoneCreate(MilestoneBase):
    project_id: UUID


class MilestoneResponse(MilestoneBase):
    id: UUID
    project_id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Project update
class UpdateAttachmentResponse(BaseModel):
    id: UUID
    attachment_type: str
    file_url: str
    file_name: Optional[str] = None

    class Config:
        from_attributes = True


class ProjectUpdateBase(BaseModel):
    update_date: datetime
    construction_progress_percent: Optional[float] = None
    investment_spent: Optional[float] = None
    employees_hired: Optional[int] = None
    comments: Optional[str] = None


class ProjectUpdateCreate(ProjectUpdateBase):
    project_id: UUID
    attachments: Optional[List[dict]] = None  # [{attachment_type, file_url, file_name}]


class ProjectUpdateResponse(ProjectUpdateBase):
    id: UUID
    project_id: UUID
    submitted_by: Optional[str] = None
    created_at: Optional[datetime] = None
    attachments: List[UpdateAttachmentResponse] = []

    class Config:
        from_attributes = True


# Fix forward refs
ProjectDetail.model_rebuild()
CommitmentResponse.model_rebuild()
