"""
Data ingestion pipeline for Arvion.
Validates and normalizes incoming data from government databases, ERP systems,
CSV uploads, or future satellite monitoring; prepares records for database storage.
Does not remove or replace existing APIs; integrates with current architecture.
"""
from uuid import UUID
from decimal import Decimal
from typing import Any, Optional


# ----- Validation / normalization helpers -----

def _normalize_string(s: Any, max_len: int = 255) -> Optional[str]:
    if s is None:
        return None
    v = str(s).strip()
    return v[:max_len] if v else None


def _normalize_status(s: Any, allowed: set[str], default: str) -> str:
    if s is None:
        return default
    v = str(s).strip().lower()
    return v if v in allowed else default


def _normalize_priority(s: Any) -> str:
    return _normalize_status(s, {"low", "medium", "high", "critical"}, "medium")


def _normalize_uuid(s: Any) -> Optional[UUID]:
    if s is None:
        return None
    if isinstance(s, UUID):
        return s
    try:
        return UUID(str(s).strip())
    except (ValueError, TypeError):
        return None


def _normalize_decimal(s: Any, default: Optional[Decimal] = None) -> Optional[Decimal]:
    if s is None:
        return default
    try:
        return Decimal(str(s))
    except Exception:
        return default


# ----- Project ingestion -----

def ingest_project_data(
    payload: dict[str, Any],
    *,
    source: Optional[str] = None,
) -> dict[str, Any]:
    """
    Validate and normalize project-related payload for database storage.
    Returns a dict suitable for creating/updating Project or related entities.
    Supports future integrations: government databases, ERP, CSV uploads.
    """
    errors: list[str] = []
    allocation_id = _normalize_uuid(payload.get("allocation_id"))
    authority_id = _normalize_uuid(payload.get("authority_id"))
    status = _normalize_status(
        payload.get("status"),
        {"active", "closed", "suspended"},
        "active",
    )
    lat = payload.get("latitude")
    lon = payload.get("longitude")
    latitude = _normalize_decimal(lat) if lat is not None else None
    longitude = _normalize_decimal(lon) if lon is not None else None
    tenant_id = _normalize_uuid(payload.get("tenant_id"))

    if not authority_id:
        errors.append("authority_id is required")
    if not allocation_id:
        errors.append("allocation_id is required")

    if errors:
        return {"valid": False, "errors": errors, "data": None}

    data: dict[str, Any] = {
        "allocation_id": allocation_id,
        "authority_id": authority_id,
        "status": status,
        "latitude": float(latitude) if latitude is not None else None,
        "longitude": float(longitude) if longitude is not None else None,
    }
    if tenant_id:
        data["tenant_id"] = tenant_id
    if source:
        data["_source"] = source
    return {"valid": True, "errors": [], "data": data}


# ----- Contractor ingestion -----

def ingest_contractor_data(
    payload: dict[str, Any],
    *,
    source: Optional[str] = None,
) -> dict[str, Any]:
    """
    Validate and normalize contractor payload for database storage.
    Returns a dict suitable for creating/updating Contractor.
    """
    errors: list[str] = []
    name = _normalize_string(payload.get("name"), 255)
    registration_id = _normalize_string(payload.get("registration_id"), 100)
    tenant_id = _normalize_uuid(payload.get("tenant_id"))

    if not name:
        errors.append("name is required")

    if errors:
        return {"valid": False, "errors": errors, "data": None}

    data: dict[str, Any] = {
        "name": name,
        "registration_id": registration_id,
    }
    if tenant_id:
        data["tenant_id"] = tenant_id
    if source:
        data["_source"] = source
    return {"valid": True, "errors": [], "data": data}


# ----- Incident / alert ingestion -----

def ingest_incident_data(
    payload: dict[str, Any],
    *,
    source: Optional[str] = None,
) -> dict[str, Any]:
    """
    Validate and normalize incident/alert payload for database storage.
    Maps to early-warning or alert-style fields; suitable for EarlyWarningAlert or Alert.
    Supports future integrations: government DBs, ERP, satellite monitoring.
    """
    errors: list[str] = []
    authority_id = _normalize_uuid(payload.get("authority_id"))
    project_id = _normalize_uuid(payload.get("project_id"))
    alert_type = _normalize_string(payload.get("alert_type"), 100)
    risk_score = payload.get("risk_score")
    reason = _normalize_string(payload.get("reason"), 5000)
    recommended_action = _normalize_string(payload.get("recommended_action"), 2000)
    status = _normalize_status(
        payload.get("status"),
        {"active", "acknowledged", "resolved"},
        "active",
    )
    tenant_id = _normalize_uuid(payload.get("tenant_id"))
    company_id = _normalize_uuid(payload.get("company_id"))
    park_id = _normalize_uuid(payload.get("park_id"))

    if not authority_id:
        errors.append("authority_id is required")
    if not alert_type:
        errors.append("alert_type is required")
    try:
        risk_val = float(risk_score) if risk_score is not None else 0.0
        if not (0 <= risk_val <= 100):
            errors.append("risk_score must be between 0 and 100")
    except (TypeError, ValueError):
        errors.append("risk_score must be a number")

    if errors:
        return {"valid": False, "errors": errors, "data": None}

    risk_val = float(risk_score) if risk_score is not None else 0.0
    data: dict[str, Any] = {
        "authority_id": authority_id,
        "project_id": project_id,
        "alert_type": alert_type,
        "risk_score": risk_val,
        "reason": reason,
        "recommended_action": recommended_action,
        "status": status,
    }
    if tenant_id:
        data["tenant_id"] = tenant_id
    if company_id:
        data["company_id"] = company_id
    if park_id:
        data["park_id"] = park_id
    if source:
        data["_source"] = source
    return {"valid": True, "errors": [], "data": data}
