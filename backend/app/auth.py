"""JWT authentication and password hashing."""
from datetime import datetime, timedelta
from typing import Optional
from uuid import UUID
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models.authority import AuthorityUser, AuthorityUserRole
from app.models.company import CompanyUser

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
# Swagger Authorize uses this URL with OAuth2 password flow (form: username=email, password)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)
settings = get_settings()


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(
    data: dict,
    expires_delta: Optional[timedelta] = None,
) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    except JWTError:
        return None


async def get_current_user_authority(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_token(token)
    if not payload or payload.get("type") != "authority":
        raise HTTPException(status_code=401, detail="Invalid token")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    try:
        uid = UUID(user_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid token")
    user = db.query(AuthorityUser).filter(AuthorityUser.id == uid).first()
    if not user or user.is_active != "true":
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


async def get_current_user_company(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    if not payload or payload.get("type") != "company":
        raise HTTPException(status_code=401, detail="Invalid token")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    try:
        uid = UUID(user_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid token")
    user = db.query(CompanyUser).filter(CompanyUser.id == uid).first()
    if not user or user.is_active != "true":
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


async def get_user_for_document_download(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    """Accept authority or company JWT for document download."""
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    user_type = payload.get("type")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    try:
        uid = UUID(user_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid token")
    if user_type == "authority":
        user = db.query(AuthorityUser).filter(AuthorityUser.id == uid).first()
        if not user or user.is_active != "true":
            raise HTTPException(status_code=401, detail="User not found or inactive")
        return ("authority", user)
    if user_type == "company":
        user = db.query(CompanyUser).filter(CompanyUser.id == uid).first()
        if not user or user.is_active != "true":
            raise HTTPException(status_code=401, detail="User not found or inactive")
        return ("company", user)
    raise HTTPException(status_code=401, detail="Invalid token")


async def get_current_authority(
    user: AuthorityUser = Depends(get_current_user_authority),
) -> UUID:
    """Dependency: return authority_id from JWT (for intelligence endpoints)."""
    return user.authority_id


def require_role(*allowed: AuthorityUserRole):
    """Dependency to enforce authority user role."""
    async def _check(user: AuthorityUser = Depends(get_current_user_authority)):
        if user.role not in allowed:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return _check


def require_can(action: str):
    """Dependency to enforce RBAC: user must be allowed to perform the given action."""
    from app.core.rbac import can_access
    async def _check(user: AuthorityUser = Depends(get_current_user_authority)):
        if not can_access(user.role, action):
            raise HTTPException(status_code=403, detail="Insufficient permissions for this action")
        return user
    return _check
