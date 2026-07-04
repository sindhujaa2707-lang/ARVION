"""Project update and attachments."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Integer, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class ProjectUpdate(Base):
    __tablename__ = "project_updates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    update_date = Column(DateTime, nullable=False)
    construction_progress_percent = Column(Numeric(5, 2), nullable=True)
    investment_spent = Column(Numeric(18, 2), nullable=True)
    employees_hired = Column(Integer, nullable=True)
    comments = Column(Text, nullable=True)
    submitted_by = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="updates")
    attachments = relationship("UpdateAttachment", back_populates="project_update")


class UpdateAttachment(Base):
    __tablename__ = "update_attachments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_update_id = Column(UUID(as_uuid=True), ForeignKey("project_updates.id"), nullable=False)
    attachment_type = Column(String(50), nullable=False)  # site_photo, document, compliance_report
    file_url = Column(Text, nullable=False)
    file_name = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project_update = relationship("ProjectUpdate", back_populates="attachments")
