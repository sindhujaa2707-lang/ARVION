"""Companies API (authority-scoped: companies in their parks)."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Company, LandAllocation, IndustrialPark, Project
from app.models.authority import AuthorityUser
from app.schemas.company import CompanyCreate, CompanyResponse
from app.schemas.analytics import CompanyRiskProfileResponse

router = APIRouter(prefix="/companies", tags=["companies"])


@router.post("", response_model=CompanyResponse)
def create_company(
    body: CompanyCreate,
  db: Session = Depends(get_db),
  user: AuthorityUser = Depends(get_current_user_authority),
):
    company = Company(
        name=body.name,
        industry_type=body.industry_type,
        contact_person=body.contact_person,
        contact_email=body.contact_email,
        phone=body.phone,
        headquarters_location=body.headquarters_location,
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


@router.get("", response_model=list[CompanyResponse])
def list_companies(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")
    # Companies that have allocations in this authority's parks
    park_ids = db.query(IndustrialPark.id).filter(IndustrialPark.authority_id == authority_id).subquery()
    alloc_company_ids = db.query(LandAllocation.company_id).filter(LandAllocation.park_id.in_(park_ids)).distinct()
    return db.query(Company).filter(Company.id.in_(alloc_company_ids)).all()


@router.get("/{company_id}/risk-profile", response_model=CompanyRiskProfileResponse)
def get_company_risk_profile(
    company_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Company risk profile: reliability score, delayed project count, investment realization rate."""
    park_ids = db.query(IndustrialPark.id).filter(IndustrialPark.authority_id == user.authority_id).subquery()
    alloc = db.query(LandAllocation).filter(
        LandAllocation.company_id == company_id,
        LandAllocation.park_id.in_(park_ids),
    ).first()
    if not alloc:
        company = db.query(Company).filter(Company.id == company_id).first()
        if not company:
            raise HTTPException(status_code=404, detail="Company not found")
        raise HTTPException(status_code=403, detail="Company not in your authority")
    company = db.query(Company).filter(Company.id == company_id).first()
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.company_id == company_id).subquery()
    project_ids = [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
    from datetime import date
    from app.models import ProjectCommitment, ProjectUpdate, Milestone, ProjectRiskHistory
    today = date.today()
    delayed = 0
    inv_committed = 0.0
    inv_realized = 0.0
    risk_scores = []
    for pid in project_ids:
        if db.query(Milestone).filter(
            Milestone.project_id == pid,
            Milestone.planned_date.isnot(None),
            Milestone.actual_date.is_(None),
            Milestone.planned_date < today,
        ).count() > 0:
            delayed += 1
        c = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == pid).first()
        if c:
            inv_committed += float(c.investment_committed)
        u = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if u and u.investment_spent:
            inv_realized += float(u.investment_spent)
        h = db.query(ProjectRiskHistory).filter(ProjectRiskHistory.project_id == pid).order_by(
            ProjectRiskHistory.calculated_at.desc()
        ).first()
        if h:
            risk_scores.append(float(h.risk_score))
    total = len(project_ids)
    reliability = 100.0 - (delayed / total * 50.0) - (sum(risk_scores) / len(risk_scores) * 0.3 if risk_scores else 0)
    reliability = max(0.0, min(100.0, reliability))
    rate = (inv_realized / inv_committed * 100) if inv_committed else 0.0
    return CompanyRiskProfileResponse(
        company_id=str(company_id),
        company_name=company.name if company else "",
        reliability_score=round(reliability, 2),
        delayed_project_count=delayed,
        investment_realization_rate=round(rate, 2),
    )
