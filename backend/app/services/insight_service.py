"""AI-style insight generation: readable summaries for decision intelligence (Phase 6)."""
from uuid import UUID
from typing import List, Dict, Any
from sqlalchemy.orm import Session

from app.repositories import park_repository, company_repository, risk_repository, analytics_repository
from app.repositories.project_repository import get_by_authority


def get_insights(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Generate readable insights comparing parks, companies, and sectors to authority averages."""
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    insights = []

    if not project_ids:
        return [{"text": "No projects in this authority yet.", "category": "authority", "severity": "info"}]

    # Authority-wide rates
    inv_comm, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
    inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
    auth_inv_rate = (inv_realized / inv_comm * 100) if inv_comm else 0.0
    auth_job_rate = (jobs_created / jobs_comm * 100) if jobs_comm else 0.0
    delayed_total = risk_repository.count_delayed_projects(db, project_ids)
    auth_delay_rate = (delayed_total / len(project_ids) * 100) if project_ids else 0.0

    # By park
    for park in park_repository.get_parks_by_authority(db, authority_id):
        pids = park_repository.project_ids_for_park(db, park.id)
        if not pids:
            continue
        delayed = risk_repository.count_delayed_projects(db, pids)
        park_delay_rate = (delayed / len(pids) * 100)
        if auth_delay_rate > 0 and park_delay_rate > auth_delay_rate * 1.2:
            pct = int((park_delay_rate / auth_delay_rate - 1) * 100)
            insights.append({
                "text": f"Projects in Park {park.name} show {pct}% higher delay rate than authority average.",
                "category": "park",
                "severity": "high",
            })
        inv_c, jc = analytics_repository.commitment_totals(db, pids)
        inv_r, jr = analytics_repository.realized_investment_and_jobs(db, pids)
        park_inv_rate = (inv_r / inv_c * 100) if inv_c else 100.0
        if inv_c and auth_inv_rate > 0 and park_inv_rate < auth_inv_rate * 0.7:
            insights.append({
                "text": f"Park {park.name} has investment realization at {park_inv_rate:.0f}%, below authority average.",
                "category": "park",
                "severity": "medium",
            })

    # By company
    for company in company_repository.get_companies_by_authority(db, authority_id):
        pids = company_repository.project_ids_for_company(db, company.id)
        if not pids:
            continue
        inv_c, jc = analytics_repository.commitment_totals(db, pids)
        inv_r, jr = analytics_repository.realized_investment_and_jobs(db, pids)
        inv_rate = (inv_r / inv_c * 100) if inv_c else 100.0
        if inv_c and inv_rate < 50:
            insights.append({
                "text": f"Company {company.name} has only delivered {inv_rate:.0f}% of promised investment.",
                "category": "company",
                "severity": "high",
            })
        job_rate = (jr / jc * 100) if jc else 100.0
        if jc and job_rate < 50:
            insights.append({
                "text": f"Company {company.name} has created only {job_rate:.0f}% of committed jobs.",
                "category": "company",
                "severity": "medium",
            })

    return insights[:20]  # cap for response size
