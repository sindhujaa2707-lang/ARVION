"""Project risk history for tracking risk score over time."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class ProjectRiskHistory(Base):
    __tablename__ = "project_risk_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    risk_score = Column(Numeric(5, 2), nullable=False)
    risk_level = Column(String(20), nullable=False)  # low, medium, high
    calculated_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="risk_history")
