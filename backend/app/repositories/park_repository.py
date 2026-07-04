"""Industrial park data access."""
from uuid import UUID
from typing import List, Optional
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import IndustrialPark, LandAllocation, Project


def get_parks_by_authority(
    db: Session, authority_id: UUID, tenant_id: Optional[UUID] = None
) -> List[IndustrialPark]:
    q = db.query(IndustrialPark).filter(IndustrialPark.authority_id == authority_id)
    if tenant_id is not None:
        q = q.filter(or_(IndustrialPark.tenant_id == tenant_id, IndustrialPark.tenant_id.is_(None)))
    return q.all()


def get_park_by_id(db: Session, park_id: UUID) -> Optional[IndustrialPark]:
    return db.query(IndustrialPark).filter(IndustrialPark.id == park_id).first()


def ensure_park_in_authority(
    db: Session,
    park_id: UUID,
    authority_id: UUID,
) -> Optional[IndustrialPark]:
    park = get_park_by_id(db, park_id)
    if not park or str(park.authority_id) != str(authority_id):
        return None
    return park


def project_ids_for_park(db: Session, park_id: UUID) -> List[UUID]:
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id == park_id).subquery()
    return [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
