"""Celery application for Arvion background tasks."""
from celery import Celery
from app.config import get_settings

settings = get_settings()

app = Celery(
    "arvion",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks"],
)
app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "recalculate-risk-daily": {
            "task": "app.tasks.recalculate_risk_all",
            "schedule": 86400.0,  # every 24 hours
        },
        "generate-alerts-daily": {
            "task": "app.tasks.generate_alerts",
            "schedule": 86400.0,
        },
        "monthly-reports": {
            "task": "app.tasks.generate_monthly_reports",
            "schedule": 86400.0 * 30,  # every 30 days (cron would be better in production)
        },
        "early-warning-scan-daily": {
            "task": "app.tasks.early_warning_scan_task",
            "schedule": 86400.0,
        },
        "daily-risk-recompute": {
            "task": "app.tasks.daily_risk_recompute",
            "schedule": 86400.0,
        },
        "daily-delay-prediction-training": {
            "task": "app.tasks.daily_delay_prediction_training",
            "schedule": 86400.0,
        },
    },
)
