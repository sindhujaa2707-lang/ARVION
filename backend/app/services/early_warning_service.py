"""Early Warning Service: scan projects for risk and create early_warning_alerts."""
from datetime import date, timedelta
from uuid import UUID
from typing import List, Dict, Any
from sqlalchemy.orm import Session

from app.repositories import risk_repository, analytics_repository
from app.repositories.project_repository import get_by_authority
from app.repositories.alert_repository import create_alert, get_active_project_alert
from app.models import LandAllocation, Milestone

# Thresholds
RISK_SCORE_THRESHOLD = 70
MILESTONE_DELAY_DAYS = 30
INV_REALIZATION_THRESHOLD = 0.5  # 50%
JOB_REALIZATION_THRESHOLD = 0.5  # 50%


def scan_projects_for_risk(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Scan authority projects and create early warning alerts when thresholds are breached."""
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    today = date.today()
    created = []

    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        company_id = alloc.company_id if alloc else None
        park_id = alloc.park_id if alloc else None
        project_ids = [p.id]

        # Latest risk score
        latest_risk = risk_repository.get_latest_risk_by_project(db, p.id)
        risk_score = float(latest_risk.risk_score) if latest_risk else 0.0

        # Risk score > 70
        if risk_score > RISK_SCORE_THRESHOLD:
            existing = get_active_project_alert(db, p.id, "high_risk_score")
            if not existing:
                alert = create_alert(
                    db, authority_id,
                    alert_type="high_risk_score",
                    risk_score=risk_score,
                    reason=f"Project risk score {risk_score:.0f} exceeds threshold ({RISK_SCORE_THRESHOLD}).",
                    recommended_action="Review project progress and schedule inspection.",
                    project_id=p.id,
                    company_id=company_id,
                    park_id=park_id,
                )
                created.append({"id": str(alert.id), "alert_type": "high_risk_score", "project_id": str(p.id)})

        # Milestone delay > 30 days
        overdue = db.query(Milestone).filter(
            Milestone.project_id == p.id,
            Milestone.planned_date.isnot(None),
            Milestone.actual_date.is_(None),
            Milestone.planned_date < today - timedelta(days=MILESTONE_DELAY_DAYS),
        ).count()
        if overdue > 0:
            existing = get_active_project_alert(db, p.id, "milestone_delay")
            if not existing:
                alert = create_alert(
                    db, authority_id,
                    alert_type="milestone_delay",
                    risk_score=min(100, risk_score + 20),
                    reason=f"{overdue} milestone(s) delayed by more than {MILESTONE_DELAY_DAYS} days.",
                    recommended_action="Request updated milestone plan from company.",
                    project_id=p.id,
                    company_id=company_id,
                    park_id=park_id,
                )
                created.append({"id": str(alert.id), "alert_type": "milestone_delay", "project_id": str(p.id)})

        # Investment realization < 50%
        inv_comm, _ = analytics_repository.commitment_totals(db, project_ids)
        inv_realized, _ = analytics_repository.realized_investment_and_jobs(db, project_ids)
        inv_rate = (inv_realized / inv_comm) if inv_comm and inv_comm > 0 else 1.0
        if inv_comm and inv_comm > 0 and inv_rate < INV_REALIZATION_THRESHOLD:
            existing = get_active_project_alert(db, p.id, "investment_low")
            if not existing:
                pct = inv_rate * 100
                alert = create_alert(
                    db, authority_id,
                    alert_type="investment_low",
                    risk_score=min(100, 40 + (1 - inv_rate) * 60),
                    reason=f"Investment realization at {pct:.0f}% (threshold {INV_REALIZATION_THRESHOLD * 100:.0f}%).",
                    recommended_action="Verify spending reports and timeline.",
                    project_id=p.id,
                    company_id=company_id,
                    park_id=park_id,
                )
                created.append({"id": str(alert.id), "alert_type": "investment_low", "project_id": str(p.id)})

        # Job realization < 50%
        _, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
        _, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
        job_rate = (jobs_created / jobs_comm) if jobs_comm and jobs_comm > 0 else 1.0
        if jobs_comm and jobs_comm > 0 and job_rate < JOB_REALIZATION_THRESHOLD:
            existing = get_active_project_alert(db, p.id, "employment_low")
            if not existing:
                pct = job_rate * 100
                alert = create_alert(
                    db, authority_id,
                    alert_type="employment_low",
                    risk_score=min(100, 35 + (1 - job_rate) * 50),
                    reason=f"Job realization at {pct:.0f}% (threshold {JOB_REALIZATION_THRESHOLD * 100:.0f}%).",
                    recommended_action="Review hiring plan and employment reports.",
                    project_id=p.id,
                    company_id=company_id,
                    park_id=park_id,
                )
                created.append({"id": str(alert.id), "alert_type": "employment_low", "project_id": str(p.id)})

    return created
