"""Arvion FastAPI application."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.database import engine, Base
from app.core.observability import init_sentry, PrometheusMiddleware, metrics_endpoint
from app.core.rate_limit import limiter
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.routers.auth_router import router as auth_router
from app.routers.projects_router import router as projects_router
from app.routers.dashboard_router import router as dashboard_router
from app.routers.inspections_router import router as inspections_router
from app.routers.documents_router import router as documents_router
from app.routers.alerts_router import router as alerts_router
from app.routers.authorities_router import router as authorities_router
from app.routers.companies_router import router as companies_router
from app.routers.reports_router import router as reports_router
from app.routers.notifications_router import router as notifications_router
from app.routers.company_portal_router import router as company_portal_router
from app.routers.analytics_router import router as analytics_router
from app.routers.export_router import router as export_router
from app.routers.intelligence_router import router as intelligence_router
from app.routers.parks_router import router as parks_router
from app.routers.investigations_router import router as investigations_router

from app.models import *  # noqa: F401, F403

init_sentry()

app = FastAPI(
    title="Arvion API",
    description="AI-powered GovTech platform for monitoring industrial development projects",
    version="1.0.0",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS: register first so it runs outermost and adds headers to every response (including errors)
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(PrometheusMiddleware)

app.include_router(auth_router, prefix="/api")
app.include_router(authorities_router, prefix="/api")
app.include_router(companies_router, prefix="/api")
app.include_router(projects_router, prefix="/api")
app.include_router(dashboard_router, prefix="/api")
app.include_router(inspections_router, prefix="/api")
app.include_router(documents_router, prefix="/api")
app.include_router(alerts_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
app.include_router(notifications_router, prefix="/api")
app.include_router(company_portal_router, prefix="/api")
app.include_router(analytics_router, prefix="/api")
app.include_router(export_router, prefix="/api")
app.include_router(intelligence_router, prefix="/api")
app.include_router(parks_router, prefix="/api")
app.include_router(investigations_router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/metrics")
def metrics():
    """Prometheus scrape endpoint."""
    return metrics_endpoint()


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    # Lightweight migrations for demo environments (no Alembic).
    # Keep this idempotent so repeated startups are safe.
    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    ALTER TABLE IF EXISTS early_warning_alerts
                      ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID NULL,
                      ADD COLUMN IF NOT EXISTS assigned_to_user_name VARCHAR(255) NULL,
                      ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMP NULL,
                      ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP NULL
                    """
                )
            )
    except Exception:
        # Best-effort only; do not crash app startup for demo convenience.
        pass
