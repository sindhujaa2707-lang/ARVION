"""Early warning alerts (decision intelligence)."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Numeric
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.database import Base


class EarlyWarningAlert(Base):
    __tablename__ = "early_warning_alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    authority_id = Column(UUID(as_uuid=True), ForeignKey("authorities.id"), nullable=False, index=True)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=True, index=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=True, index=True)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id"), nullable=True)
    park_id = Column(UUID(as_uuid=True), ForeignKey("industrial_parks.id"), nullable=True)
    alert_type = Column(String(100), nullable=False)
    risk_score = Column(Numeric(5, 2), nullable=False)
    reason = Column(Text, nullable=True)
    recommended_action = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="active", index=True)  # active, acknowledged, resolved
    assigned_to_user_id = Column(UUID(as_uuid=True), ForeignKey("authority_users.id"), nullable=True, index=True)
    assigned_to_user_name = Column(String(255), nullable=True)
    acknowledged_at = Column(DateTime, nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
