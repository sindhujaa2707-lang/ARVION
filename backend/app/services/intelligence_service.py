"""Intelligence service: company/park analytics, heatmaps, rankings."""
from datetime import date
from uuid import UUID
from typing import List, Dict, Any
from sqlalchemy.orm import Session

from app.repositories import company_repository, park_repository, risk_repository, analytics_repository
from app.repositories.project_repository import get_by_authority
from app.intelligence.project_intelligence import recommend_inspection


def get_company_intelligence(db: Session, company_id: UUID, authority_id: UUID) -> Dict[str, Any]:
    company = company_repository.ensure_company_in_authority(db, company_id, authority_id)
    if not company:
        return None
    project_ids = company_repository.project_ids_for_company(db, company_id)
    if not project_ids:
        return {
            "total_projects": 0,
            "delayed_projects": 0,
            "average_risk_score": 0.0,
            "investment_commitment": 0.0,
            "jobs_commitment": 0,
            "risk_profile": "low",
        }
    total = len(project_ids)
    delayed = risk_repository.count_delayed_projects(db, project_ids)
    scores = risk_repository.aggregate_latest_risk_scores(db, project_ids)
    avg_score = sum(scores) / len(scores) if scores else 0.0
    inv_comm, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
    if avg_score >= 70:
        risk_profile = "high"
    elif avg_score >= 40:
        risk_profile = "medium"
    else:
        risk_profile = "low"
    return {
        "total_projects": total,
        "delayed_projects": delayed,
        "average_risk_score": round(avg_score, 2),
        "investment_commitment": inv_comm,
        "jobs_commitment": jobs_comm,
        "risk_profile": risk_profile,
    }


def get_park_intelligence(db: Session, park_id: UUID, authority_id: UUID) -> Dict[str, Any]:
    park = park_repository.ensure_park_in_authority(db, park_id, authority_id)
    if not park:
        return None
    project_ids = park_repository.project_ids_for_park(db, park_id)
    if not project_ids:
        return {
            "total_projects": 0,
            "delayed_projects": 0,
            "average_risk_score": 0.0,
            "investment_utilization": 0.0,
            "jobs_created": 0,
        }
    total = len(project_ids)
    delayed = risk_repository.count_delayed_projects(db, project_ids)
    scores = risk_repository.aggregate_latest_risk_scores(db, project_ids)
    avg_score = sum(scores) / len(scores) if scores else 0.0
    inv_comm, _ = analytics_repository.commitment_totals(db, project_ids)
    inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
    util = (inv_realized / inv_comm * 100) if inv_comm else 0.0
    return {
        "total_projects": total,
        "delayed_projects": delayed,
        "average_risk_score": round(avg_score, 2),
        "investment_utilization": round(util, 2),
        "jobs_created": jobs_created,
    }


def get_state_risk_heatmap(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Per-park risk heatmap: park_id, park_name, total_projects, delayed_projects, avg_risk_score, risk_ratio."""
    parks = park_repository.get_parks_by_authority(db, authority_id)
    result = []
    for park in parks:
        project_ids = park_repository.project_ids_for_park(db, park.id)
        total = len(project_ids)
        if total == 0:
            result.append({
                "park_id": str(park.id),
                "park_name": park.name,
                "total_projects": 0,
                "delayed_projects": 0,
                "avg_risk_score": 0.0,
                "risk_ratio": 0.0,
            })
            continue
        delayed = risk_repository.count_delayed_projects(db, project_ids)
        scores = risk_repository.aggregate_latest_risk_scores(db, project_ids)
        avg_score = sum(scores) / len(scores) if scores else 0.0
        risk_ratio = (delayed / total) if total else 0.0
        result.append({
            "park_id": str(park.id),
            "park_name": park.name,
            "total_projects": total,
            "delayed_projects": delayed,
            "avg_risk_score": round(avg_score, 2),
            "risk_ratio": round(risk_ratio, 4),
        })
    return result


def get_company_reliability_ranking(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Companies with delivery_reliability, average_delay_days, projects_total, projects_delayed, investment_realization_rate, jobs_realization_rate, inspection_flags. Ranked by reliability."""
    companies = company_repository.get_companies_by_authority(db, authority_id)
    rows = []
    for company in companies:
        project_ids = company_repository.project_ids_for_company(db, company.id)
        if not project_ids:
            continue
        total = len(project_ids)
        delayed = risk_repository.count_delayed_projects(db, project_ids)
        scores = risk_repository.aggregate_latest_risk_scores(db, project_ids)
        avg_risk = sum(scores) / len(scores) if scores else 0.0
        inv_comm, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
        inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
        inv_rate = (inv_realized / inv_comm * 100) if inv_comm else 100.0
        jobs_rate = (jobs_created / jobs_comm * 100) if jobs_comm else 100.0
        from app.models import Inspection
        inspection_flags = 0  # count of projects with at least one completed inspection
        for pid in project_ids:
            insp = db.query(Inspection).filter(Inspection.project_id == pid, Inspection.inspection_status == "completed").count()
            if insp:
                inspection_flags += 1
        average_delay_days = 0  # placeholder: would need milestone planned vs actual
        delivery_reliability = 100.0 - (delayed / total * 40) - (avg_risk * 0.3)
        delivery_reliability = max(0.0, min(100.0, delivery_reliability))
        rows.append({
            "company_id": str(company.id),
            "company_name": company.name,
            "delivery_reliability": round(delivery_reliability, 2),
            "average_delay_days": average_delay_days,
            "projects_total": total,
            "projects_delayed": delayed,
            "investment_realization_rate": round(inv_rate, 2),
            "jobs_realization_rate": round(jobs_rate, 2),
            "inspection_flags": inspection_flags,
        })
    rows.sort(key=lambda x: x["delivery_reliability"], reverse=True)
    return rows


def get_park_health_ranking(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Parks with full health metrics and composite health score. Ranked by health."""
    parks = park_repository.get_parks_by_authority(db, authority_id)
    rows = []
    for park in parks:
        project_ids = park_repository.project_ids_for_park(db, park.id)
        total = len(project_ids)
        if total == 0:
            rows.append({
                "park_id": str(park.id),
                "park_name": park.name,
                "health_score": 100.0,
                "project_completion_rate": 100.0,
                "average_project_delay": 0,
                "investment_realization_rate": 100.0,
                "job_creation_rate": 100.0,
                "inspection_violations": 0,
            })
            continue
        delayed = risk_repository.count_delayed_projects(db, project_ids)
        inv_comm, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
        inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
        inv_rate = (inv_realized / inv_comm * 100) if inv_comm else 100.0
        job_rate = (jobs_created / jobs_comm * 100) if jobs_comm else 100.0
        completion_rate = ((total - delayed) / total * 100) if total else 100.0
        from app.models import Inspection
        violations = 0  # projects with inspection findings
        for pid in project_ids:
            v = db.query(Inspection).filter(Inspection.project_id == pid, Inspection.findings.isnot(None)).count()
            if v:
                violations += 1
        health = 100.0 - (delayed / total * 30) - (100 - min(inv_rate, 100)) * 0.2 - (100 - min(job_rate, 100)) * 0.2 - violations * 2
        health = max(0.0, min(100.0, health))
        rows.append({
            "park_id": str(park.id),
            "park_name": park.name,
            "health_score": round(health, 2),
            "project_completion_rate": round(completion_rate, 2),
            "average_project_delay": 0,
            "investment_realization_rate": round(inv_rate, 2),
            "job_creation_rate": round(job_rate, 2),
            "inspection_violations": violations,
        })
    rows.sort(key=lambda x: x["health_score"], reverse=True)
    return rows


def get_dashboard_intelligence(db: Session, authority_id: UUID) -> Dict[str, Any]:
    """Risk distribution, investment utilization, jobs realization, inspection recommendations, delayed milestones."""
    from app.models import LandAllocation, Milestone
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    risk_dist = {"low": 0, "medium": 0, "high": 0}
    for pid in project_ids:
        h = risk_repository.get_latest_risk_by_project(db, pid)
        level = h.risk_level if h else "low"
        risk_dist[level] = risk_dist.get(level, 0) + 1
    inv_comm, jobs_promised = analytics_repository.commitment_totals(db, project_ids)
    inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
    util = (inv_realized / inv_comm * 100) if inv_comm else 0.0
    job_real = (jobs_created / jobs_promised * 100) if jobs_promised else 0.0
    inspection_recs = []
    today = date.today()
    delayed_milestones = []
    for p in projects:
        rec = recommend_inspection(db, p.id)
        if rec.recommendation == "Inspection Recommended":
            alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
            inspection_recs.append({
                "project_id": str(p.id),
                "project_name": alloc.project_name if alloc else None,
                "recommendation": rec.recommendation,
                "reason": rec.reason,
            })
        for m in db.query(Milestone).filter(
            Milestone.project_id == p.id,
            Milestone.planned_date.isnot(None),
            Milestone.actual_date.is_(None),
            Milestone.planned_date < today,
        ).all():
            alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
            delayed_milestones.append({
                "project_id": str(p.id),
                "project_name": alloc.project_name if alloc else None,
                "milestone_name": m.milestone_name,
                "planned_date": str(m.planned_date) if m.planned_date else None,
                "days_delayed": (today - m.planned_date).days if m.planned_date else 0,
            })
    return {
        "risk_distribution": risk_dist,
        "investment_utilization": {
            "investment_committed": inv_comm,
            "investment_realized": inv_realized,
            "utilization_percentage": round(util, 2),
        },
        "jobs_realization": {
            "jobs_promised": jobs_promised,
            "jobs_created": jobs_created,
            "realization_percentage": round(job_real, 2),
        },
        "inspection_recommendations": inspection_recs,
        "delayed_milestones": delayed_milestones,
    }


def get_top_risk_projects(db: Session, authority_id: UUID, limit: int = 10) -> List[Dict[str, Any]]:
    projects, _ = get_by_authority(db, authority_id, limit=500)
    scored = []
    for p in projects:
        h = risk_repository.get_latest_risk_by_project(db, p.id)
        score = float(h.risk_score) if h else 0.0
        scored.append((p, score))
    scored.sort(key=lambda x: x[1], reverse=True)
    from app.models import LandAllocation
    result = []
    for p, score in scored[:limit]:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        result.append({
            "project_id": str(p.id),
            "project_name": alloc.project_name if alloc else None,
            "risk_score": score,
            "status": p.status,
        })
    return result


def get_top_risk_companies(db: Session, authority_id: UUID, limit: int = 10) -> List[Dict[str, Any]]:
    ranking = get_company_reliability_ranking(db, authority_id)
    return [r for r in ranking if r["delivery_reliability"] < 70][:limit]


def get_top_performing_parks(db: Session, authority_id: UUID, limit: int = 10) -> List[Dict[str, Any]]:
    ranking = get_park_health_ranking(db, authority_id)
    return ranking[:limit]


# --- Phase 2: Investment realization analytics ---
def get_investment_realization(db: Session, authority_id: UUID) -> Dict[str, Any]:
    from app.models import LandAllocation, IndustrialPark, Company
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    inv_comm_total, jobs_comm_total = analytics_repository.commitment_totals(db, project_ids)
    inv_realized_total, _ = analytics_repository.realized_investment_and_jobs(db, project_ids)
    inv_rate = (inv_realized_total / inv_comm_total * 100) if inv_comm_total else 0.0
    by_park = []
    by_company = []
    by_sector = []
    for park in park_repository.get_parks_by_authority(db, authority_id):
        pids = park_repository.project_ids_for_park(db, park.id)
        c, _ = analytics_repository.commitment_totals(db, pids)
        r, _ = analytics_repository.realized_investment_and_jobs(db, pids)
        rate = (r / c * 100) if c else 0.0
        by_park.append({"park_id": str(park.id), "park_name": park.name, "investment_commitment_total": c, "investment_realized_total": r, "investment_realization_rate": round(rate, 2)})
    for company in company_repository.get_companies_by_authority(db, authority_id):
        pids = company_repository.project_ids_for_company(db, company.id)
        c, _ = analytics_repository.commitment_totals(db, pids)
        r, _ = analytics_repository.realized_investment_and_jobs(db, pids)
        rate = (r / c * 100) if c else 0.0
        by_company.append({"company_id": str(company.id), "company_name": company.name, "investment_commitment_total": c, "investment_realized_total": r, "investment_realization_rate": round(rate, 2)})
    sector_map = {}
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        if alloc:
            comp = db.query(Company).filter(Company.id == alloc.company_id).first()
            sector = comp.industry_type if comp else "unknown"
            if sector not in sector_map:
                sector_map[sector] = {"commitment": 0.0, "realized": 0.0}
            c, _ = analytics_repository.commitment_totals(db, [p.id])
            r, _ = analytics_repository.realized_investment_and_jobs(db, [p.id])
            sector_map[sector]["commitment"] += c
            sector_map[sector]["realized"] += r
    from app.models import Company
    for sector, v in sector_map.items():
        rate = (v["realized"] / v["commitment"] * 100) if v["commitment"] else 0.0
        by_sector.append({"sector": sector, "investment_commitment_total": v["commitment"], "investment_realized_total": v["realized"], "investment_realization_rate": round(rate, 2)})
    return {
        "investment_commitment_total": inv_comm_total,
        "investment_realized_total": inv_realized_total,
        "investment_realization_rate": round(inv_rate, 2),
        "by_park": by_park,
        "by_company": by_company,
        "by_sector": by_sector,
    }


# --- Phase 3: Employment impact analytics ---
def get_employment_impact(db: Session, authority_id: UUID) -> Dict[str, Any]:
    from app.models import Company, LandAllocation
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    _, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
    _, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
    job_rate = (jobs_created / jobs_comm * 100) if jobs_comm else 0.0
    by_park = []
    by_company = []
    by_sector = []
    for park in park_repository.get_parks_by_authority(db, authority_id):
        pids = park_repository.project_ids_for_park(db, park.id)
        _, jc = analytics_repository.commitment_totals(db, pids)
        _, jr = analytics_repository.realized_investment_and_jobs(db, pids)
        rate = (jr / jc * 100) if jc else 0.0
        by_park.append({"park_id": str(park.id), "park_name": park.name, "jobs_committed": jc, "jobs_created": jr, "job_realization_rate": round(rate, 2)})
    for company in company_repository.get_companies_by_authority(db, authority_id):
        pids = company_repository.project_ids_for_company(db, company.id)
        _, jc = analytics_repository.commitment_totals(db, pids)
        _, jr = analytics_repository.realized_investment_and_jobs(db, pids)
        rate = (jr / jc * 100) if jc else 0.0
        by_company.append({"company_id": str(company.id), "company_name": company.name, "jobs_committed": jc, "jobs_created": jr, "job_realization_rate": round(rate, 2)})
    sector_map = {}
    for p in projects:
        alloc = db.query(LandAllocation).filter(LandAllocation.id == p.allocation_id).first()
        if alloc:
            comp = db.query(Company).filter(Company.id == alloc.company_id).first()
            sector = comp.industry_type if comp else "unknown"
            if sector not in sector_map:
                sector_map[sector] = {"committed": 0, "created": 0}
            _, jc = analytics_repository.commitment_totals(db, [p.id])
            _, jr = analytics_repository.realized_investment_and_jobs(db, [p.id])
            sector_map[sector]["committed"] += jc
            sector_map[sector]["created"] += jr
    for sector, v in sector_map.items():
        rate = (v["created"] / v["committed"] * 100) if v["committed"] else 0.0
        by_sector.append({"sector": sector, "jobs_committed": v["committed"], "jobs_created": v["created"], "job_realization_rate": round(rate, 2)})
    return {
        "jobs_committed": jobs_comm,
        "jobs_created": jobs_created,
        "job_realization_rate": round(job_rate, 2),
        "by_park": by_park,
        "by_company": by_company,
        "by_sector": by_sector,
    }


# --- Phase 5: Executive summary ---
def get_executive_summary(db: Session, authority_id: UUID) -> Dict[str, Any]:
    projects, _ = get_by_authority(db, authority_id, limit=10000)
    project_ids = [p.id for p in projects]
    total = len(projects)
    active = sum(1 for p in projects if p.status == "active")
    delayed = risk_repository.count_delayed_projects(db, project_ids)
    inv_comm, jobs_comm = analytics_repository.commitment_totals(db, project_ids)
    inv_realized, jobs_created = analytics_repository.realized_investment_and_jobs(db, project_ids)
    high_risk_projects = 0
    for pid in project_ids:
        h = risk_repository.get_latest_risk_by_project(db, pid)
        if h and float(h.risk_score) >= 70:
            high_risk_projects += 1
    company_ranking = get_company_reliability_ranking(db, authority_id)
    high_risk_companies = sum(1 for c in company_ranking if c.get("delivery_reliability", 100) < 50)
    return {
        "total_projects": total,
        "active_projects": active,
        "delayed_projects": delayed,
        "total_investment_committed": inv_comm,
        "total_investment_realized": inv_realized,
        "jobs_committed": jobs_comm,
        "jobs_created": jobs_created,
        "high_risk_projects": high_risk_projects,
        "high_risk_companies": high_risk_companies,
    }


# --- Phase 4: Contractor risk network (in service layer; uses contractor graph) ---
def get_contractor_risk_network(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    from app.models import Contractor, project_contractors, LandAllocation, Project
    park_ids = [park.id for park in park_repository.get_parks_by_authority(db, authority_id)]
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id.in_(park_ids)).subquery()
    project_ids_in_authority = [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
    if not project_ids_in_authority:
        return []
    contractor_ids = set()
    for pid in project_ids_in_authority:
        links = db.query(project_contractors).filter(project_contractors.c.project_id == pid).all()
        for row in links:
            contractor_ids.add(row.contractor_id)
    result = []
    for cid in contractor_ids:
        contractor = db.query(Contractor).filter(Contractor.id == cid).first()
        if not contractor:
            continue
        linked = db.query(project_contractors).filter(project_contractors.c.contractor_id == cid).all()
        linked_pids = [r.project_id for r in linked]
        in_scope = [p for p in linked_pids if p in project_ids_in_authority]
        if not in_scope:
            continue
        delayed = risk_repository.count_delayed_projects(db, in_scope)
        scores = risk_repository.aggregate_latest_risk_scores(db, in_scope)
        avg_risk = sum(scores) / len(scores) if scores else 0.0
        high_risk_count = sum(1 for s in scores if s >= 70)
        risk_index = avg_risk * 0.5 + (delayed / len(in_scope) * 100 * 0.3) + (high_risk_count / max(len(in_scope), 1) * 100 * 0.2)
        risk_index = min(100.0, risk_index)
        result.append({
            "contractor_id": str(contractor.id),
            "contractor_name": contractor.name,
            "linked_projects": len(in_scope),
            "delayed_projects": delayed,
            "risk_index": round(risk_index, 2),
        })
    result.sort(key=lambda x: x["risk_index"], reverse=True)
    return result


def get_contractor_projects(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """Return for each contractor the list of project ids (for client-side risk scoring)."""
    from app.models import Contractor, project_contractors, LandAllocation, Project
    park_ids = [p.id for p in park_repository.get_parks_by_authority(db, authority_id)]
    alloc_ids = db.query(LandAllocation.id).filter(LandAllocation.park_id.in_(park_ids)).subquery()
    project_ids_in_authority = [r[0] for r in db.query(Project.id).filter(Project.allocation_id.in_(alloc_ids)).all()]
    if not project_ids_in_authority:
        return []
    contractor_ids = set()
    for pid in project_ids_in_authority:
        links = db.query(project_contractors).filter(project_contractors.c.project_id == pid).all()
        for row in links:
            contractor_ids.add(row.contractor_id)
    result = []
    for cid in contractor_ids:
        linked = db.query(project_contractors).filter(project_contractors.c.contractor_id == cid).all()
        linked_pids = [str(r.project_id) for r in linked if r.project_id in project_ids_in_authority]
        if not linked_pids:
            continue
        result.append({"contractor_id": str(cid), "project_ids": linked_pids})
    return result


# --- National industrial risk map (parks → states → national) ---
def get_national_risk_map(db: Session, authority_id: UUID) -> Dict[str, Any]:
    """Aggregate by state: total_projects, delayed_projects, avg_risk_score per state."""
    from app.models import LandAllocation, Project
    parks = park_repository.get_parks_by_authority(db, authority_id)
    state_agg: Dict[str, List[UUID]] = {}
    for park in parks:
        pids = park_repository.project_ids_for_park(db, park.id)
        state = park.state or "Unknown"
        if state not in state_agg:
            state_agg[state] = []
        state_agg[state].extend(pids)
    states = []
    for state, project_ids in state_agg.items():
        total = len(project_ids)
        delayed = risk_repository.count_delayed_projects(db, project_ids)
        scores = risk_repository.aggregate_latest_risk_scores(db, project_ids)
        avg_risk = round(sum(scores) / len(scores), 2) if scores else 0.0
        states.append({
            "state": state,
            "total_projects": total,
            "delayed_projects": delayed,
            "avg_risk_score": avg_risk,
        })
    states.sort(key=lambda x: x["state"])
    return {"states": states}
