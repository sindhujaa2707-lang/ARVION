"""Notification model."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    authority_id = Column(UUID(as_uuid=True), ForeignKey("authorities.id"), nullable=False, index=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=True, index=True)
    user_id = Column(UUID(as_uuid=True), nullable=True, index=True)  # target user (authority or company)
    type = Column(String(100), nullable=False)  # milestone_delay, investment_below, employment_gap, inspection_scheduled
    message = Column(Text, nullable=False)
    status = Column(String(20), default="unread")  # unread, read
    created_at = Column(DateTime, default=datetime.utcnow)
