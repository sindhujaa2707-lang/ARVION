"""Authorities and parks API."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority, require_role
from app.models import Authority, IndustrialPark
from app.models.authority import AuthorityUser, AuthorityUserRole, SubscriptionPlan
from app.schemas.authority import AuthorityCreate, AuthorityResponse, IndustrialParkCreate, IndustrialParkResponse

router = APIRouter(prefix="/authorities", tags=["authorities"])


@router.get("/me", response_model=AuthorityResponse)
def get_my_authority(
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    auth = db.query(Authority).filter(Authority.id == user.authority_id).first()
    if not auth:
        raise HTTPException(status_code=404, detail="Authority not found")
    return auth


@router.post("", response_model=AuthorityResponse)
def create_authority(
    body: AuthorityCreate,
    db: Session = Depends(get_db),
):
    try:
        plan = SubscriptionPlan(body.subscription_plan)
    except ValueError:
        plan = SubscriptionPlan.BASIC
    auth = Authority(
        name=body.name,
        state=body.state,
        country=body.country,
        subscription_plan=plan,
    )
    db.add(auth)
    db.commit()
    db.refresh(auth)
    return auth


@router.get("/{authority_id}/parks", response_model=list[IndustrialParkResponse])
def list_parks(
    authority_id: UUID,
    db: Session = Depends(get_db),
  user: AuthorityUser = Depends(get_current_user_authority),
):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")
    return db.query(IndustrialPark).filter(IndustrialPark.authority_id == authority_id).all()


@router.post("/parks", response_model=IndustrialParkResponse)
def create_park(
    body: IndustrialParkCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    if str(user.authority_id) != str(body.authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")
    park = IndustrialPark(
        authority_id=body.authority_id,
        name=body.name,
        location=body.location,
        state=body.state,
        total_area=body.total_area,
        number_of_projects=body.number_of_projects,
    )
    db.add(park)
    db.commit()
    db.refresh(park)
    return park
