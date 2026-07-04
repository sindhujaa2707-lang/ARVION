"""Authentication endpoints. Login supports OAuth2 password flow (form) for Swagger and JSON for API clients."""
import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.auth import (
    get_password_hash,
    create_access_token,
    verify_password,
    get_current_user_authority,
    get_current_user_company,
)
from app.models.authority import Authority, AuthorityUser, AuthorityUserRole
from app.models.company import CompanyUser, Company
from app.schemas.auth import LoginRequest, Token, AuthorityUserCreate
from app.services.audit import log_action

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])


def _do_login(email: str, password: str, user_type: str, db: Session) -> Token:
    """Shared login logic: validate credentials and return JWT token."""
    if user_type == "authority":
        user = db.query(AuthorityUser).filter(AuthorityUser.email == email).first()
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        if user.is_active != "true":
            raise HTTPException(status_code=401, detail="User inactive")
        token = create_access_token(
            data={"sub": str(user.id), "type": "authority", "authority_id": str(user.authority_id)}
        )
    elif user_type == "company":
        user = db.query(CompanyUser).filter(CompanyUser.email == email).first()
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        if user.is_active != "true":
            raise HTTPException(status_code=401, detail="User inactive")
        company = db.query(Company).filter(Company.id == user.company_id).first()
        token = create_access_token(
            data={
                "sub": str(user.id),
                "type": "company",
                "company_id": str(user.company_id),
                "email": user.email,
                "full_name": user.full_name,
                "role": user.role,
                "company_name": company.name if company else "",
            }
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid user_type")
    return Token(access_token=token)


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """
    OAuth2 password flow (form). Use for Swagger Authorize.
    username = email (e.g. admin@arvion.demo), password = your password.
    user_type defaults to authority.
    """
    # OAuth2 sends username/password; map username -> email
    email = form_data.username
    password = form_data.password
    user_type = "authority"  # default for Swagger; use /login/json with body for company
    return _do_login(email=email, password=password, user_type=user_type, db=db)


@router.post("/login/json", response_model=Token)
def login_json(req: LoginRequest, db: Session = Depends(get_db)):
    """JSON login for API clients (backward compatible). Same token response as /login."""
    return _do_login(email=req.email, password=req.password, user_type=req.user_type, db=db)


# Valid authority roles: map request string (lowercase) to enum (by value)
_VALID_ROLES = {e.value: e for e in AuthorityUserRole}


def _parse_role(role_str: str) -> AuthorityUserRole:
    """Convert request role string to AuthorityUserRole. Raises ValueError if invalid."""
    if not role_str or not isinstance(role_str, str):
        raise ValueError("Invalid role")
    normalized = role_str.strip().lower()
    if normalized not in _VALID_ROLES:
        raise ValueError("Invalid role")
    return _VALID_ROLES[normalized]


@router.post("/authority/register", response_model=dict)
def register_authority_user(
    body: AuthorityUserCreate,
    authority_id: str,  # Pass as query; in real app would come from admin context
    db: Session = Depends(get_db),
):
    # Validate authority_id is a valid UUID
    try:
        auth_uuid = UUID(authority_id)
    except (ValueError, TypeError):
        logger.warning("Invalid authority_id format: %s", authority_id)
        raise HTTPException(status_code=400, detail="Invalid authority_id format")

    # Authority must exist (avoid FK violation and return 404 instead of 500)
    authority = db.query(Authority).filter(Authority.id == auth_uuid).first()
    if not authority:
        logger.warning("Authority not found: %s", authority_id)
        raise HTTPException(status_code=404, detail="Authority not found")

    # Duplicate email → 409
    existing = db.query(AuthorityUser).filter(AuthorityUser.email == body.email).first()
    if existing:
        logger.info("Register rejected: email already exists (%s)", body.email)
        raise HTTPException(status_code=409, detail="User with this email already exists")

    # Role: map string to enum safely → 400 if invalid
    try:
        role_enum = _parse_role(body.role)
    except ValueError:
        logger.warning("Invalid role: %s", body.role)
        raise HTTPException(status_code=400, detail="Invalid role")

    # Hash password (may raise; keep inside try so we can log)
    try:
        hashed = get_password_hash(body.password)
    except Exception as e:
        logger.exception("Password hashing failed: %s", e)
        raise HTTPException(status_code=500, detail="Registration failed")

    user = AuthorityUser(
        authority_id=auth_uuid,
        email=body.email,
        hashed_password=hashed,
        full_name=body.full_name,
        role=role_enum,
    )
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError as e:
        db.rollback()
        logger.exception("IntegrityError during authority user register: %s", e)
        err = str(e.orig).lower() if getattr(e, "orig", None) else str(e).lower()
        if "unique" in err or "duplicate" in err or "authority_users_email" in err:
            raise HTTPException(status_code=409, detail="User with this email already exists")
        if "foreign key" in err or "authorities" in err:
            raise HTTPException(status_code=404, detail="Authority not found")
        raise HTTPException(status_code=400, detail="Registration failed due to constraint violation")
    except Exception as e:
        db.rollback()
        logger.exception("Unexpected error during authority user register: %s", e)
        raise HTTPException(status_code=500, detail="Registration failed")
    return {"id": str(user.id), "email": user.email}
