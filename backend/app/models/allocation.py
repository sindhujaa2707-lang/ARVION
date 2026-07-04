"""Land allocation and project models."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Text  # Numeric for lat/long
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class LandAllocation(Base):
    __tablename__ = "land_allocations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    park_id = Column(UUID(as_uuid=True), ForeignKey("industrial_parks.id"), nullable=False)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id"), nullable=False)
    plot_number = Column(String(50), nullable=False)
    land_area = Column(Numeric(14, 2), nullable=False)
    allocation_date = Column(DateTime, nullable=False)
    agreement_document_url = Column(Text, nullable=True)
    project_name = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    park = relationship("IndustrialPark", back_populates="allocations")
    company = relationship("Company", back_populates="allocations")
    project = relationship("Project", back_populates="allocation", uselist=False)


class Project(Base):
    """Single project linked to one land allocation (1:1)."""
    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    allocation_id = Column(UUID(as_uuid=True), ForeignKey("land_allocations.id"), nullable=False, unique=True)
    # Denormalized for easy querying; authority_id = park.authority_id
    authority_id = Column(UUID(as_uuid=True), ForeignKey("authorities.id"), nullable=False, index=True)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    status = Column(String(50), default="active")  # active, closed, suspended
    latitude = Column(Numeric(10, 7), nullable=True)
    longitude = Column(Numeric(10, 7), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    allocation = relationship("LandAllocation", back_populates="project")
    commitment = relationship("ProjectCommitment", back_populates="project", uselist=False)
    milestones = relationship("Milestone", back_populates="project")
    updates = relationship("ProjectUpdate", back_populates="project")
    inspections = relationship("Inspection", back_populates="project")
    documents = relationship("Document", back_populates="project")
    alerts = relationship("Alert", back_populates="project")
    risk_history = relationship("ProjectRiskHistory", back_populates="project")
    contractors = relationship(
        "Contractor",
        secondary="project_contractors",  # table in app.models.contractor
        back_populates="projects",
    )
    investigations = relationship("Investigation", back_populates="project")
