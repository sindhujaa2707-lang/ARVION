"""Project commitment model."""
from datetime import datetime, date
from sqlalchemy import Column, String, DateTime, Date, ForeignKey, Numeric, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class ProjectCommitment(Base):
    __tablename__ = "project_commitments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    investment_committed = Column(Numeric(18, 2), nullable=False)  # in rupees
    jobs_committed = Column(Integer, nullable=False)
    construction_start_date = Column(Date, nullable=True)
    construction_completion_date = Column(Date, nullable=True)
    production_start_date = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="commitment")
