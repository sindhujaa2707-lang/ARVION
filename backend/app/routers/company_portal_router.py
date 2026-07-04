"""Company portal APIs: view projects, submit updates, upload documents, view compliance."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.auth import get_current_user_company
from app.models import (
    Project,
    LandAllocation,
    ProjectUpdate,
    UpdateAttachment,
    Document,
    ProjectRiskHistory,
    Milestone,
)
from app.models.company import CompanyUser, Company
from app.schemas.project import (
    ProjectUpdateCreate,
    ProjectUpdateResponse,
    UpdateAttachmentResponse,
)
from app.schemas.document import DocumentCreate, DocumentResponse
from app.services.document_intelligence import extract_and_store
from app.services.document_storage import save_upload

router = APIRouter(prefix="/company", tags=["company-portal"])


def _require_company_project(db: Session, user: CompanyUser, project_id: UUID) -> Project:
    """Load project if it exists and belongs to the user's company (eager-load allocation → park/company)."""
    proj = (
        db.query(Project)
        .options(
            joinedload(Project.allocation).joinedload(LandAllocation.park),
            joinedload(Project.allocation).joinedload(LandAllocation.company),
            joinedload(Project.commitment),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    alloc = proj.allocation
    if not alloc or str(alloc.company_id) != str(user.company_id):
        raise HTTPException(status_code=403, detail="Not your project")
    return proj


def _serialize_company_project(db: Session, p: Project) -> dict:
    """Single project summary for company portal list/detail (aligned with authority project context)."""
    latest = (
        db.query(ProjectUpdate)
        .filter(ProjectUpdate.project_id == p.id)
        .order_by(ProjectUpdate.update_date.desc())
        .first()
    )
    rh = (
        db.query(ProjectRiskHistory)
        .filter(ProjectRiskHistory.project_id == p.id)
        .order_by(ProjectRiskHistory.calculated_at.desc())
        .first()
    )
    comm = p.commitment
    alloc = p.allocation
    park_name = alloc.park.name if alloc and alloc.park else None
    company_name = alloc.company.name if alloc and alloc.company else None
    return {
        "id": str(p.id),
        "project_name": alloc.project_name if alloc else None,
        "plot_number": alloc.plot_number if alloc else None,
        "park_name": park_name,
        "company_name": company_name,
        "status": p.status,
        "risk_score": float(rh.risk_score) if rh and rh.risk_score is not None else None,
        "risk_level": rh.risk_level if rh else None,
        "commitment": {
            "investment_committed": float(comm.investment_committed) if comm else None,
            "jobs_committed": comm.jobs_committed if comm else None,
        }
        if comm
        else None,
        "latest_update": {
            "update_date": str(latest.update_date),
            "construction_progress_percent": float(latest.construction_progress_percent)
            if latest and latest.construction_progress_percent
            else None,
            "investment_spent": float(latest.investment_spent) if latest and latest.investment_spent else None,
            "employees_hired": latest.employees_hired if latest else None,
        }
        if latest
        else None,
    }


@router.get("/me")
def company_me(
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Current company user and organization (for portal shell)."""
    company = db.query(Company).filter(Company.id == user.company_id).first()
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "company_id": str(user.company_id),
        "company_name": company.name if company else "",
    }


@router.get("/projects")
def list_company_projects(
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """List projects (allocations) for the authenticated company with commitments and latest update."""
    allocs = db.query(LandAllocation).filter(LandAllocation.company_id == user.company_id).all()
    projects = []
    for a in allocs:
        p = (
            db.query(Project)
            .options(
                joinedload(Project.allocation).joinedload(LandAllocation.park),
                joinedload(Project.allocation).joinedload(LandAllocation.company),
                joinedload(Project.commitment),
            )
            .filter(Project.allocation_id == a.id)
            .first()
        )
        if p:
            projects.append(p)
    return [_serialize_company_project(db, p) for p in projects]


@router.get("/projects/{project_id}")
def get_company_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Single project summary (same shape as list item) for deep links."""
    proj = _require_company_project(db, user, project_id)
    return _serialize_company_project(db, proj)


@router.get("/projects/{project_id}/workspace")
def company_project_workspace(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Full company-facing project view: summary, milestones, recent updates, schedule (matches admin context)."""
    proj = _require_company_project(db, user, project_id)
    milestones = (
        db.query(Milestone)
        .filter(Milestone.project_id == project_id)
        .order_by(Milestone.planned_date.asc().nullslast())
        .all()
    )
    updates = (
        db.query(ProjectUpdate)
        .options(joinedload(ProjectUpdate.attachments))
        .filter(ProjectUpdate.project_id == project_id)
        .order_by(ProjectUpdate.update_date.desc())
        .limit(100)
        .all()
    )
    docs = (
        db.query(Document)
        .filter(Document.project_id == project_id)
        .order_by(Document.upload_date.desc().nullslast(), Document.created_at.desc())
        .limit(50)
        .all()
    )
    comm = proj.commitment
    schedule = None
    if comm:
        schedule = {
            "construction_start_date": comm.construction_start_date.isoformat() if comm.construction_start_date else None,
            "construction_completion_date": comm.construction_completion_date.isoformat()
            if comm.construction_completion_date
            else None,
            "production_start_date": comm.production_start_date.isoformat() if comm.production_start_date else None,
        }
    return {
        "project": _serialize_company_project(db, proj),
        "milestones": [
            {
                "id": str(m.id),
                "milestone_name": m.milestone_name,
                "planned_date": m.planned_date.isoformat() if m.planned_date else None,
                "actual_date": m.actual_date.isoformat() if m.actual_date else None,
                "status": m.status,
            }
            for m in milestones
        ],
        "recent_updates": [
            {
                "id": str(u.id),
                "update_date": u.update_date.isoformat() if u.update_date else None,
                "construction_progress_percent": float(u.construction_progress_percent)
                if u.construction_progress_percent is not None
                else None,
                "investment_spent": float(u.investment_spent) if u.investment_spent is not None else None,
                "employees_hired": u.employees_hired,
                "comments": u.comments,
                "submitted_by": u.submitted_by,
                "attachments": [
                    {
                        "id": str(a.id),
                        "attachment_type": a.attachment_type,
                        "file_url": a.file_url,
                        "file_name": a.file_name,
                    }
                    for a in (u.attachments or [])
                ],
            }
            for u in updates
        ],
        "documents": [
            {
                "id": str(d.id),
                "document_type": d.document_type,
                "file_url": d.file_url,
                "file_name": d.file_name,
                "upload_date": d.upload_date.isoformat() if d.upload_date else None,
            }
            for d in docs
        ],
        "schedule": schedule,
    }


@router.post("/updates", response_model=ProjectUpdateResponse)
def company_submit_update(
    body: ProjectUpdateCreate,
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Company submits a progress update for one of their projects."""
    # Ensure project belongs to company
    proj = db.query(Project).filter(Project.id == body.project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    alloc = db.query(LandAllocation).filter(LandAllocation.id == proj.allocation_id).first()
    if not alloc or str(alloc.company_id) != str(user.company_id):
        raise HTTPException(status_code=403, detail="Not your project")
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
    try:
        from app.services.risk_events import trigger_risk_recalculation, trigger_early_warning_evaluation, trigger_analytics_refresh
        trigger_risk_recalculation(body.project_id)
        if proj:
            trigger_early_warning_evaluation(proj.authority_id)
            trigger_analytics_refresh(proj.authority_id)
    except Exception:
        pass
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


@router.post("/documents", response_model=DocumentResponse)
def company_upload_document(
    body: DocumentCreate,
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Company uploads a document for one of their projects."""
    proj = db.query(Project).filter(Project.id == body.project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    alloc = db.query(LandAllocation).filter(LandAllocation.id == proj.allocation_id).first()
    if not alloc or str(alloc.company_id) != str(user.company_id):
        raise HTTPException(status_code=403, detail="Not your project")
    doc = Document(
        project_id=body.project_id,
        document_type=body.document_type,
        file_url=body.file_url,
        file_name=body.file_name,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    extract_and_store(db, doc.id, body.project_id, body.file_url)
    return doc


@router.post("/documents/upload", response_model=DocumentResponse)
def company_upload_document_file(
    project_id: UUID = Form(...),
    document_type: str = Form("progress_report"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Company uploads a file for one of their projects (stored on server disk)."""
    _require_company_project(db, user, project_id)
    disk_path, original_name = save_upload(file)
    doc = Document(
        project_id=project_id,
        document_type=document_type,
        file_url=disk_path,
        file_name=original_name,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    extract_and_store(db, doc.id, project_id, disk_path)
    db.refresh(doc)
    return doc


@router.get("/projects/{project_id}/compliance")
def get_project_compliance(
    project_id: UUID,
    db: Session = Depends(get_db),
    user: CompanyUser = Depends(get_current_user_company),
):
    """Compliance summary for a project: commitment vs actual and risk level."""
    proj = _require_company_project(db, user, project_id)
    comm = proj.commitment
    latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(ProjectUpdate.update_date.desc()).first()
    inv_committed = float(comm.investment_committed) if comm else 0
    inv_spent = float(latest.investment_spent) if latest and latest.investment_spent else 0
    jobs_committed = comm.jobs_committed if comm else 0
    jobs_hired = latest.employees_hired if latest else 0
    inv_pct = (inv_spent / inv_committed * 100) if inv_committed else 0
    jobs_pct = (jobs_hired / jobs_committed * 100) if jobs_committed else 0
    # Simple compliance score 0-100
    compliance_score = (inv_pct + jobs_pct) / 2 if (inv_committed or jobs_committed) else 0
    return {
        "project_id": str(project_id),
        "investment_committed": inv_committed,
        "investment_realized": inv_spent,
        "investment_percentage": round(inv_pct, 2),
        "jobs_committed": jobs_committed,
        "jobs_created": jobs_hired,
        "jobs_percentage": round(jobs_pct, 2),
        "compliance_score": round(min(100, compliance_score), 2),
    }
