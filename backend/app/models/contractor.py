"""Contractor and project-contractor association for graph relationship intelligence (Phase 8)."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Table
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


# Association: projects <-> contractors (many-to-many)
project_contractors = Table(
    "project_contractors",
    Base.metadata,
    Column("project_id", UUID(as_uuid=True), ForeignKey("projects.id"), primary_key=True),
    Column("contractor_id", UUID(as_uuid=True), ForeignKey("contractors.id"), primary_key=True),
    Column("role", String(100), nullable=True),  # e.g. construction, machinery
    Column("created_at", DateTime, default=datetime.utcnow),
)


class Contractor(Base):
    """Contractor entity for graph analysis: contractor networks, risk propagation."""
    __tablename__ = "contractors"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    name = Column(String(255), nullable=False)
    registration_id = Column(String(100), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Projects linked via project_contractors (use back_populates on Project if needed)
    projects = relationship(
        "Project",
        secondary=project_contractors,
        back_populates="contractors",
    )
