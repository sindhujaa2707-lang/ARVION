"""
Arvion AI Service: Risk scoring and document intelligence.
Risk Score = 40% milestone delay + 30% investment progress + 30% employment progress.
"""
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import httpx
import os

app = FastAPI(title="Arvion AI Service", version="1.0.0")

# In production, this would call the backend to get project data, or receive it in the request.
BACKEND_URL = os.getenv("BACKEND_URL", "http://backend:8000")


class RiskInput(BaseModel):
    project_id: str
    milestone_delay_score: Optional[float] = None  # 0-100, higher = more delayed
    investment_progress_pct: Optional[float] = None  # 0-100
    employment_progress_pct: Optional[float] = None  # 0-100
    reporting_frequency_score: Optional[float] = None  # 0-100, higher = more frequent


class ExtractRequest(BaseModel):
    document_id: str
    file_url: str


def compute_risk_score(
    milestone_delay: float = 0,
    investment_pct: float = 100,
    employment_pct: float = 100,
    reporting: float = 100,
) -> tuple[float, str, List[str]]:
    """
    Weights: 40% milestone delay, 30% investment, 30% employment.
    milestone_delay: 0 = on time, 100 = very delayed
    investment_pct, employment_pct: 100 = full, 0 = none
    """
    # Invert progress so that low progress = high risk component
    inv_risk = (100 - investment_pct) * 0.30
    emp_risk = (100 - employment_pct) * 0.30
    mile_risk = min(milestone_delay, 100) * 0.40
    report_penalty = (100 - reporting) * 0.05  # 5% weight for reporting frequency
    risk_score = min(100, mile_risk + inv_risk + emp_risk + report_penalty)
    reasons = []
    if milestone_delay > 20:
        reasons.append("Milestone delay detected")
    if investment_pct < 50:
        reasons.append("Investment progress below expectation")
    if employment_pct < 50:
        reasons.append("Employment commitment not met")
    if reporting < 50:
        reasons.append("Infrequent project updates")
    if risk_score >= 70:
        level = "high"
    elif risk_score >= 40:
        level = "medium"
    else:
        level = "low"
    return round(risk_score, 2), level, reasons


@app.get("/risk/{project_id}")
def get_risk(project_id: str):
    """
    Returns risk score for a project.
    In production, would fetch project data from backend and compute.
    Here we return a default computation or fetch from backend if available.
    """
    try:
        # Optional: fetch project summary from backend (would need an internal API)
        # For now return a placeholder that the backend can replace with DB-driven logic
        score, level, reasons = compute_risk_score(
            milestone_delay=30,
            investment_pct=45,
            employment_pct=60,
            reporting=70,
        )
        from datetime import datetime
        return {
            "project_id": project_id,
            "risk_score": score,
            "risk_level": level,
            "reasons": reasons,
            "model_version": "1.0",
            "prediction_confidence": 0.85,
            "prediction_timestamp": datetime.utcnow().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/risk/calculate")
def calculate_risk(body: RiskInput):
    score, level, reasons = compute_risk_score(
        milestone_delay=body.milestone_delay_score or 0,
        investment_pct=body.investment_progress_pct or 100,
        employment_pct=body.employment_progress_pct or 100,
        reporting=body.reporting_frequency_score or 100,
    )
    from datetime import datetime
    return {
        "project_id": body.project_id,
        "risk_score": score,
        "risk_level": level,
        "reasons": reasons,
        "model_version": "1.0",
        "prediction_confidence": 0.85,
        "prediction_timestamp": datetime.utcnow().isoformat(),
    }


@app.post("/extract")
def extract_commitments(body: ExtractRequest):
    """
    Document intelligence: extract commitments from agreement documents.
    Placeholder implementation; in production would use NLP/LLM on file content.
    """
    return {
        "document_id": body.document_id,
        "extracted_commitments": {
            "investment_committed": None,
            "jobs_committed": None,
            "construction_start_date": None,
            "production_start_date": None,
        },
        "compliance_flags": {},
    }


@app.get("/health")
def health():
    return {"status": "ok"}
