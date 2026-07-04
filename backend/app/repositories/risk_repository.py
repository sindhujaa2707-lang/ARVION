"""Risk and risk history data access."""
from uuid import UUID
from datetime import date
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session

from app.models import (
    ProjectRiskHistory,
    Milestone,
    Project,
    ProjectCommitment,
    ProjectUpdate,
)


def get_latest_risk_by_project(db: Session, project_id: UUID) -> Optional[ProjectRiskHistory]:
    return db.query(ProjectRiskHistory).filter(
        ProjectRiskHistory.project_id == project_id
    ).order_by(ProjectRiskHistory.calculated_at.desc()).first()


def get_risk_history_for_project(
    db: Session,
    project_id: UUID,
    limit: int = 100,
) -> List[ProjectRiskHistory]:
    return db.query(ProjectRiskHistory).filter(
        ProjectRiskHistory.project_id == project_id
    ).order_by(ProjectRiskHistory.calculated_at.asc()).limit(limit).all()


def count_delayed_projects(db: Session, project_ids: List[UUID], today: Optional[date] = None) -> int:
    from datetime import date as dt
    today = today or dt.today()
    delayed = 0
    for pid in project_ids:
        c = db.query(Milestone).filter(
            Milestone.project_id == pid,
            Milestone.planned_date.isnot(None),
            Milestone.actual_date.is_(None),
            Milestone.planned_date < today,
        ).count()
        if c > 0:
            delayed += 1
    return delayed


def aggregate_latest_risk_scores(db: Session, project_ids: List[UUID]) -> List[float]:
    scores = []
    for pid in project_ids:
        h = get_latest_risk_by_project(db, pid)
        if h:
            scores.append(float(h.risk_score))
    return scores
