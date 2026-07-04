"""Create notifications when events occur (milestone delay, investment below, employment gap, inspection scheduled)."""
from uuid import UUID
from typing import Optional
from sqlalchemy.orm import Session

from app.models import Notification, Project


def create_notification(
    db: Session,
    authority_id: UUID,
    type: str,
    message: str,
    project_id: Optional[UUID] = None,
    user_id: Optional[UUID] = None,
) -> Notification:
    n = Notification(
        authority_id=authority_id,
        project_id=project_id,
        user_id=user_id,
        type=type,
        message=message,
        status="unread",
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    return n


def notify_milestone_delay(db: Session, authority_id: UUID, project_id: UUID, milestone_name: str):
    create_notification(
        db,
        authority_id=authority_id,
        project_id=project_id,
        type="milestone_delay",
        message=f"Milestone delayed: {milestone_name}",
    )


def notify_investment_below_threshold(db: Session, authority_id: UUID, project_id: UUID, pct: float):
    create_notification(
        db,
        authority_id=authority_id,
        project_id=project_id,
        type="investment_below_threshold",
        message=f"Investment progress below threshold: {pct:.0f}% realized",
    )


def notify_employment_gap(db: Session, authority_id: UUID, project_id: UUID, gap: int):
    create_notification(
        db,
        authority_id=authority_id,
        project_id=project_id,
        type="employment_gap",
        message=f"Employment commitment gap: {gap} jobs short of commitment",
    )


def notify_inspection_scheduled(db: Session, authority_id: UUID, project_id: UUID, inspection_date: str, user_id: Optional[UUID] = None):
    create_notification(
        db,
        authority_id=authority_id,
        project_id=project_id,
        user_id=user_id,
        type="inspection_scheduled",
        message=f"Inspection scheduled for {inspection_date}",
    )
