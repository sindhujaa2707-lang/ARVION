"""Inspection management API."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Project, Inspection
from app.models.authority import AuthorityUser
from app.schemas.inspection import InspectionCreate, InspectionResponse
from app.services.notification_service import notify_inspection_scheduled
from app.services.risk_events import trigger_risk_recalculation, trigger_early_warning_evaluation, trigger_analytics_refresh

router = APIRouter(prefix="/inspections", tags=["inspections"])


def _ensure_scope(db: Session, user: AuthorityUser, project_id: UUID):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p or str(p.authority_id) != str(user.authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")


@router.post("", response_model=InspectionResponse)
def create_inspection(
    body: InspectionCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(db, user, body.project_id)
    insp = Inspection(
        project_id=body.project_id,
        inspector_id=body.inspector_id,
        inspection_date=body.inspection_date,
        inspection_status=body.inspection_status,
        findings=body.findings,
        report_document_url=body.report_document_url,
    )
    db.add(insp)
    db.commit()
    db.refresh(insp)
    trigger_risk_recalculation(body.project_id)
    p = db.query(Project).filter(Project.id == body.project_id).first()
    if p:
        trigger_early_warning_evaluation(p.authority_id)
        trigger_analytics_refresh(p.authority_id)
    if body.inspection_date:
        p = db.query(Project).filter(Project.id == body.project_id).first()
        if p:
            notify_inspection_scheduled(
                db, p.authority_id, body.project_id,
                str(body.inspection_date),
                user_id=body.inspector_id,
            )
    return insp


@router.get("", response_model=list[InspectionResponse])
def list_inspections(
    project_id: UUID = Query(None),
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")
    q = db.query(Inspection).join(Project).filter(Project.authority_id == authority_id)
    if project_id:
        q = q.filter(Inspection.project_id == project_id)
    return q.all()
