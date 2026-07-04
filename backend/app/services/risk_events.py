"""Emit risk recalculation, early warning, and analytics refresh events (Phase 6/7)."""
from uuid import UUID


def trigger_risk_recalculation(project_id: UUID) -> None:
    """Enqueue Celery task to recalculate project risk. Fire-and-forget."""
    try:
        from app.tasks import risk_recalculation_task
        risk_recalculation_task.delay(str(project_id))
    except Exception:
        pass  # Celery unavailable: skip


def trigger_early_warning_evaluation(authority_id: UUID) -> None:
    """Enqueue early warning scan for this authority (Phase 7)."""
    try:
        from app.tasks import early_warning_scan_task
        early_warning_scan_task.delay(str(authority_id))
    except Exception:
        pass


def trigger_analytics_refresh(authority_id: UUID) -> None:
    """Invalidate intelligence cache for authority so next request recomputes (Phase 7)."""
    try:
        from app.core.cache import cache_delete, intelligence_cache_key
        for prefix in (
            "dashboard-intelligence", "risk-radar", "state-risk-heatmap",
            "company-reliability-ranking", "park-health-ranking", "executive-summary",
            "investment-realization", "employment-impact", "contractor-risk-network", "insights",
        ):
            cache_delete(intelligence_cache_key(prefix, str(authority_id)))
    except Exception:
        pass
