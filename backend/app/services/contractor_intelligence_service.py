"""
Contractor risk propagation: projects per contractor, delayed count, average risk, contractor_risk_index (0-100).
"""
from uuid import UUID
from typing import List, Dict, Any
from sqlalchemy.orm import Session

from app.repositories import park_repository, risk_repository
from app.models import LandAllocation, Project, Contractor, project_contractors


def get_contractor_risk_propagation(db: Session, authority_id: UUID) -> List[Dict[str, Any]]:
    """
    For each contractor linked to authority projects, compute:
    projects_per_contractor, delayed_projects, average_risk_score, contractor_risk_index (0-100).
    """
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
        contractor = db.query(Contractor).filter(Contractor.id == cid).first()
        if not contractor:
            continue
        linked = db.query(project_contractors).filter(project_contractors.c.contractor_id == cid).all()
        linked_pids = [r.project_id for r in linked]
        in_scope = [p for p in linked_pids if p in project_ids_in_authority]
        if not in_scope:
            continue
        projects_per_contractor = len(in_scope)
        delayed_projects = risk_repository.count_delayed_projects(db, in_scope)
        scores = risk_repository.aggregate_latest_risk_scores(db, in_scope)
        average_risk_score = round(sum(scores) / len(scores), 2) if scores else 0.0
        # contractor_risk_index 0-100: blend of avg risk, delay ratio, and high-risk share
        delay_ratio = (delayed_projects / projects_per_contractor) * 100 if projects_per_contractor else 0
        high_risk_share = (sum(1 for s in scores if s >= 70) / len(scores) * 100) if scores else 0
        contractor_risk_index = min(100.0, average_risk_score * 0.5 + delay_ratio * 0.3 + high_risk_share * 0.2)
        contractor_risk_index = round(contractor_risk_index, 2)
        result.append({
            "contractor_id": str(contractor.id),
            "contractor_name": contractor.name,
            "projects_per_contractor": projects_per_contractor,
            "delayed_projects": delayed_projects,
            "average_risk_score": average_risk_score,
            "contractor_risk_index": contractor_risk_index,
        })
    result.sort(key=lambda x: x["contractor_risk_index"], reverse=True)
    return result
