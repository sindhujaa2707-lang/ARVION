"""Authority and authority user models (multi-tenant)."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Enum, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid
import enum

from app.database import Base


class SubscriptionPlan(str, enum.Enum):
    BASIC = "basic"       # ₹10 lakh/year
    PRO = "pro"           # ₹20 lakh/year
    ENTERPRISE = "enterprise"  # ₹40 lakh/year


class AuthorityUserRole(str, enum.Enum):
    ADMIN = "admin"
    MONITORING_OFFICER = "monitoring_officer"
    DEPARTMENT_HEAD = "department_head"
    INSPECTOR = "inspector"


class Authority(Base):
    __tablename__ = "authorities"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    name = Column(String(255), nullable=False)
    state = Column(String(100), nullable=False)
    country = Column(String(100), nullable=False, default="India")
    subscription_plan = Column(
        Enum(SubscriptionPlan), nullable=False, default=SubscriptionPlan.BASIC
    )
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    settings = Column(JSONB, default=dict)

    tenant = relationship("Tenant", back_populates="authorities")
    users = relationship("AuthorityUser", back_populates="authority")


class AuthorityUser(Base):
    __tablename__ = "authority_users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    authority_id = Column(UUID(as_uuid=True), ForeignKey("authorities.id"), nullable=False)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(AuthorityUserRole), nullable=False)
    is_active = Column(String(10), default="true")  # sqlite compat
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    authority = relationship("Authority", back_populates="users")
