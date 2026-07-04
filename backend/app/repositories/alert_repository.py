"""Early warning alert repository (early_warning_alerts table)."""
from uuid import UUID
from typing import List, Optional
from datetime import datetime
from sqlalchemy.orm import Session

from app.models.early_warning_alert import EarlyWarningAlert


def create_alert(
    db: Session,
    authority_id: UUID,
    alert_type: str,
    risk_score: float,
    reason: Optional[str] = None,
    recommended_action: Optional[str] = None,
    project_id: Optional[UUID] = None,
    company_id: Optional[UUID] = None,
    park_id: Optional[UUID] = None,
) -> EarlyWarningAlert:
    alert = EarlyWarningAlert(
        authority_id=authority_id,
        project_id=project_id,
        company_id=company_id,
        park_id=park_id,
        alert_type=alert_type,
        risk_score=risk_score,
        reason=reason,
        recommended_action=recommended_action,
        status="active",
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def get_authority_alerts(
    db: Session,
    authority_id: UUID,
    status: Optional[str] = None,
    limit: int = 200,
) -> List[EarlyWarningAlert]:
    q = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.authority_id == authority_id)
    if status:
        q = q.filter(EarlyWarningAlert.status == status)
    return q.order_by(EarlyWarningAlert.created_at.desc()).limit(limit).all()


def acknowledge_alert(db: Session, alert_id: UUID) -> Optional[EarlyWarningAlert]:
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        return None
    alert.status = "acknowledged"
    alert.acknowledged_at = datetime.utcnow()
    db.commit()
    db.refresh(alert)
    return alert


def resolve_alert(db: Session, alert_id: UUID) -> Optional[EarlyWarningAlert]:
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        return None
    alert.status = "resolved"
    alert.resolved_at = datetime.utcnow()
    db.commit()
    db.refresh(alert)
    return alert


def assign_alert_to_user(
    db: Session, alert_id: UUID, user_id: Optional[UUID], user_name: Optional[str]
) -> Optional[EarlyWarningAlert]:
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        return None
    alert.assigned_to_user_id = user_id
    alert.assigned_to_user_name = user_name
    db.commit()
    db.refresh(alert)
    return alert


def get_active_project_alert(
    db: Session,
    project_id: UUID,
    alert_type: str,
) -> Optional[EarlyWarningAlert]:
    return db.query(EarlyWarningAlert).filter(
        EarlyWarningAlert.project_id == project_id,
        EarlyWarningAlert.alert_type == alert_type,
        EarlyWarningAlert.status == "active",
    ).first()
