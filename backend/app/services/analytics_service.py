"""Analytics service: dashboard summary, risk radar."""
from uuid import UUID
from sqlalchemy.orm import Session

from app.repositories.project_repository import get_by_authority
from app.repositories.analytics_repository import dashboard_summary, risk_radar_scores


def get_dashboard_summary(db: Session, authority_id: UUID):
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    return dashboard_summary(db, project_ids)


def get_risk_radar(db: Session, authority_id: UUID):
    from app.models import Project
    projects = db.query(Project).filter(
        Project.authority_id == authority_id,
        Project.status == "active",
    ).all()
    project_ids = [p.id for p in projects]
    return risk_radar_scores(db, project_ids)
