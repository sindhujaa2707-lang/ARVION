"""
ML-based delay prediction using RandomForestClassifier.
Features: milestone_delay_days, investment_realization_rate, employment_realization_rate,
inspection_failure_rate, contractor_risk_index.
"""
from datetime import date
from typing import Dict, Any, List, Optional
from uuid import UUID
import logging

from sqlalchemy.orm import Session

from app.repositories import risk_repository, analytics_repository
from app.models import (
    Project,
    LandAllocation,
    Milestone,
    ProjectCommitment,
    ProjectUpdate,
    Inspection,
)
from app.models.contractor import project_contractors

logger = logging.getLogger(__name__)
MODEL_VERSION = "v1"
_CACHE: Dict[str, Any] = {}  # model cache: "model", "trained_at"


def _milestone_delay_days(db: Session, project_id: UUID) -> float:
    today = date.today()
    milestones = db.query(Milestone).filter(
        Milestone.project_id == project_id,
        Milestone.planned_date.isnot(None),
        Milestone.actual_date.is_(None),
        Milestone.planned_date < today,
    ).all()
    if not milestones:
        return 0.0
    return float(max((today - m.planned_date).days for m in milestones if m.planned_date))


def _investment_realization_rate(db: Session, project_id: UUID) -> float:
    comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == project_id).first()
    if not comm or not comm.investment_committed:
        return 100.0
    latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(
        ProjectUpdate.update_date.desc()
    ).first()
    spent = float(latest.investment_spent) if latest and latest.investment_spent else 0.0
    return min(100.0, (spent / float(comm.investment_committed)) * 100)


def _employment_realization_rate(db: Session, project_id: UUID) -> float:
    comm = db.query(ProjectCommitment).filter(ProjectCommitment.project_id == project_id).first()
    if not comm or not comm.jobs_committed:
        return 100.0
    latest = db.query(ProjectUpdate).filter(ProjectUpdate.project_id == project_id).order_by(
        ProjectUpdate.update_date.desc()
    ).first()
    hired = int(latest.employees_hired) if latest and latest.employees_hired else 0
    return min(100.0, (hired / comm.jobs_committed) * 100)


def _inspection_failure_rate(db: Session, project_id: UUID) -> float:
    insp = db.query(Inspection).filter(Inspection.project_id == project_id).all()
    if not insp:
        return 0.0
    failed = sum(1 for i in insp if i.findings and ("non-compliant" in (i.findings or "").lower() or "follow up" in (i.findings or "").lower()))
    return (failed / len(insp)) * 100.0


def _contractor_risk_index_for_project(db: Session, project_id: UUID, authority_project_ids: List[UUID]) -> float:
    links = db.query(project_contractors).filter(project_contractors.c.project_id == project_id).all()
    if not links:
        return 0.0
    total_risk = 0.0
    count = 0
    for row in links:
        cid = row.contractor_id
        linked = db.query(project_contractors).filter(project_contractors.c.contractor_id == cid).all()
        linked_pids = [r.project_id for r in linked if r.project_id in authority_project_ids]
        if not linked_pids:
            continue
        delayed = risk_repository.count_delayed_projects(db, linked_pids)
        scores = risk_repository.aggregate_latest_risk_scores(db, linked_pids)
        avg = sum(scores) / len(scores) if scores else 0.0
        total_risk += avg * 0.5 + (delayed / len(linked_pids)) * 50
        count += 1
    return min(100.0, total_risk / count) if count else 0.0


def _is_delayed(db: Session, project_id: UUID) -> bool:
    today = date.today()
    return db.query(Milestone).filter(
        Milestone.project_id == project_id,
        Milestone.planned_date.isnot(None),
        Milestone.actual_date.is_(None),
        Milestone.planned_date < today,
    ).limit(1).first() is not None


def _build_features(db: Session, project_id: UUID, authority_project_ids: Optional[List[UUID]] = None) -> List[float]:
    if authority_project_ids is None:
        authority_project_ids = [project_id]
    return [
        _milestone_delay_days(db, project_id),
        _investment_realization_rate(db, project_id),
        _employment_realization_rate(db, project_id),
        _inspection_failure_rate(db, project_id),
        _contractor_risk_index_for_project(db, project_id, authority_project_ids),
    ]


def _get_training_data(db: Session, authority_id: UUID) -> tuple:
    from app.repositories.project_repository import get_by_authority
    projects, _ = get_by_authority(db, authority_id, limit=5000)
    if len(projects) < 5:
        return [], [], []
    project_ids = [p.id for p in projects]
    X = []
    y = []
    for pid in project_ids:
        feats = _build_features(db, pid, project_ids)
        X.append(feats)
        y.append(1 if _is_delayed(db, pid) else 0)
    return X, y, project_ids


def _train_model(db: Session, authority_id: UUID) -> Optional[Any]:
    try:
        from sklearn.ensemble import RandomForestClassifier
        X, y, _ = _get_training_data(db, authority_id)
        if not X or len(set(y)) < 2:
            return None
        model = RandomForestClassifier(n_estimators=20, max_depth=5, random_state=42)
        model.fit(X, y)
        return model
    except Exception as e:
        logger.warning("Delay prediction model training failed: %s", e)
        return None


def _model_path(authority_id: UUID) -> str:
    import os
    return os.path.join(os.environ.get("TMPDIR", "/tmp"), f"arvion_delay_model_{authority_id}.pkl")


def get_or_train_model(db: Session, authority_id: UUID):
    """Return cached model, or load from disk (from daily training), or train and cache."""
    key = str(authority_id)
    if _CACHE.get("authority_id") == key and _CACHE.get("model") is not None:
        return _CACHE["model"]
    try:
        import pickle
        with open(_model_path(authority_id), "rb") as f:
            model = pickle.load(f)
        _CACHE["model"] = model
        _CACHE["authority_id"] = key
        return model
    except FileNotFoundError:
        pass
    except Exception as e:
        logger.warning("Load persisted delay model failed: %s", e)
    model = _train_model(db, authority_id)
    _CACHE["model"] = model
    _CACHE["authority_id"] = key
    return _CACHE.get("model")


def train_and_persist_model(db: Session, authority_id: UUID) -> bool:
    """Train model and persist to disk for API to load. Called by Celery daily task."""
    model = _train_model(db, authority_id)
    if model is None:
        return False
    try:
        import pickle
        with open(_model_path(authority_id), "wb") as f:
            pickle.dump(model, f)
        return True
    except Exception as e:
        logger.warning("Persist delay model failed: %s", e)
        return False


def predict_project_delay(db: Session, project_id: UUID, authority_id: UUID) -> Dict[str, Any]:
    """
    Predict delay probability and risk score for a project using a lightweight RandomForest.
    Returns probability_of_delay, predicted_risk_score, model_version, prediction_confidence.
    """
    from app.repositories.project_repository import get_by_authority
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project or str(project.authority_id) != str(authority_id):
        return {
            "probability_of_delay": 0.0,
            "predicted_risk_score": 0.0,
            "model_version": MODEL_VERSION,
            "prediction_confidence": 0.0,
        }
    projects, _ = get_by_authority(db, authority_id, limit=5000)
    project_ids = [p.id for p in projects]
    model = get_or_train_model(db, authority_id)
    features = _build_features(db, project_id, project_ids)
    if model is not None:
        try:
            proba = model.predict_proba([features])[0]
            # proba[1] = P(delayed)
            probability_of_delay = float(proba[1]) if len(proba) > 1 else 0.0
            predicted_risk_score = min(100.0, probability_of_delay * 100 + (100 - features[1]) * 0.1 + features[0] * 0.1)
            prediction_confidence = 0.85
        except Exception:
            probability_of_delay = 0.5
            predicted_risk_score = 50.0
            prediction_confidence = 0.5
    else:
        probability_of_delay = 0.5
        predicted_risk_score = 50.0
        prediction_confidence = 0.5
    return {
        "probability_of_delay": round(probability_of_delay, 4),
        "predicted_risk_score": round(min(100.0, predicted_risk_score), 2),
        "model_version": MODEL_VERSION,
        "prediction_confidence": prediction_confidence,
    }
