"""Notifications API and trigger helpers."""
from uuid import UUID
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority
from app.models import Notification, Project
from app.models.authority import AuthorityUser
from app.schemas.notification import NotificationCreate, NotificationResponse, NotificationReadUpdate

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _ensure_scope(user: AuthorityUser, authority_id: UUID):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed for this authority")


@router.get("", response_model=list[NotificationResponse])
def list_notifications(
    authority_id: UUID = Query(...),
    project_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, authority_id)
    q = db.query(Notification).filter(Notification.authority_id == authority_id)
    if project_id:
        q = q.filter(Notification.project_id == project_id)
    if status:
        q = q.filter(Notification.status == status)
    q = q.order_by(Notification.created_at.desc())
    return q.limit(100).all()


@router.post("", response_model=NotificationResponse)
def create_notification(
    body: NotificationCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(user, body.authority_id)
    n = Notification(
        authority_id=body.authority_id,
        project_id=body.project_id,
        user_id=body.user_id,
        type=body.type,
        message=body.message,
        status="unread",
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    return n


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: UUID,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    n = db.query(Notification).filter(Notification.id == notification_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    _ensure_scope(user, n.authority_id)
    n.status = "read"
    db.commit()
    db.refresh(n)
    return n
