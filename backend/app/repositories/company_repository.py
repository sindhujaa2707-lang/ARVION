"""Company data access."""
from uuid import UUID
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models import Company, LandAllocation, IndustrialPark, Project


def get_companies_by_authority(
    db: Session,
    authority_id: UUID,
) -> List[Company]:
    """Companies that have allocations in this authority's parks."""
    park_ids = db.query(IndustrialPark.id).filter(IndustrialPark.authority_id == authority_id).subquery()
    alloc_company_ids = db.query(LandAllocation.company_id).filter(
        LandAllocation.park_id.in_(park_ids)
    ).distinct().subquery()
    return db.query(Company).filter(Company.id.in_(alloc_company_ids)).all()


def get_company_by_id(db: Session, company_id: UUID) -> Optional[Company]:
    return db.query(Company).filter(Company.id == company_id).first()


def ensure_company_in_authority(
    db: Session,
    company_id: UUID,
    authority_id: UUID,
) -> Optional[Company]:
    """Return company if it has at least one allocation in authority's parks."""
    company = get_company_by_id(db, company_id)
    if not company:
        return None
    park_ids = db.query(IndustrialPark.id).filter(IndustrialPark.authority_id == authority_id).subquery()
    alloc = db.query(LandAllocation).filter(
        LandAllocation.company_id == company_id,
        LandAllocation.park_id.in_(park_ids),
    ).first()
    return company if alloc else None


def project_ids_for_company(db: Session, company_id: UUID) -> List[UUID]:
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.company_id == company_id).subquery()
    return [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
