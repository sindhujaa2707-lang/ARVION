"""Analytics aggregations: dashboard, risk radar, commitments, updates."""
from uuid import UUID
from datetime import date
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    Milestone,
    Alert,
    ProjectRiskHistory,
    IndustrialPark,
    LandAllocation,
    Company,
    Inspection,
)


def dashboard_summary(
    db: Session,
    project_ids: List[UUID],
) -> Dict[str, Any]:
    if not project_ids:
        return {
            "total_projects": 0,
            "projects_on_track": 0,
            "delayed_projects": 0,
            "high_risk_projects": 0,
            "investment_committed": 0.0,
            "investment_realized": 0.0,
            "jobs_promised": 0,
            "jobs_created": 0,
        }
    commitments = db.query(
        func.coalesce(func.sum(ProjectCommitment.investment_committed), 0),
        func.coalesce(func.sum(ProjectCommitment.jobs_committed), 0),
    ).filter(ProjectCommitment.project_id.in_(project_ids)).first()
    inv_committed = float(commitments[0] or 0)
    jobs_promised = int(commitments[1] or 0)
    inv_realized = 0.0
    jobs_created = 0
    on_track = delayed = high_risk = 0
    for pid in project_ids:
        latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if latest:
            inv_realized += float(latest.investment_spent or 0)
            jobs_created += int(latest.employees_hired or 0)
        alert_high = db.query(Alert).filter(Alert.project_id == pid, Alert.risk_level == "high").count()
        if alert_high > 0:
            high_risk += 1
        else:
            alert_med = db.query(Alert).filter(
                Alert.project_id == pid,
                Alert.risk_level.in_(["high", "medium"]),
            ).count()
            if alert_med > 0:
                delayed += 1
            else:
                on_track += 1
    return {
        "total_projects": len(project_ids),
        "projects_on_track": on_track,
        "delayed_projects": delayed,
        "high_risk_projects": high_risk,
        "investment_committed": inv_committed,
        "investment_realized": inv_realized,
        "jobs_promised": jobs_promised,
        "jobs_created": jobs_created,
    }


def risk_radar_scores(
    db: Session,
    project_ids: List[UUID],
) -> Dict[str, float]:
    if not project_ids:
        return {
            "milestone_compliance_score": 100.0,
            "investment_pace_score": 100.0,
            "employment_generation_score": 100.0,
            "reporting_discipline_score": 100.0,
            "inspection_outcomes_score": 100.0,
        }
    today = date.today()
    total_milestones = 0
    compliant_milestones = 0
    inv_committed = 0.0
    inv_realized = 0.0
    jobs_promised = 0
    jobs_created = 0
    updates_count = 0
    inspections_total = 0
    inspections_completed = 0
    for pid in project_ids:
        for m in db.query(Milestone).filter(Milestone.project_id == pid).all():
            total_milestones += 1
            if m.actual_date or (m.planned_date and m.planned_date >= today):
                compliant_milestones += 1
        c = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == pid).first()
        if c:
            inv_committed += float(c.investment_committed)
            jobs_promised += int(c.jobs_committed or 0)
        u = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if u:
            inv_realized += float(u.investment_spent or 0)
            jobs_created += int(u.employees_hired or 0)
        updates_count += db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).count()
        insp = db.query(Inspection).filter(Inspection.project_id == pid).all()
        inspections_total += len(insp)
        inspections_completed += sum(1 for i in insp if i.inspection_status == "completed")
    milestone_compliance_score = (compliant_milestones / total_milestones * 100) if total_milestones else 100.0
    investment_pace_score = (inv_realized / inv_committed * 100) if inv_committed else 100.0
    employment_generation_score = (jobs_created / jobs_promised * 100) if jobs_promised else 100.0
    reporting_discipline_score = min(100.0, updates_count * 10.0)
    inspection_outcomes_score = (inspections_completed / inspections_total * 100) if inspections_total else 100.0
    return {
        "milestone_compliance_score": round(milestone_compliance_score, 2),
        "investment_pace_score": round(min(100.0, investment_pace_score), 2),
        "employment_generation_score": round(min(100.0, employment_generation_score), 2),
        "reporting_discipline_score": round(min(100.0, reporting_discipline_score), 2),
        "inspection_outcomes_score": round(inspection_outcomes_score, 2),
    }


def commitment_totals(db: Session, project_ids: List[UUID]) -> Tuple[float, int]:
    if not project_ids:
        return 0.0, 0
    row = db.query(
        func.coalesce(func.sum(ProjectCommitment.investment_committed), 0),
        func.coalesce(func.sum(ProjectCommitment.jobs_committed), 0),
    ).filter(ProjectCommitment.project_id.in_(project_ids)).first()
    return float(row[0] or 0), int(row[1] or 0)


def realized_investment_and_jobs(db: Session, project_ids: List[UUID]) -> Tuple[float, int]:
    inv_realized = 0.0
    jobs_created = 0
    for pid in project_ids:
        u = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == pid).order_by(
            ProjectUpdate.update_date.desc()
        ).first()
        if u:
            inv_realized += float(u.investment_spent or 0)
            jobs_created += int(u.employees_hired or 0)
    return inv_realized, jobs_created
