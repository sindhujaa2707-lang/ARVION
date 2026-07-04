"""Celery tasks: risk recalculation, alert generation, monthly reports."""
from datetime import date
import httpx

from app.celery_app import app
from app.config import get_settings
from app.database import SessionLocal
from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    Milestone,
    Alert,
    ProjectRiskHistory,
    Notification,
)
from app.services.notification_service import (
    notify_milestone_delay,
    notify_investment_below_threshold,
    notify_employment_gap,
)

settings = get_settings()

# Thresholds for notifications
INV_THRESHOLD_PCT = 50.0
EMPLOYMENT_GAP_MIN = 10


@app.task
def early_warning_scan_task(authority_id: str = None):
    """Daily scan: create early warning alerts. If authority_id given, scan that authority; else scan all."""
    from app.models import Authority
    from app.services.early_warning_service import scan_projects_for_risk
    db = SessionLocal()
    try:
        if authority_id:
            from uuid import UUID
            scan_projects_for_risk(db, UUID(authority_id))
        else:
            for auth in db.query(Authority).all():
                try:
                    scan_projects_for_risk(db, auth.id)
                except Exception:
                    pass
    except Exception:
        pass
    finally:
        db.close()


@app.task
def risk_recalculation_task(project_id: str):
    """Event-driven: recalculate risk for a single project (e.g. after milestone/update/inspection)."""
    from uuid import UUID
    db = SessionLocal()
    try:
        pid = UUID(project_id)
        p = db.query(Project).filter(Project.id == pid).first()
        if not p:
            return
        with httpx.Client() as client:
            r = client.get(f"{settings.AI_SERVICE_URL}/risk/{pid}", timeout=10.0)
            if r.status_code == 200:
                data = r.json()
                score = float(data.get("risk_score", 0))
                level = data.get("risk_level", "low")
                hist = ProjectRiskHistory(project_id=pid, risk_score=score, risk_level=level)
                db.add(hist)
        db.commit()
    except Exception:
        pass
    finally:
        db.close()


@app.task
def daily_risk_recompute():
    """Scheduled daily: recompute risk for all active projects and record metric."""
    recalculate_risk_all()
    try:
        from app.core.observability import inc_risk_recomputations_total
        inc_risk_recomputations_total(1)
    except Exception:
        pass


@app.task
def daily_delay_prediction_training():
    """Scheduled daily: train and persist ML delay prediction model per authority."""
    from app.models import Authority
    from app.services.delay_prediction_service import train_and_persist_model
    db = SessionLocal()
    try:
        for auth in db.query(Authority).all():
            try:
                train_and_persist_model(db, auth.id)
            except Exception:
                pass
    finally:
        db.close()


@app.task
def recalculate_risk_all():
    """Recalculate risk for all active projects and store history."""
    db = SessionLocal()
    try:
        projects = db.query(Project).filter(Project.status == "active").all()
        for p in projects:
            try:
                with httpx.Client() as client:
                    r = client.get(f"{settings.AI_SERVICE_URL}/risk/{p.id}", timeout=10.0)
                    if r.status_code == 200:
                        data = r.json()
                        score = float(data.get("risk_score", 0))
                        level = data.get("risk_level", "low")
                        hist = ProjectRiskHistory(project_id=p.id, risk_score=score, risk_level=level)
                        db.add(hist)
            except Exception:
                pass
        db.commit()
    finally:
        db.close()


@app.task
def generate_alerts():
    """Generate alerts and notifications for milestone delay, investment below threshold, employment gap."""
    db = SessionLocal()
    try:
        today = date.today()
        projects = db.query(Project).filter(Project.status == "active").all()
        for p in projects:
            authority_id = p.authority_id
            # Milestone delay: planned_date < today, no actual_date
            for m in p.milestones:
                if m.planned_date and not m.actual_date and m.planned_date < today and m.status != "completed":
                    existing = db.query(Alert).filter(
                        Alert.project_id == p.id,
                        Alert.alert_type == "milestone_delayed",
                        Alert.reason.ilike(f"%{m.milestone_name}%"),
                    ).first()
                    if not existing:
                        alert = Alert(
                            project_id=p.id,
                            alert_type="milestone_delayed",
                            risk_level="medium",
                            reason=f"Milestone delayed: {m.milestone_name} (planned {m.planned_date})",
                        )
                        db.add(alert)
                        notify_milestone_delay(db, authority_id, p.id, m.milestone_name)

            # Investment below threshold
            comm = p.commitment
            if comm:
                latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == p.id).order_by(ProjectUpdate.update_date.desc()).first()
                inv_committed = float(comm.investment_committed)
                inv_spent = float(latest.investment_spent) if latest and latest.investment_spent else 0
                if inv_committed > 0:
                    pct = (inv_spent / inv_committed) * 100
                    if pct < INV_THRESHOLD_PCT:
                        existing = db.query(Alert).filter(
                            Alert.project_id == p.id,
                            Alert.alert_type == "investment_low",
                        ).first()
                        if not existing:
                            db.add(Alert(project_id=p.id, alert_type="investment_low", risk_level="medium", reason=f"Investment progress at {pct:.0f}%"))
                            notify_investment_below_threshold(db, authority_id, p.id, pct)

                # Employment gap
                jobs_committed = comm.jobs_committed or 0
                jobs_hired = latest.employees_hired if latest else 0
                if jobs_committed > 0 and (jobs_committed - jobs_hired) >= EMPLOYMENT_GAP_MIN:
                    existing = db.query(Alert).filter(
                        Alert.project_id == p.id,
                        Alert.alert_type == "hiring_gap",
                    ).first()
                    if not existing:
                        gap = jobs_committed - jobs_hired
                        db.add(Alert(project_id=p.id, alert_type="hiring_gap", risk_level="medium", reason=f"Employment gap: {gap} jobs short"))
                        notify_employment_gap(db, authority_id, p.id, gap)
        db.commit()
    finally:
        db.close()


@app.task
def generate_monthly_reports():
    """Generate monthly report data (e.g. store or send). Placeholder: just ensure report endpoints have data."""
    db = SessionLocal()
    try:
        # Could write to a reports table or send emails; for now no-op beyond what API already does
        db.commit()
    finally:
        db.close()
