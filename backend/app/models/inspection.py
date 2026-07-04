"""Inspection model."""
from datetime import datetime, date
from sqlalchemy import Column, String, DateTime, Date, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class Inspection(Base):
    __tablename__ = "inspections"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    inspector_id = Column(UUID(as_uuid=True), ForeignKey("authority_users.id"), nullable=True)
    inspection_date = Column(Date, nullable=True)
    inspection_status = Column(String(50), default="scheduled")  # scheduled, completed, cancelled, rescheduled
    findings = Column(Text, nullable=True)
    report_document_url = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="inspections")
