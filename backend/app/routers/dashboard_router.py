"""Dashboard summary and risk score API. Delegates to services; /intelligence cached (Redis TTL 300s)."""
from uuid import UUID
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Project
from app.models.authority import AuthorityUser
from app.schemas.alert import DashboardSummary, RiskScoreResponse
from app.schemas.analytics import (
    IntelligenceDashboardResponse,
    InvestmentUtilizationSummary,
    JobsRealizationSummary,
    InspectionRecommendationItem,
    DelayedMilestoneItem,
)
from app.services.analytics_service import get_dashboard_summary
from app.services.risk_service import compute_project_risk
from app.services.intelligence_service import get_dashboard_intelligence
from app.core.cache import cache_get, cache_set, intelligence_cache_key
from app.config import get_settings

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
settings = get_settings()
CACHE_TTL = getattr(settings, "INTELLIGENCE_CACHE_TTL", 300)


def _ensure_authority_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")


@router.get("/summary", response_model=DashboardSummary)
def get_summary(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_authority_scope(user, authority_id)
    data = get_dashboard_summary(db, authority_id)
    return DashboardSummary(**data)


@router.get("/projects/{project_id}/risk", response_model=RiskScoreResponse)
def get_project_risk(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(user, project.authority_id)
    result = compute_project_risk(db, project_id)
    if not result:
        raise HTTPException(status_code=404, detail="Project not found")
    return RiskScoreResponse(
        project_id=project_id,
        risk_score=result["risk_score"],
        risk_level=result["risk_level"],
        reasons=result.get("reasons", [])[:5],
        model_version=result.get("model_version"),
        prediction_confidence=result.get("prediction_confidence"),
        prediction_timestamp=result.get("prediction_timestamp"),
    )


@router.get("/intelligence", response_model=IntelligenceDashboardResponse)
def get_intelligence_dashboard(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_authority_scope(user, authority_id)
    cache_key = intelligence_cache_key("dashboard-intelligence", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return IntelligenceDashboardResponse(
            risk_distribution=cached["risk_distribution"],
            investment_utilization=InvestmentUtilizationSummary(**cached["investment_utilization"]),
            jobs_realization=JobsRealizationSummary(**cached["jobs_realization"]),
            inspection_recommendations=[InspectionRecommendationItem(**x) for x in cached["inspection_recommendations"]],
            delayed_milestones=[DelayedMilestoneItem(**x) for x in cached["delayed_milestones"]],
        )
    data = get_dashboard_intelligence(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return IntelligenceDashboardResponse(
        risk_distribution=data["risk_distribution"],
        investment_utilization=InvestmentUtilizationSummary(**data["investment_utilization"]),
        jobs_realization=JobsRealizationSummary(**data["jobs_realization"]),
        inspection_recommendations=[InspectionRecommendationItem(**x) for x in data["inspection_recommendations"]],
        delayed_milestones=[DelayedMilestoneItem(**x) for x in data["delayed_milestones"]],
    )
