"""Authority and park schemas."""
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class AuthorityBase(BaseModel):
    name: str
    state: str
    country: str = "India"
    subscription_plan: str = "basic"


class AuthorityCreate(AuthorityBase):
    pass


class AuthorityResponse(AuthorityBase):
    id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IndustrialParkBase(BaseModel):
    name: str
    location: str
    state: str
    total_area: Optional[float] = None
    number_of_projects: int = 0


class IndustrialParkCreate(IndustrialParkBase):
    authority_id: UUID


class IndustrialParkResponse(IndustrialParkBase):
    id: UUID
    authority_id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
