"""Analytics and forecast response schemas."""
from datetime import date, datetime
from typing import Optional, List, Dict, Any
from uuid import UUID
from pydantic import BaseModel


class InvestmentUtilizationResponse(BaseModel):
    investment_committed: float
    investment_realized: float
    utilization_percentage: float


class ProjectForecastResponse(BaseModel):
    project_id: UUID
    predicted_completion_date: Optional[date]
    delay_probability: float
    risk_level: str
    inspection_recommendation: Optional[str] = None


class AuthorityAnalyticsResponse(BaseModel):
    projects_by_industry: Dict[str, int]
    investment_by_park: Dict[str, float]
    jobs_created: int
    risk_distribution: Dict[str, int]


class TimelineSimulationResponse(BaseModel):
    predicted_completion_current: Optional[date]
    predicted_completion_if_investment_improves: Optional[date]
    predicted_completion_if_milestones_on_schedule: Optional[date]


class RiskHistoryEntry(BaseModel):
    calculated_at: datetime
    risk_score: float
    risk_level: str


class MovingAverageEntry(BaseModel):
    date: str  # iso date
    value: float


class RiskTrendResponse(BaseModel):
    risk_history: List[RiskHistoryEntry]
    moving_average_7d: List[MovingAverageEntry]
    moving_average_30d: List[MovingAverageEntry]
    trend_direction: str
    risk_change_rate: float


class AnomalyFlagWithSeverity(BaseModel):
    flag: str
    severity: str  # LOW, MEDIUM, HIGH


class ReportingAnomalyResponse(BaseModel):
    has_anomaly: bool
    flags: List[AnomalyFlagWithSeverity]


class ReviewSummaryResponse(BaseModel):
    total_projects: int
    projects_on_track: int
    projects_delayed: int
    high_risk_projects: int
    investment_committed: float
    investment_realized: float
    jobs_promised: int
    jobs_created: int


# --- Authority Intelligence Dashboard ---
class InvestmentUtilizationSummary(BaseModel):
    investment_committed: float
    investment_realized: float
    utilization_percentage: float


class JobsRealizationSummary(BaseModel):
    jobs_promised: int
    jobs_created: int
    realization_percentage: float


class InspectionRecommendationItem(BaseModel):
    project_id: str
    project_name: Optional[str] = None
    recommendation: str
    reason: Optional[str] = None


class DelayedMilestoneItem(BaseModel):
    project_id: str
    project_name: Optional[str] = None
    milestone_name: str
    planned_date: Optional[date] = None
    days_delayed: int


class IntelligenceDashboardResponse(BaseModel):
    risk_distribution: Dict[str, int]
    investment_utilization: InvestmentUtilizationSummary
    jobs_realization: JobsRealizationSummary
    inspection_recommendations: List[InspectionRecommendationItem]
    delayed_milestones: List[DelayedMilestoneItem]


# --- Company / Park intelligence & risk radar ---
class CompanyIntelligenceResponse(BaseModel):
    total_projects: int
    delayed_projects: int
    average_risk_score: float
    investment_commitment: float
    jobs_commitment: int
    risk_profile: str  # e.g. low, medium, high


class ParkIntelligenceResponse(BaseModel):
    total_projects: int
    delayed_projects: int
    average_risk_score: float
    investment_utilization: float  # percentage
    jobs_created: int


class CompanyRiskProfileResponse(BaseModel):
    company_id: str
    company_name: str
    reliability_score: float  # 0-100
    delayed_project_count: int
    investment_realization_rate: float  # percentage


class ParkHealthScoreResponse(BaseModel):
    park_id: str
    park_name: str
    health_score: float  # 0-100
    delayed_project_ratio: float
    total_investment_realized: float
    job_creation_performance: float  # percentage of committed


class RiskRadarResponse(BaseModel):
    milestone_compliance_score: float  # 0-100
    investment_pace_score: float
    employment_generation_score: float
    reporting_discipline_score: float
    inspection_outcomes_score: float


# --- State risk heatmap ---
class ParkRiskHeatmapItem(BaseModel):
    park_id: str
    park_name: str
    total_projects: int
    delayed_projects: int
    avg_risk_score: float
    risk_ratio: float


class ParkRiskHeatmapResponse(BaseModel):
    parks: List[ParkRiskHeatmapItem]


# --- Company reliability ranking ---
class CompanyReliabilityItem(BaseModel):
    company_id: str
    company_name: str
    delivery_reliability: float
    average_delay_days: int
    projects_total: int
    projects_delayed: int
    investment_realization_rate: float
    jobs_realization_rate: float
    inspection_flags: int


class CompanyReliabilityRankingResponse(BaseModel):
    companies: List[CompanyReliabilityItem]


# --- Park health ranking ---
class ParkHealthRankingItem(BaseModel):
    park_id: str
    park_name: str
    health_score: float
    project_completion_rate: float
    average_project_delay: int
    investment_realization_rate: float
    job_creation_rate: float
    inspection_violations: int


class ParkHealthRankingResponse(BaseModel):
    parks: List[ParkHealthRankingItem]


# --- Executive dashboard ---
class TopRiskProjectItem(BaseModel):
    project_id: str
    project_name: Optional[str] = None
    risk_score: float
    status: str


class TopRiskCompanyItem(BaseModel):
    company_id: str
    company_name: str
    delivery_reliability: float
    projects_total: int
    projects_delayed: int


class TopPerformingParkItem(BaseModel):
    park_id: str
    park_name: str
    health_score: float
    project_completion_rate: float


# --- AI model versioning (Phase 7) ---
class AIMetadata(BaseModel):
    model_version: str = "1.0"
    prediction_confidence: float = 0.85
    prediction_timestamp: Optional[str] = None


# --- Early warning alerts (Phase 1) ---
class EarlyWarningAlertItem(BaseModel):
    id: str
    authority_id: str
    project_id: Optional[str] = None
    company_id: Optional[str] = None
    park_id: Optional[str] = None
    alert_type: str
    risk_score: float
    reason: Optional[str] = None
    recommended_action: Optional[str] = None
    status: str
    created_at: Optional[str] = None


class EarlyWarningsResponse(BaseModel):
    alerts: List[EarlyWarningAlertItem]
    total: int


# --- Investment realization (Phase 2) ---
class InvestmentRealizationResponse(BaseModel):
    investment_commitment_total: float
    investment_realized_total: float
    investment_realization_rate: float
    by_park: List[Dict[str, Any]] = []
    by_company: List[Dict[str, Any]] = []
    by_sector: List[Dict[str, Any]] = []


# --- Employment impact (Phase 3) ---
class EmploymentImpactResponse(BaseModel):
    jobs_committed: int
    jobs_created: int
    job_realization_rate: float
    by_park: List[Dict[str, Any]] = []
    by_company: List[Dict[str, Any]] = []
    by_sector: List[Dict[str, Any]] = []


# --- Contractor risk network (Phase 4) ---
class ContractorRiskItem(BaseModel):
    contractor_id: str
    contractor_name: str
    linked_projects: int
    delayed_projects: int
    risk_index: float


class ContractorRiskNetworkResponse(BaseModel):
    contractors: List[ContractorRiskItem]


# --- Executive summary (Phase 5) ---
class ExecutiveSummaryResponse(BaseModel):
    total_projects: int
    active_projects: int
    delayed_projects: int
    total_investment_committed: float
    total_investment_realized: float
    jobs_committed: int
    jobs_created: int
    high_risk_projects: int
    high_risk_companies: int


# --- Insights (Phase 6) ---
class InsightItem(BaseModel):
    text: str
    category: str  # e.g. park, company, sector
    severity: Optional[str] = None


class InsightsResponse(BaseModel):
    insights: List[InsightItem]


# --- ML delay prediction ---
class DelayPredictionResponse(BaseModel):
    probability_of_delay: float
    predicted_risk_score: float
    model_version: str
    prediction_confidence: float


# --- National risk map ---
class NationalRiskMapStateItem(BaseModel):
    state: str
    total_projects: int
    delayed_projects: int
    avg_risk_score: float


class NationalRiskMapResponse(BaseModel):
    states: List[NationalRiskMapStateItem]


# --- Contractor risk propagation ---
class ContractorRiskPropagationItem(BaseModel):
    contractor_id: str
    contractor_name: str
    projects_per_contractor: int
    delayed_projects: int
    average_risk_score: float
    contractor_risk_index: float


class ContractorRiskPropagationResponse(BaseModel):
    contractors: List[ContractorRiskPropagationItem]


class ContractorProjectsItem(BaseModel):
    contractor_id: str
    project_ids: List[str]


class ContractorProjectsResponse(BaseModel):
    items: List[ContractorProjectsItem]
