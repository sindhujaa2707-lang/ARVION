"""
Arvion Project Intelligence Engine.

Delay prediction and inspection recommendations based on:
milestone delays, investment progress, employment progress, reporting frequency, industry type.
"""
from datetime import date, datetime, timedelta
from typing import Optional
from uuid import UUID
from dataclasses import dataclass
from sqlalchemy.orm import Session

from app.models import (
    Project,
    ProjectCommitment,
    ProjectUpdate,
    Milestone,
    LandAllocation,
    Company,
)


@dataclass
class DelayPredictionResult:
    delay_probability: float  # 0-100
    predicted_completion_date: Optional[date]
    risk_level: str  # low, medium, high


@dataclass
class InspectionRecommendation:
    recommendation: str  # "Inspection Recommended" or "No inspection required"
    reason: Optional[str] = None


def _get_industry_type(db: Session, project_id: UUID) -> str:
    """Resolve industry type from project -> allocation -> company."""
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj or not proj.allocation_id:
        return "unknown"
    alloc = db.query(LandAllocation).filter(LandAllocation.id == proj.allocation_id).first()
    if not alloc:
        return "unknown"
    company = db.query(Company).filter(Company.id == alloc.company_id).first()
    return company.industry_type if company else "unknown"


def _milestone_delay_days(db: Session, project_id: UUID) -> float:
    """Aggregate milestone delay: max days overdue for incomplete milestones."""
    today = date.today()
    milestones = db.query(Milestone).filter(
        Milestone.project_id == project_id,
        Milestone.planned_date.isnot(None),
        Milestone.actual_date.is_(None),
    ).all()
    if not milestones:
        return 0.0
    max_delay = 0
    for m in milestones:
        if m.planned_date and m.planned_date < today:
            d = (today - m.planned_date).days
            max_delay = max(max_delay, d)
    return float(max_delay)


def _investment_progress_pct(db: Session, project_id: UUID) -> float:
    """Investment realized / committed as percentage (0-100)."""
    comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == project_id).first()
    if not comm or not comm.investment_committed:
        return 100.0
    latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(
        ProjectUpdate.update_date.desc()
    ).first()
    spent = float(latest.investment_spent) if latest and latest.investment_spent else 0.0
    committed = float(comm.investment_committed)
    return min(100.0, (spent / committed) * 100) if committed else 100.0


def _employment_progress_pct(db: Session, project_id: UUID) -> float:
    """Employment created / committed as percentage (0-100)."""
    comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == project_id).first()
    if not comm or not comm.jobs_committed:
        return 100.0
    latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(
        ProjectUpdate.update_date.desc()
    ).first()
    hired = int(latest.employees_hired) if latest and latest.employees_hired else 0
    committed = comm.jobs_committed
    return min(100.0, (hired / committed) * 100) if committed else 100.0


def _reporting_frequency_score(db: Session, project_id: UUID) -> float:
    """Score 0-100: higher = more frequent updates in last 90 days."""
    since = datetime.utcnow() - timedelta(days=90)
    count = db.query(ProjectUpdate).filter(
        ProjectUpdate.project_id == project_id,
        ProjectUpdate.update_date >= since,
    ).count()
    # 4+ updates in 90 days = 100, 0 = 0
    return min(100.0, count * 25.0)


def predict_project_delay(db: Session, project_id: UUID) -> DelayPredictionResult:
    """
    Predict delay probability and completion date using:
    milestone delays, investment progress, employment progress, reporting frequency, industry type.
    """
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return DelayPredictionResult(
            delay_probability=0.0,
            predicted_completion_date=None,
            risk_level="low",
        )

    milestone_delay_days = _milestone_delay_days(db, project_id)
    investment_pct = _investment_progress_pct(db, project_id)
    employment_pct = _employment_progress_pct(db, project_id)
    reporting_score = _reporting_frequency_score(db, project_id)
    industry_type = _get_industry_type(db, project_id)

    # Delay probability: weighted combination
    # - Milestone delay: each 30 days ≈ +15% probability (cap 50%)
    # - Low investment progress: (100 - investment_pct) * 0.3 (cap 30%)
    # - Low employment progress: (100 - employment_pct) * 0.2 (cap 20%)
    # - Low reporting: (100 - reporting_score) * 0.1 (cap 10%)
    prob = 0.0
    prob += min(50.0, (milestone_delay_days / 30.0) * 15.0)
    prob += min(30.0, (100.0 - investment_pct) * 0.3)
    prob += min(20.0, (100.0 - employment_pct) * 0.2)
    prob += min(10.0, (100.0 - reporting_score) * 0.1)
    # Industry factor: some industries historically delay more (simplified)
    if industry_type and industry_type.lower() in ("manufacturing", "heavy_industry", "infrastructure"):
        prob += 5.0
    delay_probability = min(100.0, round(prob, 2))

    # Predicted completion: use commitment production_start_date and adjust by delay probability
    comm = project.commitment
    base_date = None
    if comm and comm.production_start_date:
        base_date = comm.production_start_date
    elif comm and comm.construction_completion_date:
        base_date = comm.construction_completion_date
    if base_date:
        # Push out by delay_probability% of remaining time from today
        if base_date > date.today():
            days_remaining = (base_date - date.today()).days
            slip_days = int(days_remaining * (delay_probability / 100.0))
            predicted_completion_date = base_date + timedelta(days=slip_days)
        else:
            predicted_completion_date = base_date
    else:
        predicted_completion_date = date.today() + timedelta(days=365)

    # Risk level from delay probability
    if delay_probability >= 70:
        risk_level = "high"
    elif delay_probability >= 40:
        risk_level = "medium"
    else:
        risk_level = "low"

    return DelayPredictionResult(
        delay_probability=delay_probability,
        predicted_completion_date=predicted_completion_date,
        risk_level=risk_level,
    )


def recommend_inspection(db: Session, project_id: UUID) -> InspectionRecommendation:
    """
    Recommend inspection if:
    - delay_probability > 70%
    - OR milestone delay > 60 days
    - OR investment progress < 40%
    """
    prediction = predict_project_delay(db, project_id)
    milestone_delay_days = _milestone_delay_days(db, project_id)
    investment_pct = _investment_progress_pct(db, project_id)

    reasons = []
    if prediction.delay_probability > 70:
        reasons.append(f"Delay probability {prediction.delay_probability:.0f}%")
    if milestone_delay_days > 60:
        reasons.append(f"Milestone delay {int(milestone_delay_days)} days")
    if investment_pct < 40:
        reasons.append(f"Investment progress {investment_pct:.0f}%")

    if reasons:
        return InspectionRecommendation(
            recommendation="Inspection Recommended",
            reason="; ".join(reasons),
        )
    return InspectionRecommendation(
        recommendation="No inspection required",
        reason=None,
    )


# --- Timeline simulation and reporting anomaly ---

@dataclass
class TimelineSimulationResult:
    predicted_completion_current: Optional[date]
    predicted_completion_if_investment_improves: Optional[date]
    predicted_completion_if_milestones_on_schedule: Optional[date]


def _prediction_with_overrides(
    db: Session,
    project_id: UUID,
    investment_pct_override: Optional[float] = None,
    milestone_delay_override: Optional[float] = None,
) -> tuple[Optional[date], float]:
    """Compute (predicted_completion_date, delay_probability) with optional overrides."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return None, 0.0
    comm = project.commitment
    base_date = None
    if comm and comm.production_start_date:
        base_date = comm.production_start_date
    elif comm and comm.construction_completion_date:
        base_date = comm.construction_completion_date
    if not base_date:
        return date.today() + timedelta(days=365), 0.0

    investment_pct = investment_pct_override if investment_pct_override is not None else _investment_progress_pct(db, project_id)
    milestone_delay_days = milestone_delay_override if milestone_delay_override is not None else _milestone_delay_days(db, project_id)
    reporting_score = _reporting_frequency_score(db, project_id)
    employment_pct = _employment_progress_pct(db, project_id)
    industry_type = _get_industry_type(db, project_id)

    prob = 0.0
    prob += min(50.0, (milestone_delay_days / 30.0) * 15.0)
    prob += min(30.0, (100.0 - investment_pct) * 0.3)
    prob += min(20.0, (100.0 - employment_pct) * 0.2)
    prob += min(10.0, (100.0 - reporting_score) * 0.1)
    if industry_type and industry_type.lower() in ("manufacturing", "heavy_industry", "infrastructure"):
        prob += 5.0
    delay_probability = min(100.0, round(prob, 2))

    if base_date > date.today():
        days_remaining = (base_date - date.today()).days
        slip_days = int(days_remaining * (delay_probability / 100.0))
        return base_date + timedelta(days=slip_days), delay_probability
    return base_date, delay_probability


def _predicted_completion_with_overrides(
    db: Session,
    project_id: UUID,
    investment_pct_override: Optional[float] = None,
    milestone_delay_override: Optional[float] = None,
) -> Optional[date]:
    date_val, _ = _prediction_with_overrides(db, project_id, investment_pct_override, milestone_delay_override)
    return date_val


def get_timeline_simulation(db: Session, project_id: UUID) -> TimelineSimulationResult:
    """Current prediction, and hypotheticals: if investment improves (80%), if milestones on schedule (0 delay)."""
    current = predict_project_delay(db, project_id)
    pred_current = current.predicted_completion_date
    pred_if_investment = _predicted_completion_with_overrides(db, project_id, investment_pct_override=80.0)
    pred_if_milestones = _predicted_completion_with_overrides(db, project_id, milestone_delay_override=0.0)
    return TimelineSimulationResult(
        predicted_completion_current=pred_current,
        predicted_completion_if_investment_improves=pred_if_investment,
        predicted_completion_if_milestones_on_schedule=pred_if_milestones,
    )


ANOMALY_SEVERITY_LOW = "LOW"
ANOMALY_SEVERITY_MEDIUM = "MEDIUM"
ANOMALY_SEVERITY_HIGH = "HIGH"


@dataclass
class AnomalyFlag:
    flag: str
    severity: str  # LOW, MEDIUM, HIGH


@dataclass
class ReportingAnomalyResult:
    has_anomaly: bool
    flags: list  # list of AnomalyFlag


def detect_reporting_anomaly(db: Session, project_id: UUID) -> ReportingAnomalyResult:
    """
    Flag if: investment progress inconsistent with construction progress;
    employment numbers unrealistic; reporting frequency irregular.
    Returns flags with severity: LOW, MEDIUM, HIGH.
    """
    flags: list = []
    comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == project_id).first()
    updates = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(
        ProjectUpdate.update_date.desc()
    ).limit(10).all()
    if not updates:
        return ReportingAnomalyResult(has_anomaly=False, flags=[])

    latest = updates[0]
    inv_pct = _investment_progress_pct(db, project_id)
    construction_pct = float(latest.construction_progress_percent or 0)
    if comm and comm.investment_committed:
        if construction_pct > 50 and inv_pct < 20:
            flags.append(AnomalyFlag("investment_progress_inconsistent_with_construction", ANOMALY_SEVERITY_HIGH))
        if construction_pct < 20 and inv_pct > 60:
            flags.append(AnomalyFlag("construction_progress_low_versus_investment_spent", ANOMALY_SEVERITY_MEDIUM))

    jobs_committed = comm.jobs_committed if comm else 0
    employees_hired = latest.employees_hired or 0
    if jobs_committed > 0 and employees_hired > jobs_committed * 1.2:
        flags.append(AnomalyFlag("employment_numbers_exceed_commitment", ANOMALY_SEVERITY_MEDIUM))
    if len(updates) >= 2:
        prev = updates[1]
        jump = (latest.employees_hired or 0) - (prev.employees_hired or 0)
        if jobs_committed > 0 and jump > jobs_committed * 0.5:
            flags.append(AnomalyFlag("employment_sudden_large_increase", ANOMALY_SEVERITY_MEDIUM))

    for i in range(len(updates) - 1):
        try:
            delta = updates[i].update_date - updates[i + 1].update_date
            gap = getattr(delta, "days", 0) or 0
        except Exception:
            gap = 0
        if gap > 60:
            flags.append(AnomalyFlag("reporting_frequency_irregular", ANOMALY_SEVERITY_LOW))
            break

    return ReportingAnomalyResult(has_anomaly=len(flags) > 0, flags=flags)
