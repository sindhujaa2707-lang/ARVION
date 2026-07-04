"""System-level intelligence: company, park, heatmap, rankings. Authority from JWT (optional query for backward compat). Redis cache TTL 5 min."""
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority, get_current_authority
from app.core.rate_limit import limiter
from app.models.authority import AuthorityUser
from app.services.intelligence_service import (
    get_company_intelligence,
    get_park_intelligence,
    get_state_risk_heatmap,
    get_company_reliability_ranking,
    get_park_health_ranking,
    get_dashboard_intelligence,
    get_top_risk_projects,
    get_top_risk_companies,
    get_top_performing_parks,
    get_investment_realization,
    get_employment_impact,
    get_executive_summary,
    get_contractor_risk_network,
    get_contractor_projects,
    get_national_risk_map,
)
from app.services.insight_service import get_insights
from app.services.delay_prediction_service import predict_project_delay
from app.services.contractor_intelligence_service import get_contractor_risk_propagation
from app.repositories.alert_repository import (
    get_authority_alerts,
    acknowledge_alert,
    resolve_alert,
    assign_alert_to_user,
)
from app.core.cache import cache_get, cache_set, cache_delete, intelligence_cache_key
from app.config import get_settings
from app.core.observability import (
    inc_early_warning_alerts_total,
    inc_contractor_risk_network_queries_total,
    inc_executive_dashboard_queries_total,
    inc_delay_predictions_total,
    inc_contractor_network_queries_total,
)
from app.schemas.analytics import (
    CompanyIntelligenceResponse,
    ParkIntelligenceResponse,
    ParkRiskHeatmapResponse,
    ParkRiskHeatmapItem,
    CompanyReliabilityRankingResponse,
    CompanyReliabilityItem,
    ParkHealthRankingResponse,
    ParkHealthRankingItem,
    TopRiskProjectItem,
    TopRiskCompanyItem,
    TopPerformingParkItem,
    EarlyWarningAlertItem,
    EarlyWarningsResponse,
    InvestmentRealizationResponse,
    EmploymentImpactResponse,
    ContractorRiskItem,
    ContractorRiskNetworkResponse,
    ExecutiveSummaryResponse,
    InsightItem,
    InsightsResponse,
    DelayPredictionResponse,
    NationalRiskMapResponse,
    NationalRiskMapStateItem,
    ContractorRiskPropagationResponse,
    ContractorRiskPropagationItem,
    ContractorProjectsResponse,
    ContractorProjectsItem,
)

router = APIRouter(prefix="/intelligence", tags=["intelligence"])
settings = get_settings()
CACHE_TTL = getattr(settings, "INTELLIGENCE_CACHE_TTL", 300)  # 5 min

def _resolve_authority_id(authority_id: Optional[UUID], user: AuthorityUser) -> UUID:
    """Use JWT authority when query param not provided (backward compatible)."""
    aid = authority_id or user.authority_id
    if str(user.authority_id) != str(aid):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")
    return aid


@router.get("/company/{company_id}", response_model=CompanyIntelligenceResponse)
@limiter.limit("120/minute")
def get_company(
    request: Request,
    company_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("company", str(authority_id), str(company_id))
    cached = cache_get(cache_key)
    if cached:
        return CompanyIntelligenceResponse(**cached)
    data = get_company_intelligence(db, company_id, authority_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Company not found or not in your authority")
    cache_set(cache_key, data, CACHE_TTL)
    return CompanyIntelligenceResponse(**data)


@router.get("/park/{park_id}", response_model=ParkIntelligenceResponse)
@limiter.limit("120/minute")
def get_park(
    request: Request,
    park_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("park", str(authority_id), str(park_id))
    cached = cache_get(cache_key)
    if cached:
        return ParkIntelligenceResponse(**cached)
    data = get_park_intelligence(db, park_id, authority_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Park not found or not in your authority")
    cache_set(cache_key, data, CACHE_TTL)
    return ParkIntelligenceResponse(**data)


@router.get("/state-risk-heatmap", response_model=ParkRiskHeatmapResponse)
@limiter.limit("60/minute")
def get_state_risk_heatmap_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("state-risk-heatmap", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return ParkRiskHeatmapResponse(parks=[ParkRiskHeatmapItem(**p) for p in cached["parks"]])
    parks = get_state_risk_heatmap(db, authority_id)
    cache_set(cache_key, {"parks": parks}, CACHE_TTL)
    return ParkRiskHeatmapResponse(parks=[ParkRiskHeatmapItem(**p) for p in parks])


@router.get("/company-reliability-ranking", response_model=CompanyReliabilityRankingResponse)
def get_company_reliability_ranking_endpoint(
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("company-reliability-ranking", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return CompanyReliabilityRankingResponse(**cached)
    rows = get_company_reliability_ranking(db, authority_id)
    out = {"companies": [CompanyReliabilityItem(**r) for r in rows]}
    cache_set(cache_key, out, CACHE_TTL)
    return CompanyReliabilityRankingResponse(**out)


@router.get("/park-health-ranking", response_model=ParkHealthRankingResponse)
def get_park_health_ranking_endpoint(
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("park-health-ranking", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return ParkHealthRankingResponse(**cached)
    rows = get_park_health_ranking(db, authority_id)
    out = {"parks": [ParkHealthRankingItem(**r) for r in rows]}
    cache_set(cache_key, out, CACHE_TTL)
    return ParkHealthRankingResponse(**out)


@router.get("/top-risk-projects")
def get_top_risk_projects_endpoint(
    authority_id: Optional[UUID] = Query(None),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("top-risk-projects", str(authority_id), str(limit))
    cached = cache_get(cache_key)
    if cached:
        return {"items": cached.get("items", [])}
    items = get_top_risk_projects(db, authority_id, limit=limit)
    out = {"items": [TopRiskProjectItem(**x) for x in items]}
    cache_set(cache_key, {"items": [x.model_dump() for x in out["items"]]}, CACHE_TTL)
    return out


@router.get("/top-risk-companies")
def get_top_risk_companies_endpoint(
    authority_id: Optional[UUID] = Query(None),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("top-risk-companies", str(authority_id), str(limit))
    cached = cache_get(cache_key)
    if cached:
        return {"items": cached.get("items", [])}
    items = get_top_risk_companies(db, authority_id)
    out = {"items": [TopRiskCompanyItem(**x) for x in items[:limit]]}
    cache_set(cache_key, {"items": [x.model_dump() for x in out["items"]]}, CACHE_TTL)
    return out


@router.get("/top-performing-parks")
def get_top_performing_parks_endpoint(
    authority_id: Optional[UUID] = Query(None),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("top-performing-parks", str(authority_id), str(limit))
    cached = cache_get(cache_key)
    if cached:
        return {"items": cached.get("items", [])}
    items = get_top_performing_parks(db, authority_id)
    out = {"items": [TopPerformingParkItem(**x) for x in items[:limit]]}
    cache_set(cache_key, {"items": [x.model_dump() for x in out["items"]]}, CACHE_TTL)
    return out


# --- Phase 1: Early warnings ---
@router.get("/early-warnings", response_model=EarlyWarningsResponse)
@limiter.limit("60/minute")
def get_early_warnings(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    status: str = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("early-warnings", str(authority_id), status or "all")
    cached = cache_get(cache_key)
    if cached:
        inc_early_warning_alerts_total(len(cached.get("alerts", [])))
        return EarlyWarningsResponse(
            alerts=[EarlyWarningAlertItem(**a) for a in cached["alerts"]],
            total=cached["total"],
        )
    alerts = get_authority_alerts(db, authority_id, status=status)
    items = [
        EarlyWarningAlertItem(
            id=str(a.id),
            authority_id=str(a.authority_id),
            project_id=str(a.project_id) if a.project_id else None,
            company_id=str(a.company_id) if a.company_id else None,
            park_id=str(a.park_id) if a.park_id else None,
            alert_type=a.alert_type,
            risk_score=float(a.risk_score),
            reason=a.reason,
            recommended_action=a.recommended_action,
            status=a.status,
            created_at=a.created_at.isoformat() if a.created_at else None,
        )
        for a in alerts
    ]
    out = {"alerts": [a.model_dump() for a in items], "total": len(items)}
    cache_set(cache_key, out, CACHE_TTL)
    inc_early_warning_alerts_total(len(items))
    return EarlyWarningsResponse(alerts=items, total=len(items))


@router.post("/alerts/{alert_id}/acknowledge")
def acknowledge_early_warning_alert(
    alert_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    from app.models.early_warning_alert import EarlyWarningAlert
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if str(alert.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Alert not in your authority")
    updated = acknowledge_alert(db, alert_id)
    # Invalidate early-warning caches for this authority (all status filters).
    for s in ("all", "active", "acknowledged", "resolved"):
        cache_delete(intelligence_cache_key("early-warnings", str(authority_id), s))
    return {"id": str(updated.id), "status": updated.status}


@router.post("/alerts/{alert_id}/resolve")
def resolve_early_warning_alert(
    alert_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    from app.models.early_warning_alert import EarlyWarningAlert
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if str(alert.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Alert not in your authority")
    updated = resolve_alert(db, alert_id)
    for s in ("all", "active", "acknowledged", "resolved"):
        cache_delete(intelligence_cache_key("early-warnings", str(authority_id), s))
    return {"id": str(updated.id), "status": updated.status}


@router.post("/alerts/{alert_id}/assign-to-me")
def assign_early_warning_alert_to_me(
    alert_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    from app.models.early_warning_alert import EarlyWarningAlert
    alert = db.query(EarlyWarningAlert).filter(EarlyWarningAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if str(alert.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Alert not in your authority")
    updated = assign_alert_to_user(db, alert_id, user.id, getattr(user, "full_name", None))
    for s in ("all", "active", "acknowledged", "resolved"):
        cache_delete(intelligence_cache_key("early-warnings", str(authority_id), s))
    return {
        "id": str(updated.id),
        "assigned_to_user_id": str(updated.assigned_to_user_id) if updated.assigned_to_user_id else None,
        "assigned_to_user_name": updated.assigned_to_user_name,
    }


# --- Phase 2: Investment realization ---
@router.get("/investment-realization", response_model=InvestmentRealizationResponse)
@limiter.limit("60/minute")
def get_investment_realization_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("investment-realization", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return InvestmentRealizationResponse(**cached)
    data = get_investment_realization(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return InvestmentRealizationResponse(**data)


# --- Phase 3: Employment impact ---
@router.get("/employment-impact", response_model=EmploymentImpactResponse)
@limiter.limit("60/minute")
def get_employment_impact_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("employment-impact", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return EmploymentImpactResponse(**cached)
    data = get_employment_impact(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return EmploymentImpactResponse(**data)


# --- Phase 4: Contractor risk network ---
@router.get("/contractor-risk-network", response_model=ContractorRiskNetworkResponse)
@limiter.limit("60/minute")
def get_contractor_risk_network_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    inc_contractor_risk_network_queries_total()
    cache_key = intelligence_cache_key("contractor-risk-network", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return ContractorRiskNetworkResponse(
            contractors=[ContractorRiskItem(**c) for c in cached["contractors"]],
        )
    contractors = get_contractor_risk_network(db, authority_id)
    out = {"contractors": [ContractorRiskItem(**c) for c in contractors]}
    cache_set(cache_key, {"contractors": [c.model_dump() for c in out["contractors"]]}, CACHE_TTL)
    return ContractorRiskNetworkResponse(contractors=out["contractors"])


@router.get("/contractor-projects", response_model=ContractorProjectsResponse)
@limiter.limit("60/minute")
def get_contractor_projects_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    items = get_contractor_projects(db, authority_id)
    return ContractorProjectsResponse(items=items)


# --- Phase 5: Executive summary ---
@router.get("/executive-summary", response_model=ExecutiveSummaryResponse)
@limiter.limit("60/minute")
def get_executive_summary_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    inc_executive_dashboard_queries_total()
    cache_key = intelligence_cache_key("executive-summary", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return ExecutiveSummaryResponse(**cached)
    data = get_executive_summary(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return ExecutiveSummaryResponse(**data)


# --- Phase 6: Insights ---
@router.get("/insights", response_model=InsightsResponse)
@limiter.limit("60/minute")
def get_insights_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("insights", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return InsightsResponse(**cached)
    insights = get_insights(db, authority_id)
    out = {"insights": [InsightItem(**i) for i in insights]}
    cache_set(cache_key, {"insights": [x.model_dump() for x in out["insights"]]}, CACHE_TTL)
    return InsightsResponse(**out)


# --- ML delay prediction ---
@router.get("/project-delay-prediction/{project_id}", response_model=DelayPredictionResponse)
@limiter.limit("60/minute")
def get_project_delay_prediction(
    request: Request,
    project_id: UUID,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    inc_delay_predictions_total()
    data = predict_project_delay(db, project_id, authority_id)
    return DelayPredictionResponse(**data)


# --- National risk map (parks → states) ---
@router.get("/national-risk-map", response_model=NationalRiskMapResponse)
@limiter.limit("60/minute")
def get_national_risk_map_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    cache_key = intelligence_cache_key("national-risk-map", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return NationalRiskMapResponse(states=[NationalRiskMapStateItem(**s) for s in cached["states"]])
    data = get_national_risk_map(db, authority_id)
    cache_set(cache_key, data, CACHE_TTL)
    return NationalRiskMapResponse(states=[NationalRiskMapStateItem(**s) for s in data["states"]])


# --- Contractor risk propagation ---
@router.get("/contractor-risk-propagation", response_model=ContractorRiskPropagationResponse)
@limiter.limit("60/minute")
def get_contractor_risk_propagation_endpoint(
    request: Request,
    authority_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    authority_id = _resolve_authority_id(authority_id, user)
    inc_contractor_network_queries_total()
    cache_key = intelligence_cache_key("contractor-risk-propagation", str(authority_id))
    cached = cache_get(cache_key)
    if cached:
        return ContractorRiskPropagationResponse(
            contractors=[ContractorRiskPropagationItem(**c) for c in cached["contractors"]],
        )
    contractors = get_contractor_risk_propagation(db, authority_id)
    out = {"contractors": [ContractorRiskPropagationItem(**c) for c in contractors]}
    cache_set(cache_key, {"contractors": [c.model_dump() for c in out["contractors"]]}, CACHE_TTL)
    return ContractorRiskPropagationResponse(contractors=out["contractors"])
