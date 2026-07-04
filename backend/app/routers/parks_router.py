"""Parks API: health score and park-level analytics."""
from datetime import date
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    LandAllocation,
    IndustrialPark,
    Milestone,
)
from app.models.authority import AuthorityUser
from app.schemas.analytics import ParkHealthScoreResponse

router = APIRouter(prefix="/parks", tags=["parks"])


@router.get("/{park_id}/health-score", response_model=ParkHealthScoreResponse)
def get_park_health_score(
    park_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Park health score: delayed project ratio, total investment realized, job creation performance."""
    park = db.query(IndustrialPark).filter(IndustrialPark.id == park_id).first()
    if not park:
        raise HTTPException(status_code=404, detail="Park not found")
    if str(park.authority_id) != str(user.authority_id):
        raise HTTPException(status_code=403, detail="Park not in your authority")
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id == park_id).subquery()
    project_ids = [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
    if not project_ids:
        return ParkHealthScoreResponse(
            park_id=str(park_id),
            park_name=park.name,
            health_score=100.0,
            delayed_project_ratio=0.0,
            total_investment_realized=0.0,
            job_creation_performance=100.0,
        )
    today = date.today()
    delayed = 0
    total_inv_realized = 0.0
    total_inv_committed = 0.0
    jobs_created = 0
    jobs_committed = 0
    for pid in project_ids:
        if db.query(Milestone).filter(
            Milestone.project_id == pid,
            Milestone.planned_date.isnot(None),
            Milestone.actual_date.is_(None),
            Milestone.planned_date < today,
        ).count() > 0:
            delayed += 1
        c = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == pid).first()
        if c:
            total_inv_committed += float(c.investment_committed)
            jobs_committed += int(c.jobs_committed or 0)
        u = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if u:
            total_inv_realized += float(u.investment_spent or 0)
            jobs_created += int(u.employees_hired or 0)
    total = len(project_ids)
    delayed_ratio = (delayed / total) if total else 0.0
    job_perf = (jobs_created / jobs_committed * 100) if jobs_committed else 100.0
    inv_perf = (total_inv_realized / total_inv_committed * 100) if total_inv_committed else 100.0
    health_score = 100.0 - (delayed_ratio * 40) - ((100 - min(inv_perf, 100)) * 0.2) - ((100 - min(job_perf, 100)) * 0.2)
    health_score = max(0.0, min(100.0, health_score))
    return ParkHealthScoreResponse(
        park_id=str(park_id),
        park_name=park.name,
        health_score=round(health_score, 2),
        delayed_project_ratio=round(delayed_ratio, 4),
        total_investment_realized=round(total_inv_realized, 2),
        job_creation_performance=round(min(100.0, job_perf), 2),
    )
