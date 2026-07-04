"""Reporting API - monthly progress, delayed projects, investment/employment reports."""
from uuid import UUID
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Project, ProjectCommitment, ProjectUpdate, Milestone, Alert
from app.models.authority import AuthorityUser
from app.tasks import generate_monthly_reports

router = APIRouter(prefix="/reports", tags=["reports"])


def _ensure_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")


@router.get("/monthly-progress")
def monthly_progress(
    authority_id: UUID = Query(...),
    year: int = Query(...),
    month: int = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    start = datetime(year, month, 1)
    if month == 12:
        end = datetime(year + 1, 1, 1) - timedelta(days=1)
    else:
        end = datetime(year, month + 1, 1) - timedelta(days=1)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    report = []
    for p in projects:
        updates = db.query(ProjectUpdate).filter(
            ProjectUpdate.project_id == p.id,
            ProjectUpdate.update_date >= start,
            ProjectUpdate.update_date <= end,
        ).all()
        if updates:
            report.append({
                "project_id": str(p.id),
                "updates_count": len(updates),
                "latest_progress": float(updates[-1].construction_progress_percent or 0),
                "investment_spent": float(updates[-1].investment_spent or 0),
                "employees_hired": updates[-1].employees_hired or 0,
            })
    return {"period": f"{year}-{month:02d}", "projects": report}


@router.get("/delayed-projects")
def delayed_projects(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    from datetime import date
    today = date.today()
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    delayed = []
    for p in projects:
        for m in p.milestones:
            if m.planned_date and m.actual_date is None and m.planned_date < today and m.status != "completed":
                delayed.append({
                    "project_id": str(p.id),
                    "milestone_name": m.milestone_name,
                    "planned_date": str(m.planned_date),
                    "days_delayed": (today - m.planned_date).days,
                })
                break
    return {"delayed_projects": delayed}


@router.get("/investment-realization")
def investment_realization(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    rows = []
    for p in projects:
        comm = p.commitment
        if not comm:
            continue
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == p.id).order_by(ProjectUpdate.update_date.desc()).first()
        realized = float(latest.investment_spent) if latest and latest.investment_spent else 0
        committed = float(comm.investment_committed)
        pct = (realized / committed * 100) if committed else 0
        rows.append({
            "project_id": str(p.id),
            "investment_committed": committed,
            "investment_realized": realized,
            "percentage": round(pct, 2),
        })
    return {"investment_realization": rows}


@router.get("/employment-generation")
def employment_generation(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    projects = db.query(Project).filter(Project.authority_id == authority_id).all()
    rows = []
    for p in projects:
        comm = p.commitment
        if not comm:
            continue
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == p.id).order_by(ProjectUpdate.update_date.desc()).first()
        created = latest.employees_hired if latest and latest.employees_hired else 0
        promised = comm.jobs_committed
        pct = (created / promised * 100) if promised else 0
        rows.append({
            "project_id": str(p.id),
            "jobs_committed": promised,
            "jobs_created": created,
            "percentage": round(pct, 2),
        })
    return {"employment_generation": rows}


@router.post("/generate-monthly")
def generate_monthly(authority_id: UUID = Query(...), db: Session = Depends(get_db), user: AuthorityUser = Depends(get_current_user_authority)):
    _ensure_scope(user, authority_id)
    # Fire-and-forget: this task is a placeholder, but the endpoint proves wiring.
    task = generate_monthly_reports.delay()
    return {"task_id": task.id, "status": "queued"}
