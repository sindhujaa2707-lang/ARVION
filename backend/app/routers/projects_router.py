"""Projects, allocations, commitments, milestones, updates API."""
from uuid import UUID
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.auth import get_current_user_authority, require_can
from app.core.tenant import get_current_tenant
from app.core.rbac import ACTION_EDIT_PROJECT
from app.core.audit import log_audit_event
from app.models import (
    Project,
    LandAllocation,
    IndustrialPark,
    ProjectCommitment,
    Milestone,
    ProjectUpdate,
    UpdateAttachment,
    Company,
)
from app.models.authority import AuthorityUser, AuthorityUserRole
from app.schemas.project import (
    LandAllocationCreate,
    LandAllocationResponse,
    ProjectCreate,
    ProjectResponse,
    ProjectListItem,
    ProjectDetail,
    ProjectMapItem,
    CommitmentCreate,
    CommitmentResponse,
    MilestoneCreate,
    MilestoneResponse,
    ProjectUpdateCreate,
    ProjectUpdateResponse,
    UpdateAttachmentResponse,
)
from app.services.audit import log_action
from app.services.risk_events import trigger_risk_recalculation, trigger_early_warning_evaluation, trigger_analytics_refresh
from app.intelligence.project_intelligence import (
    predict_project_delay,
    recommend_inspection,
    get_timeline_simulation,
    detect_reporting_anomaly,
    _prediction_with_overrides,
)
from app.schemas.analytics import (
    ProjectForecastResponse,
    TimelineSimulationResponse,
    RiskTrendResponse,
    RiskHistoryEntry,
    MovingAverageEntry,
    ReportingAnomalyResponse,
    AnomalyFlagWithSeverity,
)
from app.schemas.alert import RiskAnalysisResponse
from app.services.risk_service import compute_risk_analysis

router = APIRouter(prefix="/projects", tags=["projects"])


def _ensure_authority_scope(db: Session, user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")


@router.post("", response_model=ProjectResponse)
def create_project(
    body: ProjectCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_EDIT_PROJECT)),
):
    _ensure_authority_scope(db, user, body.authority_id)
    # Verify allocation exists and get park's authority
    alloc = db.query(LandAllocation).filter(LandAllocation.id == body.allocation_id).first()
    if not alloc:
        raise HTTPException(status_code=404, detail="Allocation not found")
    park = db.query(IndustrialPark).filter(IndustrialPark.id == alloc.park_id).first()
    if not park or str(park.authority_id) != str(body.authority_id):
        raise HTTPException(status_code=403, detail="Allocation not in this authority")
    existing = db.query(Project).filter(Project.allocation_id == body.allocation_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Project already exists for this allocation")
    project = Project(
        allocation_id=body.allocation_id,
        authority_id=body.authority_id,
        latitude=body.latitude,
        longitude=body.longitude,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    log_action(db, "project.create", user_id=user.id, user_type="authority_user",
               authority_id=user.authority_id, resource_type="project", resource_id=project.id)
    log_audit_event(db, "project_created", "project", project.id, metadata={}, user_id=user.id, authority_id=user.authority_id)
    return project


def _project_list_item(project: Project) -> ProjectListItem:
    return ProjectListItem(
        id=project.id,
        allocation_id=project.allocation_id,
        authority_id=project.authority_id,
        status=project.status,
        latitude=float(project.latitude) if project.latitude is not None else None,
        longitude=float(project.longitude) if project.longitude is not None else None,
        created_at=project.created_at,
        updated_at=project.updated_at,
        allocation=LandAllocationResponse.model_validate(project.allocation) if project.allocation else None,
    )


@router.get("", response_model=list[ProjectListItem])
def list_projects(
    authority_id: UUID = Query(...),
    park_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    page: Optional[int] = Query(None, ge=1),
    page_size: Optional[int] = Query(None, ge=1, le=100),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_authority_scope(db, user, authority_id)
    tenant = get_current_tenant(db, authority_id)
    if page is not None and page_size is not None:
        from app.repositories.project_repository import get_by_authority
        from app.schemas.common import PaginatedResponse
        skip = (page - 1) * page_size
        items, total = get_by_authority(
            db, authority_id, park_id=park_id, status=status, skip=skip, limit=page_size, tenant_id=tenant.id
        )
        # Eager-load allocations for the page
        item_ids = [p.id for p in items]
        if item_ids:
            loaded = (
                db.query(Project)
                .options(joinedload(Project.allocation))
                .filter(Project.id.in_(item_ids))
                .all()
            )
            by_id = {p.id: p for p in loaded}
            items = [by_id[i] for i in item_ids if i in by_id]
        return PaginatedResponse(
            total=total,
            page=page,
            page_size=page_size,
            items=[_project_list_item(p) for p in items],
        )
    q = (
        db.query(Project)
        .options(joinedload(Project.allocation))
        .filter(
            Project.authority_id == authority_id,
            or_(Project.tenant_id == tenant.id, Project.tenant_id.is_(None)),
        )
    )
    if park_id:
        alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id == park_id).subquery()
        q = q.filter(Project.allocation_id.in_(alloc_ids))
    if status:
        q = q.filter(Project.status == status)
    return [_project_list_item(p) for p in q.all()]


@router.get("/map", response_model=list[ProjectMapItem])
def get_projects_map(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_authority_scope(db, user, authority_id)
    projects = db.query(Project).filter(
        Project.authority_id == authority_id,
        Project.latitude.isnot(None),
        Project.longitude.isnot(None),
    ).all()
    from app.models import Alert
    out = []
    for p in projects:
        risk_level = "low"
        a = db.query(Alert).filter(Alert.project_id == p.id).order_by(Alert.created_at.desc()).first()
        if a:
            risk_level = a.risk_level
        out.append(ProjectMapItem(
            id=p.id,
            project_name=p.allocation.project_name if p.allocation else None,
            latitude=float(p.latitude) if p.latitude else None,
            longitude=float(p.longitude) if p.longitude else None,
            risk_level=risk_level,
            status=p.status,
        ))
    return out


@router.get("/{project_id}/forecast", response_model=ProjectForecastResponse)
def get_project_forecast(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    prediction = predict_project_delay(db, project_id)
    inspection = recommend_inspection(db, project_id)
    return ProjectForecastResponse(
        project_id=project_id,
        predicted_completion_date=prediction.predicted_completion_date,
        delay_probability=prediction.delay_probability,
        risk_level=prediction.risk_level,
        inspection_recommendation=inspection.recommendation,
    )


@router.get("/{project_id}/simulation", response_model=TimelineSimulationResponse)
def get_project_simulation(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    from app.models import ProjectSimulation
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    sim = get_timeline_simulation(db, project_id)
    # Persist simulations
    current_date, current_prob = _prediction_with_overrides(db, project_id, None, None)
    inv_date, inv_prob = _prediction_with_overrides(db, project_id, 80.0, None)
    mil_date, mil_prob = _prediction_with_overrides(db, project_id, None, 0.0)
    for scenario, pred_date, prob in [
        ("current", current_date, current_prob),
        ("investment_improves", inv_date, inv_prob),
        ("milestones_on_schedule", mil_date, mil_prob),
    ]:
        row = ProjectSimulation(
            project_id=project_id,
            scenario=scenario,
            predicted_completion=pred_date,
            delay_probability=prob,
        )
        db.add(row)
    db.commit()
    return TimelineSimulationResponse(
        predicted_completion_current=sim.predicted_completion_current,
        predicted_completion_if_investment_improves=sim.predicted_completion_if_investment_improves,
        predicted_completion_if_milestones_on_schedule=sim.predicted_completion_if_milestones_on_schedule,
    )


@router.get("/{project_id}/risk-analysis", response_model=RiskAnalysisResponse)
def get_project_risk_analysis(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Root cause risk analysis with drivers and recommended mitigation (Arvion V2)."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    result = compute_risk_analysis(db, project_id)
    if not result:
        raise HTTPException(status_code=404, detail="Risk analysis not available")
    return RiskAnalysisResponse(**result)


@router.get("/{project_id}/risk-trend", response_model=RiskTrendResponse)
def get_project_risk_trend(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    from datetime import timedelta
    from app.models import ProjectRiskHistory
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    history = db.query(ProjectRiskHistory).filter(
        ProjectRiskHistory.project_id == project_id
    ).order_by(ProjectRiskHistory.calculated_at.asc()).all()
    risk_history = [
        RiskHistoryEntry(calculated_at=h.calculated_at, risk_score=float(h.risk_score), risk_level=h.risk_level)
        for h in history
    ]
    # Moving averages: for each point, average of risk_scores in [point - 7d, point] and [point - 30d, point]
    moving_7d: list = []
    moving_30d: list = []
    for i, h in enumerate(history):
        at = h.calculated_at
        score = float(h.risk_score)
        window_7 = [float(x.risk_score) for x in history if (at - x.calculated_at).days <= 7 and x.calculated_at <= at]
        window_30 = [float(x.risk_score) for x in history if (at - x.calculated_at).days <= 30 and x.calculated_at <= at]
        avg_7 = sum(window_7) / len(window_7) if window_7 else score
        avg_30 = sum(window_30) / len(window_30) if window_30 else score
        date_str = at.date().isoformat() if hasattr(at, "date") else str(at)[:10]
        moving_7d.append(MovingAverageEntry(date=date_str, value=round(avg_7, 2)))
        moving_30d.append(MovingAverageEntry(date=date_str, value=round(avg_30, 2)))
    trend_direction = "stable"
    risk_change_rate = 0.0
    if len(history) >= 2:
        first_score = float(history[0].risk_score)
        last_score = float(history[-1].risk_score)
        days = (history[-1].calculated_at - history[0].calculated_at).days or 1
        risk_change_rate = round((last_score - first_score) / days, 4)
        if risk_change_rate > 0.5:
            trend_direction = "worsening"
        elif risk_change_rate < -0.5:
            trend_direction = "improving"
    return RiskTrendResponse(
        risk_history=risk_history,
        moving_average_7d=moving_7d,
        moving_average_30d=moving_30d,
        trend_direction=trend_direction,
        risk_change_rate=risk_change_rate,
    )


@router.get("/{project_id}/anomalies", response_model=ReportingAnomalyResponse)
def get_project_anomalies(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    result = detect_reporting_anomaly(db, project_id)
    flags_with_severity = [
        AnomalyFlagWithSeverity(flag=f.flag, severity=f.severity) for f in result.flags
    ]
    return ReportingAnomalyResponse(has_anomaly=result.has_anomaly, flags=flags_with_severity)


@router.get("/{project_id}/updates", response_model=list[ProjectUpdateResponse])
def list_project_updates(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """All progress submissions for this project (company portal + authority) — newest first."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    rows = (
        db.query(ProjectUpdate)
        .options(joinedload(ProjectUpdate.attachments))
        .filter(ProjectUpdate.project_id == project_id)
        .order_by(ProjectUpdate.update_date.desc())
        .all()
    )
    return [
        ProjectUpdateResponse(
            id=u.id,
            project_id=u.project_id,
            update_date=u.update_date,
            construction_progress_percent=float(u.construction_progress_percent)
            if u.construction_progress_percent is not None
            else None,
            investment_spent=float(u.investment_spent) if u.investment_spent is not None else None,
            employees_hired=u.employees_hired,
            comments=u.comments,
            submitted_by=u.submitted_by,
            created_at=u.created_at,
            attachments=[UpdateAttachmentResponse.model_validate(a) for a in u.attachments],
        )
        for u in rows
    ]


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    # Latest update: explicit query so company-submitted rows always surface (same table as authority updates)
    latest = None
    u = (
        db.query(ProjectUpdate)
        .options(joinedload(ProjectUpdate.attachments))
        .filter(ProjectUpdate.project_id == project_id)
        .order_by(ProjectUpdate.update_date.desc())
        .first()
    )
    if u:
        latest = ProjectUpdateResponse(
            id=u.id,
            project_id=u.project_id,
            update_date=u.update_date,
            construction_progress_percent=float(u.construction_progress_percent)
            if u.construction_progress_percent is not None
            else None,
            investment_spent=float(u.investment_spent) if u.investment_spent is not None else None,
            employees_hired=u.employees_hired,
            comments=u.comments,
            submitted_by=u.submitted_by,
            created_at=u.created_at,
            attachments=[UpdateAttachmentResponse.model_validate(a) for a in u.attachments],
        )
    out = ProjectDetail(
        id=project.id,
        allocation_id=project.allocation_id,
        authority_id=project.authority_id,
        status=project.status,
        created_at=project.created_at,
        updated_at=project.updated_at,
        allocation=LandAllocationResponse.model_validate(project.allocation) if project.allocation else None,
        commitment=CommitmentResponse.model_validate(project.commitment) if project.commitment else None,
        milestones=[MilestoneResponse.model_validate(m) for m in project.milestones],
        latest_update=latest,
    )
    # Risk score can be filled by calling AI service (see dashboard router)
    return out


# Commitments
@router.post("/commitments", response_model=CommitmentResponse)
def create_commitment(
    body: CommitmentCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_EDIT_PROJECT)),
):
    project = db.query(Project).filter(Project.id == body.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    if project.commitment:
        raise HTTPException(status_code=400, detail="Commitment already exists")
    c = ProjectCommitment(
        project_id=body.project_id,
        investment_committed=body.investment_committed,
        jobs_committed=body.jobs_committed,
        construction_start_date=body.construction_start_date,
        construction_completion_date=body.construction_completion_date,
        production_start_date=body.production_start_date,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    trigger_risk_recalculation(body.project_id)
    log_audit_event(db, "contractor_risk_recalculated", "project", body.project_id, metadata={"trigger": "commitment"}, user_id=user.id, authority_id=user.authority_id)
    proj = db.query(Project).filter(Project.id == body.project_id).first()
    if proj:
        trigger_early_warning_evaluation(proj.authority_id)
        trigger_analytics_refresh(proj.authority_id)
    return c


# Milestones
@router.post("/milestones", response_model=MilestoneResponse)
def create_milestone(
    body: MilestoneCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_EDIT_PROJECT)),
):
    project = db.query(Project).filter(Project.id == body.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    m = Milestone(
        project_id=body.project_id,
        milestone_name=body.milestone_name,
        planned_date=body.planned_date,
        actual_date=body.actual_date,
        status=body.status,
    )
    db.add(m)
    db.commit()
    db.refresh(m)
    trigger_risk_recalculation(body.project_id)
    log_audit_event(db, "contractor_risk_recalculated", "project", body.project_id, metadata={"trigger": "milestone"}, user_id=user.id, authority_id=user.authority_id)
    proj = db.query(Project).filter(Project.id == body.project_id).first()
    if proj:
        trigger_early_warning_evaluation(proj.authority_id)
        trigger_analytics_refresh(proj.authority_id)
    return m


# Updates (companies can also submit; here we expose for authority + company)
@router.post("/updates", response_model=ProjectUpdateResponse)
def create_update(
    body: ProjectUpdateCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_EDIT_PROJECT)),
):
    project = db.query(Project).filter(Project.id == body.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    _ensure_authority_scope(db, user, project.authority_id)
    u = ProjectUpdate(
        project_id=body.project_id,
        update_date=body.update_date,
        construction_progress_percent=body.construction_progress_percent,
        investment_spent=body.investment_spent,
        employees_hired=body.employees_hired,
        comments=body.comments,
        submitted_by=user.full_name,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    log_audit_event(db, "project_updated", "project", body.project_id, metadata={"update_id": str(u.id)}, user_id=user.id, authority_id=user.authority_id)
    trigger_risk_recalculation(body.project_id)
    log_audit_event(db, "contractor_risk_recalculated", "project", body.project_id, metadata={"trigger": "update"}, user_id=user.id, authority_id=user.authority_id)
    proj = db.query(Project).filter(Project.id == body.project_id).first()
    if proj:
        trigger_early_warning_evaluation(proj.authority_id)
        trigger_analytics_refresh(proj.authority_id)
    if body.attachments:
        for att in body.attachments:
            a = UpdateAttachment(
                project_update_id=u.id,
                attachment_type=att.get("attachment_type", "document"),
                file_url=att.get("file_url", ""),
                file_name=att.get("file_name"),
            )
            db.add(a)
        db.commit()
    return u


# Allocations (create under a park)
@router.post("/allocations", response_model=LandAllocationResponse)
def create_allocation(
    body: LandAllocationCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_EDIT_PROJECT)),
):
    park = db.query(IndustrialPark).filter(IndustrialPark.id == body.park_id).first()
    if not park:
        raise HTTPException(status_code=404, detail="Park not found")
    _ensure_authority_scope(db, user, park.authority_id)
    alloc = LandAllocation(
        park_id=body.park_id,
        company_id=body.company_id,
        plot_number=body.plot_number,
        land_area=body.land_area,
        allocation_date=body.allocation_date,
        agreement_document_url=body.agreement_document_url,
        project_name=body.project_name,
    )
    db.add(alloc)
    db.commit()
    db.refresh(alloc)
    return alloc
