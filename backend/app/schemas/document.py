"""Document schemas."""
from datetime import datetime
from typing import Optional, Any
from uuid import UUID
from pydantic import BaseModel, field_validator


class DocumentBase(BaseModel):
    document_type: str
    file_url: str
    file_name: Optional[str] = None


class DocumentCreate(DocumentBase):
    project_id: UUID


class DocumentResponse(DocumentBase):
    id: UUID
    project_id: UUID
    upload_date: Optional[datetime] = None
    extracted_commitments: Optional[dict] = None
    compliance_flags: Optional[dict] = None
    created_at: Optional[datetime] = None

    @field_validator("compliance_flags", mode="before")
    @classmethod
    def normalize_compliance_flags(cls, v: Any) -> Optional[dict]:
        if v is None:
            return None
        if isinstance(v, list):
            return {}
        if isinstance(v, dict):
            return v
        return None

    class Config:
        from_attributes = True
