"""Alerts API."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Project, Alert
from app.models.authority import AuthorityUser
from app.schemas.alert import AlertResponse

router = APIRouter(prefix="/alerts", tags=["alerts"])


def _ensure_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")


@router.get("", response_model=list[AlertResponse])
def list_alerts(
    authority_id: UUID = Query(...),
    project_id: UUID = Query(None),
    risk_level: str = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    q = db.query(Alert).join(Project).filter(Project.authority_id == authority_id)
    if project_id:
        q = q.filter(Alert.project_id == project_id)
    if risk_level:
        q = q.filter(Alert.risk_level == risk_level)
    q = q.order_by(Alert.created_at.desc())
    return q.limit(100).all()
