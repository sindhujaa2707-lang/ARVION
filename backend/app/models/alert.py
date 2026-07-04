"""Alert model."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    alert_type = Column(String(100), nullable=False)  # milestone_delayed, investment_low, hiring_gap, no_updates
    risk_level = Column(String(20), nullable=False)  # low, medium, high
    reason = Column(Text, nullable=True)
    is_acknowledged = Column(String(10), default="false")
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="alerts")
