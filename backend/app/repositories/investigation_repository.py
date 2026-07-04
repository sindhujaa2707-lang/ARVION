"""Investigation repository (Arvion V2)."""
from uuid import UUID
from typing import List, Optional
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Investigation, Project


def create_investigation(
    db: Session,
    project_id: UUID,
    authority_id: UUID,
    priority: str = "medium",
    tenant_id: Optional[UUID] = None,
) -> Investigation:
    inv = Investigation(
        project_id=project_id,
        authority_id=authority_id,
        tenant_id=tenant_id,
        status="open",
        priority=priority or "medium",
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return inv


def get_investigations(
    db: Session,
    authority_id: UUID,
    status: Optional[str] = None,
    project_id: Optional[UUID] = None,
    tenant_id: Optional[UUID] = None,
) -> List[Investigation]:
    q = db.query(Investigation).filter(Investigation.authority_id == authority_id)
    if tenant_id is not None:
        q = q.filter(or_(Investigation.tenant_id == tenant_id, Investigation.tenant_id.is_(None)))
    if status:
        q = q.filter(Investigation.status == status)
    if project_id:
        q = q.filter(Investigation.project_id == project_id)
    return q.order_by(Investigation.created_at.desc()).all()


def get_investigation_by_id(
    db: Session, inv_id: UUID, authority_id: UUID, tenant_id: Optional[UUID] = None
) -> Optional[Investigation]:
    q = db.query(Investigation).filter(
        Investigation.id == inv_id,
        Investigation.authority_id == authority_id,
    )
    if tenant_id is not None:
        q = q.filter(or_(Investigation.tenant_id == tenant_id, Investigation.tenant_id.is_(None)))
    return q.first()


def update_investigation(
    db: Session,
    inv_id: UUID,
    authority_id: UUID,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assigned_officer_id: Optional[UUID] = None,
    resolution_notes: Optional[str] = None,
) -> Optional[Investigation]:
    inv = get_investigation_by_id(db, inv_id, authority_id)
    if not inv:
        return None
    if status is not None:
        inv.status = status
    if priority is not None:
        inv.priority = priority
    if assigned_officer_id is not None:
        inv.assigned_officer_id = assigned_officer_id
    if resolution_notes is not None:
        inv.resolution_notes = resolution_notes
    db.commit()
    db.refresh(inv)
    return inv
