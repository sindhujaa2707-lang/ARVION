"""Project data access. Example repository for enterprise structure."""
from uuid import UUID
from typing import Optional, List, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Project, LandAllocation


def get_by_authority(
    db: Session,
    authority_id: UUID,
    park_id: Optional[UUID] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    tenant_id: Optional[UUID] = None,
) -> Tuple[List[Project], int]:
    """List projects for authority with optional filters and pagination. Returns (items, total)."""
    q = db.query(Project).filter(Project.authority_id == authority_id)
    if tenant_id is not None:
        q = q.filter(or_(Project.tenant_id == tenant_id, Project.tenant_id.is_(None)))
    if park_id:
        alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id == park_id).subquery()
        q = q.filter(Project.allocation_id.in_(alloc_ids))
    if status:
        q = q.filter(Project.status == status)
    total = q.count()
    items = q.offset(skip).limit(limit).all()
    return items, total
