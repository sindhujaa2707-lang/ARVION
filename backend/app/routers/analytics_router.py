"""Analytics APIs: investment utilization, executive dashboard. Risk-radar cached (Redis TTL 300s)."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    IndustrialPark,
    LandAllocation,
    Company,
    ProjectRiskHistory,
    Alert,
)
from app.models.authority import AuthorityUser
from app.schemas.analytics import (
    InvestmentUtilizationResponse,
    AuthorityAnalyticsResponse,
    ReviewSummaryResponse,
    RiskRadarResponse,
)
from app.services.analytics_service import get_risk_radar
from app.core.cache import cache_get, cache_set, intelligence_cache_key
from app.config import get_settings

router = APIRouter(prefix="/analytics", tags=["analytics"])
CACHE_TTL = getattr(get_settings(), "INTELLIGENCE_CACHE_TTL", 300)


def _ensure_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")


@router.get("/investment", response_model=InvestmentUtilizationResponse)
def get_investment_utilization(
    authority_id: UUID = Query(...),
    project_id: UUID = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Investment committed, realized, and utilization percentage (optionally for one project)."""
    _ensure_scope(user, authority_id)
    q_projects = db.query(Project).filter(Project.authority_id == authority_id, Project.status == "active")
    if project_id:
        q_projects = q_projects.filter(Project.id == project_id)
    projects = q_projects.all()
    project_ids = [p.id for p in projects]

    if not project_ids:
        return InvestmentUtilizationResponse(
            investment_committed=0.0,
            investment_realized=0.0,
            utilization_percentage=0.0,
        )

    committed_row = db.query(func.coalesce(func.sum(ProjectCommitment.investment_committed), 0)).filter(
        ProjectCommitment.project_id.in_(project_ids)
    ).first()
    investment_committed = float(committed_row[0] or 0)

    # Realized = sum of latest investment_spent per project
    investment_realized = 0.0
    for pid in project_ids:
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if latest and latest.investment_spent:
            investment_realized += float(latest.investment_spent)

    utilization_percentage = (
        (investment_realized / investment_committed * 100) if investment_committed else 0.0
    )
    return InvestmentUtilizationResponse(
        investment_committed=investment_committed,
        investment_realized=investment_realized,
        utilization_percentage=round(utilization_percentage, 2),
    )


@router.get("/authority", response_model=AuthorityAnalyticsResponse)
def get_authority_analytics(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Executive dashboard: projects by industry, investment by park, jobs created, risk distribution."""
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    project_ids = [p.id for p in projects]

    # Projects by industry (via allocation -> company)
    projects_by_industry: dict = {}
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        if alloc:
            company = db.query(Company).filter(Company.id == alloc.company_id).first()
            industry = company.industry_type if company else "unknown"
            projects_by_industry[industry] = projects_by_industry.get(industry, 0) + 1

    # Investment by park
    investment_by_park: dict = {}
    parks = db.query(IndustrialPark).filter(IndustrialPark.authority_id == authority_id).all()
    for park in parks:
        alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id == park.id).subquery()
        proj_ids = db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()
        proj_ids = [x[0] for x in proj_ids]
        total = 0.0
        for pid in proj_ids:
            comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == pid).first()
            if comm:
                total += float(comm.investment_committed)
        investment_by_park[park.name] = round(total, 2)

    # Jobs created (sum of latest employees_hired per project)
    jobs_created = 0
    for pid in project_ids:
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if latest and latest.employees_hired:
            jobs_created += latest.employees_hired

    # Risk distribution (from project_risk_history latest per project, or default low)
    risk_distribution = {"low": 0, "medium": 0, "high": 0}
    for pid in project_ids:
        latest = db.query(ProjectRiskHistory).filter(ProjectRiskHistory.project_id == pid).order_by(
            ProjectRiskHistory.calculated_at.desc()
        ).first()
        level = latest.risk_level if latest else "low"
        if level in risk_distribution:
            risk_distribution[level] += 1
        else:
            risk_distribution["low"] += 1

    return AuthorityAnalyticsResponse(
        projects_by_industry=projects_by_industry,
        investment_by_park=investment_by_park,
        jobs_created=jobs_created,
        risk_distribution=risk_distribution,
    )


@router.get("/review-summary", response_model=ReviewSummaryResponse)
def get_review_summary(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Government review summary: totals, on-track/delayed/high-risk counts, investment and jobs."""
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(
        Project.authority_id == authority_id,
        Project.status == "active",
    ).all()
    project_ids = [p.id for p in projects]
    total = len(projects)

    commitments = db.query(
        func.coalesce(func.sum(ProjectCommitment.investment_committed), 0).label("inv_committed"),
        func.coalesce(func.sum(ProjectCommitment.jobs_committed), 0).label("jobs_promised"),
    ).filter(ProjectCommitment.project_id.in_(project_ids)).first() if project_ids else (0, 0)
    investment_committed = float(commitments[0] or 0)
    jobs_promised = int(commitments[1] or 0)

    investment_realized = 0.0
    jobs_created = 0
    on_track = 0
    delayed = 0
    high_risk = 0
    for pid in project_ids:
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if latest:
            investment_realized += float(latest.investment_spent or 0)
            jobs_created += int(latest.employees_hired or 0)
        alert_high = db.query(Alert).filter(Alert.project_id == pid, Alert.risk_level == "high").count()
        if alert_high > 0:
            high_risk += 1
        else:
            alert_med = db.query(Alert).filter(
                Alert.project_id == pid,
                Alert.risk_level.in_(["high", "medium"]),
            ).count()
            if alert_med > 0:
                delayed += 1
            else:
                on_track += 1
    if not project_ids:
        on_track = delayed = high_risk = 0

    return ReviewSummaryResponse(
        total_projects=total,
        projects_on_track=on_track,
        projects_delayed=delayed,
        high_risk_projects=high_risk,
        investment_committed=investment_committed,
        investment_realized=investment_realized,
        jobs_promised=jobs_promised,
        jobs_created=jobs_created,
    )


@router.get("/risk-radar", response_model=RiskRadarResponse)
def get_risk_radar_endpoint(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Authority risk radar: composite scores (cached 300s)."""
    _ensure_scope(user, authority_id)
    cache_key = intelligence_cache_key("risk-radar", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return RiskRadarResponse(**cached)
    data = get_risk_radar(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return RiskRadarResponse(**data)
