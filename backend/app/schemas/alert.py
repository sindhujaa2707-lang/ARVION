"""Alert and dashboard schemas."""
from datetime import datetime
from typing import Optional, List  # noqa: F401
from uuid import UUID
from pydantic import BaseModel


class AlertBase(BaseModel):
    alert_type: str
    risk_level: str
    reason: Optional[str] = None


class AlertResponse(AlertBase):
    id: UUID
    project_id: UUID
    is_acknowledged: str = "false"
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class DashboardSummary(BaseModel):
    total_projects: int
    projects_on_track: int
    delayed_projects: int
    high_risk_projects: int
    investment_committed: float
    investment_realized: float
    jobs_promised: int
    jobs_created: int


class RiskScoreResponse(BaseModel):
    project_id: UUID
    risk_score: float  # 0-100
    risk_level: str  # low, medium, high
    reasons: List[str] = []
    # AI model versioning (Phase 7)
    model_version: Optional[str] = None
    prediction_confidence: Optional[float] = None
    prediction_timestamp: Optional[str] = None


class RiskAnalysisResponse(BaseModel):
    """Root cause risk analysis with drivers (Arvion V2)."""
    project_id: UUID
    risk_score: float
    confidence: float  # 0-1
    drivers: dict  # e.g. milestone_delay, contractor_delay, investment_gap, permit_delay (weights 0-1)
    recommended_mitigation: Optional[str] = None
