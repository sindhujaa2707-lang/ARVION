# Arvion Enterprise Architecture (Post–Phase 1–12)

## 1. Architecture Overview

- **Routers** → **Services** → **Repositories** → **Models**
- Routers handle HTTP, query params, and auth; they delegate business logic to services.
- Services contain business logic and call repositories for data access.
- Repositories perform all database access (queries, aggregates).

## 2. Database Changes

- **Contractors & graph foundation (Phase 8)**
  - `contractors`: id, name, registration_id, created_at, updated_at
  - `project_contractors`: project_id, contractor_id, role, created_at (composite PK)
  - Supports future graph analysis: contractor networks, risk propagation, repeated failures
- **Indexes (Phase 10)**
  - `project_risk_history (project_id, calculated_at DESC)` for risk-trend queries
  - `projects (authority_id, status)`
  - `notifications (authority_id, status)`
  - `project_contractors (contractor_id)`, `project_contractors (project_id)`
  - Existing indexes on authority_id, company_id, project_id, park_id retained

## 3. New Services

| Service | Responsibility |
|--------|----------------|
| **ProjectService** | (Logic remains in routers + project_repository for now; risk in RiskService) |
| **CompanyService** | (Company intelligence and scoping via company_repository) |
| **ParkService** | (Park intelligence and scoping via park_repository) |
| **RiskService** | `compute_project_risk`, `get_risk_trend`; calls AI service, persists risk history, returns AI metadata |
| **AnalyticsService** | `get_dashboard_summary`, `get_risk_radar`; uses analytics_repository |
| **IntelligenceService** | Company/park intelligence, state risk heatmap, company reliability ranking, park health ranking, dashboard intelligence, top-risk and top-performing lists |

## 4. New Repositories

| Repository | Main functions |
|------------|----------------|
| **project_repository** | `get_by_authority` (paginated projects) |
| **company_repository** | `get_companies_by_authority`, `get_company_by_id`, `ensure_company_in_authority`, `project_ids_for_company` |
| **park_repository** | `get_parks_by_authority`, `get_park_by_id`, `ensure_park_in_authority`, `project_ids_for_park` |
| **risk_repository** | `get_latest_risk_by_project`, `get_risk_history_for_project`, `count_delayed_projects`, `aggregate_latest_risk_scores` |
| **analytics_repository** | `dashboard_summary`, `risk_radar_scores`, `commitment_totals`, `realized_investment_and_jobs` |

## 5. Router Changes

- **Dashboard router**: Uses `AnalyticsService.get_dashboard_summary`, `RiskService.compute_project_risk`; `/dashboard/intelligence` uses `IntelligenceService.get_dashboard_intelligence` with Redis cache (TTL 300s).
- **Analytics router**: `/analytics/risk-radar` uses `AnalyticsService.get_risk_radar` and Redis cache (300s).
- **Intelligence router**: All endpoints use `IntelligenceService`; company, park, state-risk-heatmap, company-reliability-ranking, park-health-ranking, top-risk-projects, top-risk-companies, top-performing-parks. Caching (300s) and rate limiting (60–120/min) on key endpoints.
- **Projects router**: After creating commitment, milestone, or update, calls `trigger_risk_recalculation(project_id)` (Celery task).
- **Inspections router**: After creating an inspection, calls `trigger_risk_recalculation(project_id)`.
- **Company portal router**: After creating an update, calls `trigger_risk_recalculation(project_id)`.

## 6. Redis Caching Integration

- **Module**: `app.core.cache` (`cache_get`, `cache_set`, `intelligence_cache_key`).
- **TTL**: 300 seconds (configurable via `INTELLIGENCE_CACHE_TTL`).
- **Cached endpoints**:
  - `GET /api/dashboard/intelligence`
  - `GET /api/intelligence/company/{company_id}`
  - `GET /api/intelligence/park/{park_id}`
  - `GET /api/intelligence/state-risk-heatmap`
  - `GET /api/analytics/risk-radar`
  - Company/park reliability and health rankings and top-risk/top-performing lists (per authority/limit).

## 7. Celery Event System (Phase 6)

- **Task**: `app.tasks.risk_recalculation_task(project_id: str)` recalculates risk for one project via AI service and appends to `project_risk_history`.
- **Trigger**: `app.services.risk_events.trigger_risk_recalculation(project_id)` enqueues the task.
- **Emitted after**:
  - Commitment created (projects router)
  - Milestone created (projects router)
  - Project update created (projects router, company portal router)
  - Inspection created (inspections router)

## 8. New Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/intelligence/state-risk-heatmap` | Park-level risk heatmap (park_id, park_name, total_projects, delayed_projects, avg_risk_score, risk_ratio) |
| GET | `/api/intelligence/company-reliability-ranking` | Companies ranked by delivery_reliability (with metrics) |
| GET | `/api/intelligence/park-health-ranking` | Parks ranked by health score (composite metrics) |
| GET | `/api/intelligence/top-risk-projects` | Top N risk projects (by latest risk score) |
| GET | `/api/intelligence/top-risk-companies` | Top N risk companies (low reliability) |
| GET | `/api/intelligence/top-performing-parks` | Top N parks by health score |
| GET | `/metrics` | Prometheus scrape endpoint |

## 9. Performance Improvements

- **Indexes**: See §2; aggregation paths (authority, project, park, risk history) covered.
- **Pagination**: `GET /api/projects` uses `project_repository.get_by_authority` with skip/limit.
- **Caching**: Heavy intelligence/analytics endpoints cached in Redis (300s).
- **Event-driven risk**: Per-project risk recalculation on relevant events instead of only batch.

## 10. Security & Observability

- **Authority scoping**: All intelligence/analytics endpoints require `authority_id` and validate against `get_current_user_authority`.
- **Rate limiting**: SlowAPI on intelligence endpoints (e.g. 60–120/minute).
- **Prometheus**: Request count and latency via `PrometheusMiddleware`; `/metrics` exposes them.
- **Sentry**: Optional; set `SENTRY_DSN` to enable error monitoring.

## 11. AI Model Versioning (Phase 7)

- Risk responses from dashboard and AI service include: `model_version`, `prediction_confidence`, `prediction_timestamp`.
- `RiskScoreResponse` and AI service payloads extended with these fields; backend passes them through from the AI service.
