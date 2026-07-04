"""Enterprise observability: Prometheus metrics, Sentry (Phase 11)."""
from typing import Callable
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
import time

from app.config import get_settings

settings = get_settings()
_metrics = None


def _get_metrics():
    global _metrics
    if _metrics is None and getattr(settings, "ENABLE_METRICS", True):
        try:
            from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
            _metrics = {
                "requests_total": Counter(
                    "arvion_http_requests_total",
                    "Total HTTP requests",
                    ["method", "path", "status"],
                ),
                "request_latency": Histogram(
                    "arvion_http_request_duration_seconds",
                    "HTTP request latency",
                    ["method", "path"],
                    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
                ),
                "early_warning_alerts_total": Counter(
                    "arvion_early_warning_alerts_total",
                    "Early warning alerts returned or created",
                ),
                "contractor_risk_network_queries_total": Counter(
                    "arvion_contractor_risk_network_queries_total",
                    "Contractor risk network API queries",
                ),
                "executive_dashboard_queries_total": Counter(
                    "arvion_executive_dashboard_queries_total",
                    "Executive dashboard/summary API queries",
                ),
                "delay_predictions_total": Counter(
                    "arvion_delay_predictions_total",
                    "ML delay prediction API calls",
                ),
                "risk_recomputations_total": Counter(
                    "arvion_risk_recomputations_total",
                    "Risk recomputation tasks run",
                ),
                "contractor_network_queries_total": Counter(
                    "arvion_contractor_network_queries_total",
                    "Contractor risk network/propagation API queries",
                ),
                "generate_latest": generate_latest,
                "content_type": CONTENT_TYPE_LATEST,
            }
        except Exception:
            _metrics = False
    return _metrics if _metrics else None


def init_sentry():
    """Initialize Sentry if DSN is set."""
    dsn = getattr(settings, "SENTRY_DSN", None)
    if dsn:
        try:
            import sentry_sdk
            from sentry_sdk.integrations.fastapi import FastApiIntegration
            sentry_sdk.init(
                dsn=dsn,
                integrations=[FastApiIntegration()],
                traces_sample_rate=0.1,
                environment="production",
            )
        except Exception:
            pass


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Record request count and latency for Prometheus."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        path = request.url.path or "/"
        method = request.method
        start = time.perf_counter()
        response = await call_next(request)
        duration = time.perf_counter() - start
        status = response.status_code
        metrics = _get_metrics()
        if metrics:
            try:
                metrics["requests_total"].labels(method=method, path=path, status=status).inc()
                metrics["request_latency"].labels(method=method, path=path).observe(duration)
            except Exception:
                pass
        return response


def inc_early_warning_alerts_total(amount: int = 1):
    m = _get_metrics()
    if m and "early_warning_alerts_total" in m:
        m["early_warning_alerts_total"].inc(amount)


def inc_contractor_risk_network_queries_total():
    m = _get_metrics()
    if m and "contractor_risk_network_queries_total" in m:
        m["contractor_risk_network_queries_total"].inc()


def inc_executive_dashboard_queries_total():
    m = _get_metrics()
    if m and "executive_dashboard_queries_total" in m:
        m["executive_dashboard_queries_total"].inc()


def inc_delay_predictions_total():
    m = _get_metrics()
    if m and "delay_predictions_total" in m:
        m["delay_predictions_total"].inc()


def inc_risk_recomputations_total(amount: int = 1):
    m = _get_metrics()
    if m and "risk_recomputations_total" in m:
        m["risk_recomputations_total"].inc(amount)


def inc_contractor_network_queries_total():
    m = _get_metrics()
    if m and "contractor_network_queries_total" in m:
        m["contractor_network_queries_total"].inc()


def metrics_endpoint():
    """Return Prometheus scrape payload."""
    metrics = _get_metrics()
    if not metrics:
        from fastapi.responses import PlainTextResponse
        return PlainTextResponse("", status_code=404)
    from fastapi.responses import Response
    return Response(
        content=metrics["generate_latest"](),
        media_type=metrics["content_type"],
    )
