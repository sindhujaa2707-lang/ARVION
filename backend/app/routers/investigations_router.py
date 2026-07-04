"""Investigations API (Arvion V2): create, list, get, update."""
from uuid import UUID
from typing import List
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority, require_can
from app.core.tenant import get_current_tenant
from app.core.rbac import ACTION_CREATE_INVESTIGATION, ACTION_UPDATE_INVESTIGATION
from app.core.audit import log_audit_event
from app.models import Project
from app.models.authority import AuthorityUser
from app.schemas.investigation import InvestigationCreate, InvestigationUpdate, InvestigationResponse
from app.repositories.investigation_repository import (
    create_investigation,
    get_investigations,
    get_investigation_by_id,
    update_investigation,
)

router = APIRouter(prefix="/investigations", tags=["investigations"])


def _to_response(inv, officer_name: str = None) -> InvestigationResponse:
    return InvestigationResponse(
        id=inv.id,
        project_id=inv.project_id,
        authority_id=inv.authority_id,
        status=inv.status,
        priority=inv.priority,
        assigned_officer_id=inv.assigned_officer_id,
        assigned_officer_name=officer_name or (inv.assigned_officer.full_name if inv.assigned_officer else None),
        resolution_notes=inv.resolution_notes,
        created_at=inv.created_at,
        updated_at=inv.updated_at,
    )


@router.post("/create", response_model=InvestigationResponse)
def create(
    body: InvestigationCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(require_can(ACTION_CREATE_INVESTIGATION)),
):
    """Create a new investigation for a flagged project."""
    project = db.query(Project).filter(Project.id == body.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if str(project.authority_id) != str(user.authority_id):
        raise HTTPException(status_code=403, detail="Project not in your authority")
    priority = (body.priority or "medium").lower()
    if priority not in ("low", "medium", "high", "critical"):
        priority = "medium"
    tenant = get_current_tenant(db, user.authority_id)
    inv = create_investigation(db, body.project_id, user.authority_id, priority, tenant_id=tenant.id)
    log_audit_event(
        db, "investigation_created", "investigation", inv.id,
        metadata={"project_id": str(body.project_id), "priority": priority},
        user_id=user.id, authority_id=user.authority_id,
    )
    return _to_response(inv)


@router.get("", response_model=List[InvestigationResponse])
def list_investigations(
    status: str = Query(None, description="Filter by status: open, in_progress, closed"),
    project_id: UUID = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """List investigations for the current authority."""
    tenant = get_current_tenant(db, user.authority_id)
    items = get_investigations(db, user.authority_id, status=status or None, project_id=project_id, tenant_id=tenant.id)
    return [
        _to_response(inv) for inv in items
    ]


@router.get("/{inv_id}", response_model=InvestigationResponse)
def get_investigation(
    inv_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Get a single investigation by ID."""
    tenant = get_current_tenant(db, user.authority_id)
    inv = get_investigation_by_id(db, inv_id, user.authority_id, tenant_id=tenant.id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return _to_response(inv)


@router.patch("/{inv_id}", response_model=InvestigationResponse)
def patch_investigation(
  inv_id: UUID,
  body: InvestigationUpdate,
  db: Session = Depends(get_db),
  user: AuthorityUser = Depends(require_can(ACTION_UPDATE_INVESTIGATION)),
):
    """Update investigation status, assign officer, or add resolution notes."""
    tenant = get_current_tenant(db, user.authority_id)
    inv = get_investigation_by_id(db, inv_id, user.authority_id, tenant_id=tenant.id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    updated = update_investigation(
        db,
        inv_id,
        user.authority_id,
        status=body.status,
        priority=body.priority,
        assigned_officer_id=body.assigned_officer_id,
        resolution_notes=body.resolution_notes,
    )
    if body.status == "closed":
        log_audit_event(
            db, "incident_resolved", "investigation", inv_id,
            metadata={"resolution_notes": body.resolution_notes},
            user_id=user.id, authority_id=user.authority_id,
        )
    return _to_response(updated)
