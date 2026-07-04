"""Investigation model for flagged project workflows (Arvion V2)."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class Investigation(Base):
    __tablename__ = "investigations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    authority_id = Column(UUID(as_uuid=True), ForeignKey("authorities.id"), nullable=False, index=True)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    status = Column(String(50), nullable=False, default="open")  # open, in_progress, closed
    priority = Column(String(20), nullable=False, default="medium")  # low, medium, high, critical
    assigned_officer_id = Column(UUID(as_uuid=True), ForeignKey("authority_users.id"), nullable=True)
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="investigations")
    assigned_officer = relationship("AuthorityUser", backref="assigned_investigations")
