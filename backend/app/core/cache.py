"""Redis cache for intelligence and analytics (TTL 300s)."""
import json
from typing import Optional, Any
from app.config import get_settings

settings = get_settings()
_redis_client: Optional[Any] = None


def _get_redis():
    global _redis_client
    if _redis_client is None:
        try:
            import redis
            _redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
        except Exception:
            _redis_client = False  # disabled
    return _redis_client if _redis_client else None


def cache_get(key: str) -> Optional[dict]:
    """Get JSON value from cache. Returns None if miss or Redis unavailable."""
    r = _get_redis()
    if not r:
        return None
    try:
        raw = r.get(key)
        if raw is None:
            return None
        return json.loads(raw)
    except Exception:
        return None


def cache_set(key: str, value: dict, ttl: int = 300) -> bool:
    """Set JSON value with TTL. Returns False if Redis unavailable."""
    r = _get_redis()
    if not r:
        return False
    try:
        r.setex(key, ttl, json.dumps(value, default=str))
        return True
    except Exception:
        return False


def cache_delete(key: str) -> bool:
    r = _get_redis()
    if not r:
        return False
    try:
        r.delete(key)
        return True
    except Exception:
        return False


def intelligence_cache_key(prefix: str, authority_id: str, *parts: str) -> str:
    return f"arvion:intelligence:{prefix}:{authority_id}:{':'.join(str(p) for p in parts)}"
