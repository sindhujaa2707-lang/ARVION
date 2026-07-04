"""Risk service: project risk, history, trigger recalculation, risk analysis with drivers (V2)."""
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from app.models import Project, ProjectRiskHistory, Alert
from app.repositories.risk_repository import get_latest_risk_by_project, get_risk_history_for_project
from app.config import get_settings
import httpx

settings = get_settings()

# AI response metadata (Phase 7)
DEFAULT_MODEL_VERSION = "1.0"
DEFAULT_PREDICTION_CONFIDENCE = 0.85


def compute_project_risk(db: Session, project_id: UUID) -> Dict[str, Any]:
    """Call AI service and persist history. Returns risk_score, risk_level, reasons, and optional metadata."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return None
    risk_score = 25.0
    risk_level = "low"
    reasons: List[str] = []
    model_version = DEFAULT_MODEL_VERSION
    prediction_confidence = DEFAULT_PREDICTION_CONFIDENCE
    prediction_timestamp = datetime.utcnow().isoformat()
    try:
        with httpx.Client() as client:
            r = client.get(f"{settings.AI_SERVICE_URL}/risk/{project_id}", timeout=10.0)
            if r.status_code == 200:
                data = r.json()
                risk_score = float(data.get("risk_score", 0))
                risk_level = data.get("risk_level", "low")
                reasons = data.get("reasons", [])
                model_version = data.get("model_version", DEFAULT_MODEL_VERSION)
                prediction_confidence = float(data.get("prediction_confidence", DEFAULT_PREDICTION_CONFIDENCE))
    except Exception:
        from app.models import Alert
        alerts = db.query(Alert).filter(Alert.project_id == project_id).all()
        reasons = [a.reason for a in alerts if a.reason]
        high = sum(1 for a in alerts if a.risk_level == "high")
        med = sum(1 for a in alerts if a.risk_level == "medium")
        if high > 0:
            risk_score, risk_level = 75.0, "high"
        elif med > 0:
            risk_score, risk_level = 50.0, "medium"
    history = ProjectRiskHistory(project_id=project_id, risk_score=risk_score, risk_level=risk_level)
    db.add(history)
    db.commit()
    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "reasons": reasons[:5],
        "model_version": model_version,
        "prediction_confidence": prediction_confidence,
        "prediction_timestamp": prediction_timestamp,
    }


def get_risk_trend(db: Session, project_id: UUID) -> Dict[str, Any]:
    """Risk history, moving averages, trend direction, change rate."""
    history = get_risk_history_for_project(db, project_id)
    risk_history = [
        {"calculated_at": h.calculated_at.isoformat(), "risk_score": float(h.risk_score), "risk_level": h.risk_level}
        for h in history
    ]
    moving_7d = []
    moving_30d = []
    for i, h in enumerate(history):
        at = h.calculated_at
        score = float(h.risk_score)
        window_7 = [float(x.risk_score) for x in history if (at - x.calculated_at).days <= 7 and x.calculated_at <= at]
        window_30 = [float(x.risk_score) for x in history if (at - x.calculated_at).days <= 30 and x.calculated_at <= at]
        avg_7 = sum(window_7) / len(window_7) if window_7 else score
        avg_30 = sum(window_30) / len(window_30) if window_30 else score
        date_str = at.date().isoformat()
        moving_7d.append({"date": date_str, "value": round(avg_7, 2)})
        moving_30d.append({"date": date_str, "value": round(avg_30, 2)})
    trend_direction = "stable"
    risk_change_rate = 0.0
    if len(history) >= 2:
        first_score = float(history[0].risk_score)
        last_score = float(history[-1].risk_score)
        days = (history[-1].calculated_at - history[0].calculated_at).days or 1
        risk_change_rate = round((last_score - first_score) / days, 4)
        if risk_change_rate > 0.5:
            trend_direction = "worsening"
        elif risk_change_rate < -0.5:
            trend_direction = "improving"
    return {
        "risk_history": risk_history,
        "moving_average_7d": moving_7d,
        "moving_average_30d": moving_30d,
        "trend_direction": trend_direction,
        "risk_change_rate": risk_change_rate,
    }


def compute_risk_analysis(db: Session, project_id: UUID) -> Optional[Dict[str, Any]]:
    """
    Root cause risk analysis with drivers (Arvion V2).
    Returns risk_score, confidence, drivers (milestone_delay, contractor_delay, investment_gap, permit_delay),
    recommended_mitigation.
    """
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return None
    result = compute_project_risk(db, project_id)
    if not result:
        return None
    risk_score = result["risk_score"]
    confidence = float(result.get("prediction_confidence", 0.85))

    # Driver inputs from project intelligence and alerts
    try:
        from app.intelligence.project_intelligence import (
            _milestone_delay_days,
            _investment_progress_pct,
            _employment_progress_pct,
        )
        milestone_delay_days = _milestone_delay_days(db, project_id)
        inv_pct = _investment_progress_pct(db, project_id)
        job_pct = _employment_progress_pct(db, project_id)
    except Exception:
        milestone_delay_days = 0.0
        inv_pct = 100.0
        job_pct = 100.0

    alerts = db.query(Alert).filter(Alert.project_id == project_id).all()
    alert_types = [a.alert_type or "" for a in alerts]
    contractor_delay = 0.3 if any("contractor" in t for t in alert_types) else 0.0
    permit_delay = 0.2 if any("permit" in t for t in alert_types) else 0.0

    # Weights: higher = more contribution to risk
    milestone_delay = min(1.0, milestone_delay_days / 90.0) if milestone_delay_days else 0.0
    investment_gap = (100.0 - inv_pct) / 100.0 if inv_pct < 100 else 0.0
    job_gap = (100.0 - job_pct) / 100.0 if job_pct < 100 else 0.0

    raw = {
        "milestone_delay": round(milestone_delay, 2),
        "contractor_delay": round(contractor_delay, 2),
        "investment_gap": round(investment_gap, 2),
        "job_creation_gap": round(job_gap, 2),
        "permit_delay": round(permit_delay, 2),
    }
    total = sum(raw.values()) or 1.0
    drivers = {k: round(v / total, 2) for k, v in raw.items()}

    # Recommended mitigation from top driver
    top = max(drivers.items(), key=lambda x: x[1])
    mitigation_map = {
        "milestone_delay": "Expedite delayed milestones; consider revised timeline.",
        "contractor_delay": "Review contractor performance; escalate if needed.",
        "investment_gap": "Monitor investment drawdown; schedule review.",
        "job_creation_gap": "Track hiring against commitment; support employment targets.",
        "permit_delay": "Follow up on pending permits and clearances.",
    }
    recommended_mitigation = mitigation_map.get(top[0], "Monitor project and review commitments.")

    return {
        "project_id": project_id,
        "risk_score": risk_score,
        "confidence": confidence,
        "drivers": drivers,
        "recommended_mitigation": recommended_mitigation,
    }
