"""Company schemas."""
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, EmailStr


class CompanyBase(BaseModel):
    name: str
    industry_type: str
    contact_person: str
    contact_email: str
    phone: Optional[str] = None
    headquarters_location: Optional[str] = None


class CompanyCreate(CompanyBase):
    pass


class CompanyResponse(CompanyBase):
    id: UUID
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
