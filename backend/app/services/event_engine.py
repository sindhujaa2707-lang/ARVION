"""
Event Intelligence Engine (Arvion V2).
Events: milestone_missed, investment_delay, job_creation_gap, contractor_delay, permit_delay.
Triggers: risk recalculation, alerts, notifications, AI insights refresh.
"""
from uuid import UUID
from typing import Any, Dict, Optional


def trigger_event(event_type: str, payload: Dict[str, Any]) -> None:
    """
    Dispatch a domain event. Triggers risk recalculation, alert generation, and cache invalidation.
    event_type: milestone_missed | investment_delay | job_creation_gap | contractor_delay | permit_delay
    payload: { "project_id": uuid?, "authority_id": uuid?, "contractor_id": uuid?, ... }
    """
    project_id = payload.get("project_id")
    authority_id = payload.get("authority_id")
    if project_id:
        recalculate_risk(project_id)
    if authority_id:
        _invalidate_intelligence_cache(authority_id)
    contractor_id = payload.get("contractor_id")
    if contractor_id:
        propagate_contractor_risk(contractor_id)
    if project_id and event_type in (
        "milestone_missed",
        "investment_delay",
        "job_creation_gap",
        "contractor_delay",
        "permit_delay",
    ):
        generate_alert(project_id, event_type, payload.get("reason"))


def recalculate_risk(project_id: UUID) -> None:
    """Enqueue risk recalculation for a project (event-driven)."""
    from app.services.risk_events import trigger_risk_recalculation
    trigger_risk_recalculation(project_id)


def propagate_contractor_risk(contractor_id: UUID) -> None:
    """Invalidate contractor-related intelligence cache so next request recomputes contractor risk."""
    try:
        from app.core.cache import cache_delete, intelligence_cache_key
        cache_delete(intelligence_cache_key("contractor-risk-network", str(contractor_id)))
        cache_delete(intelligence_cache_key("contractor-risk-propagation", ""))
    except Exception:
        pass


def generate_alert(project_id: UUID, alert_type: str, reason: Optional[str] = None) -> None:
    """Ensure an early-warning-style alert exists; enqueue authority-wide scan to create/update alerts."""
    from app.services.risk_events import trigger_early_warning_evaluation
    from app.database import SessionLocal
    from app.models import Project
    db = SessionLocal()
    try:
        p = db.query(Project).filter(Project.id == project_id).first()
        if p and p.authority_id:
            trigger_early_warning_evaluation(p.authority_id)
    finally:
        db.close()
    if reason:
        pass  # Early warning scan will create alerts; optional: direct Alert insert here


def _invalidate_intelligence_cache(authority_id: UUID) -> None:
    """Invalidate intelligence caches for the authority."""
    from app.services.risk_events import trigger_analytics_refresh
    trigger_analytics_refresh(authority_id)
