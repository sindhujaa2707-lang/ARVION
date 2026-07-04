"""Audit logging utility: log_audit_event for consistent event tracking."""
from uuid import UUID
from typing import Optional, Any
from sqlalchemy.orm import Session

from app.models.audit import AuditLog


def log_audit_event(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: Optional[UUID] = None,
    metadata: Optional[dict[str, Any]] = None,
    user_id: Optional[UUID] = None,
    user_type: Optional[str] = None,
    authority_id: Optional[UUID] = None,
) -> None:
    """
    Log an audit event. Maps to AuditLog: action, resource_type=entity_type,
    resource_id=entity_id, details=metadata. Timestamp from AuditLog.created_at default.
    """
    entry = AuditLog(
        user_id=user_id,
        user_type=user_type or "authority_user",
        authority_id=authority_id,
        action=action,
        resource_type=entity_type,
        resource_id=entity_id,
        details=metadata,
    )
    db.add(entry)
    db.commit()
