"""Auth schemas."""
from pydantic import BaseModel, EmailStr
from typing import Optional


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: str
    type: str  # authority | company
    exp: Optional[int] = None


class LoginRequest(BaseModel):
    email: str
    password: str
    user_type: str  # "authority" | "company"


class AuthorityUserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str  # admin, monitoring_officer, department_head, inspector


class CompanyUserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str  # company_admin, project_manager, compliance_officer
