"""Document and AI-extracted data."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    document_type = Column(String(100), nullable=False)  # agreement, report, compliance
    file_url = Column(Text, nullable=False)
    file_name = Column(String(255), nullable=True)
    upload_date = Column(DateTime, default=datetime.utcnow)
    extracted_commitments = Column(JSONB, nullable=True)  # AI-extracted structured data
    compliance_flags = Column(JSONB, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="documents")
