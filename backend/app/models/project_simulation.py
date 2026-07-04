"""Project timeline simulation persistence."""
from datetime import datetime, date
from sqlalchemy import Column, String, DateTime, Date, ForeignKey, Numeric
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.database import Base


class ProjectSimulation(Base):
    __tablename__ = "project_simulations"

    simulation_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False, index=True)
    scenario = Column(String(50), nullable=False)  # current, investment_improves, milestones_on_schedule
    predicted_completion = Column(Date, nullable=True)
    delay_probability = Column(Numeric(5, 2), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
