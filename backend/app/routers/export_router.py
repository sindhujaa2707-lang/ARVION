"""Data export APIs (CSV)."""
from uuid import UUID
from io import StringIO
import csv
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    LandAllocation,
    IndustrialPark,
    Company,
)
from app.models.authority import AuthorityUser

router = APIRouter(prefix="/export", tags=["export"])


def _ensure_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")


@router.get("/projects")
def export_projects_csv(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Export projects list as CSV."""
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "project_id", "project_name", "plot_number", "company_name", "industry_type",
        "status", "investment_committed", "jobs_committed", "allocation_date",
    ])
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        company = db.query(Company).filter(Company.id == alloc.company_id).first() if alloc else None
        comm = p.commitment
        writer.writerow([
            str(p.id),
            alloc.project_name if alloc else "",
            alloc.plot_number if alloc else "",
            company.name if company else "",
            company.industry_type if company else "",
            p.status,
            float(comm.investment_committed) if comm else "",
            comm.jobs_committed if comm else "",
            alloc.allocation_date.date().isoformat() if alloc and alloc.allocation_date else "",
        ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=projects_export.csv"},
    )


@router.get("/investment")
def export_investment_csv(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Export investment utilization as CSV."""
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "project_id", "project_name", "investment_committed", "investment_realized", "utilization_percentage",
    ])
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        comm = p.commitment
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == p.id).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        committed = float(comm.investment_committed) if comm and comm.investment_committed else 0
        realized = float(latest.investment_spent) if latest and latest.investment_spent else 0
        pct = (realized / committed * 100) if committed else 0
        writer.writerow([
            str(p.id),
            alloc.project_name if alloc else "",
            committed,
            realized,
            round(pct, 2),
        ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=investment_export.csv"},
    )


@router.get("/employment")
def export_employment_csv(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    """Export employment data as CSV."""
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "project_id", "project_name", "jobs_committed", "jobs_created", "employment_percentage",
    ])
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        comm = p.commitment
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == p.id).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        committed = comm.jobs_committed if comm and comm.jobs_committed is not None else 0
        created = latest.employees_hired if latest and latest.employees_hired is not None else 0
        pct = (created / committed * 100) if committed else 0
        writer.writerow([
            str(p.id),
            alloc.project_name if alloc else "",
            committed,
            created,
            round(pct, 2),
        ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=employment_export.csv"},
    )
