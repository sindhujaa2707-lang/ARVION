"""Tenant resolution for multi-tenant architecture."""
from uuid import UUID
from sqlalchemy.orm import Session

from app.models import Tenant, Authority


DEFAULT_TENANT_NAME = "Tamil Nadu Industrial Authority"
DEFAULT_TENANT_REGION = "Tamil Nadu"


def get_current_tenant(db: Session, authority_id: UUID | None = None) -> Tenant:
    """
    Return the current tenant for the request context.
    If authority_id is provided and has a tenant, use it; otherwise return the default tenant.
    """
    if authority_id:
        authority = db.query(Authority).filter(Authority.id == authority_id).first()
        if authority and authority.tenant_id:
            tenant = db.query(Tenant).filter(Tenant.id == authority.tenant_id).first()
            if tenant:
                return tenant
    # Default tenant (create if not exists)
    tenant = db.query(Tenant).filter(Tenant.name == DEFAULT_TENANT_NAME).first()
    if not tenant:
        tenant = Tenant(name=DEFAULT_TENANT_NAME, region=DEFAULT_TENANT_REGION)
        db.add(tenant)
        db.commit()
        db.refresh(tenant)
    return tenant
