"""Application configuration."""
from typing import Optional
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Arvion backend settings."""

    # Database
    DATABASE_URL: str = "postgresql://arvion:arvion_secret@localhost:5432/arvion"

    # JWT
    JWT_SECRET: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # AI Service
    AI_SERVICE_URL: str = "http://localhost:8001"

    # Celery / Redis
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/0"
    REDIS_URL: str = "redis://localhost:6379/0"

    # Cache
    INTELLIGENCE_CACHE_TTL: int = 300  # seconds

    # Observability
    SENTRY_DSN: Optional[str] = None
    ENABLE_METRICS: bool = True

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
