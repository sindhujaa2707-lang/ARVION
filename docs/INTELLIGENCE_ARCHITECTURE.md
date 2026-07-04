# Arvion Decision Intelligence Architecture

This document describes the decision intelligence capabilities of Arvion for industrial development authorities: early warning, investment and employment analytics, contractor risk network analysis, and executive intelligence.

---

## 1. Early Warning Engine

### Purpose

The Early Warning Engine scans authority projects and creates **early_warning_alerts** when risk thresholds are breached, so authorities can act before issues escalate.

### Table: `early_warning_alerts`

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| authority_id | UUID | Tenant scope (indexed) |
| project_id | UUID | Optional (indexed) |
| company_id | UUID | Optional |
| park_id | UUID | Optional |
| alert_type | VARCHAR(100) | high_risk_score, milestone_delay, investment_low, employment_low |
| risk_score | NUMERIC(5,2) | 0–100 |
| reason | TEXT | Human-readable reason |
| recommended_action | TEXT | Suggested action |
| status | VARCHAR(30) | active, acknowledged, resolved (indexed) |
| created_at | TIMESTAMP | Creation time |

Indexes: `authority_id`, `project_id`, `status`.

### Repository: `alert_repository.py`

- **create_alert** – Insert a new early warning alert.
- **get_authority_alerts** – List alerts for an authority (optional filter by status).
- **acknowledge_alert** – Set alert status to `acknowledged`.
- **get_active_project_alert** – Check for an existing active alert of a given type for a project (avoids duplicates).

### Service: `EarlyWarningService`

- **scan_projects_for_risk(authority_id)** – For each active project in the authority:
  - **risk_score > 70** → create `high_risk_score` alert (if none active).
  - **Milestone delay > 30 days** → create `milestone_delay` alert.
  - **investment_realization_rate < 0.5** → create `investment_low` alert.
  - **job_realization_rate < 0.5** → create `employment_low` alert.

### Celery

- **early_warning_scan_task(authority_id=None)** – Runs `scan_projects_for_risk` for one authority or, if `authority_id` is omitted, for all authorities.
- Scheduled daily via Celery Beat (`early-warning-scan-daily`).

### API

- **GET /api/intelligence/early-warnings?authority_id=&status=** – List early warning alerts (cached, rate-limited).
- **POST /api/intelligence/alerts/{alert_id}/acknowledge?authority_id=** – Acknowledge an alert (authority-scoped).

---

## 2. Investment Realization Analytics

### Purpose

Provide authority-wide and breakdown views of investment commitment vs. realization.

### Logic (in `IntelligenceService`)

- **Authority totals**: Sum of commitment and of latest realized investment across authority projects; realization rate = realized / committed (as %).
- **By park**: Same metrics per industrial park.
- **By company**: Same metrics per company.
- **By sector**: Same metrics per industry sector (from company.industry_type).

### API

- **GET /api/intelligence/investment-realization?authority_id=**  
  Response: `investment_commitment_total`, `investment_realized_total`, `investment_realization_rate`, `by_park`, `by_company`, `by_sector`.  
  Cached (Redis, TTL 300s), rate-limited.

---

## 3. Employment Impact Analytics

### Purpose

Provide authority-wide and breakdown views of jobs committed vs. jobs created.

### Logic (in `IntelligenceService`)

- **Authority totals**: Sum of jobs_committed and jobs_created (from latest updates); job_realization_rate as %.
- **By park / company / sector**: Same structure as investment, with `jobs_committed`, `jobs_created`, `job_realization_rate`.

### API

- **GET /api/intelligence/employment-impact?authority_id=**  
  Response: `jobs_committed`, `jobs_created`, `job_realization_rate`, `by_park`, `by_company`, `by_sector`.  
  Cached, rate-limited.

---

## 4. Contractor Risk Network Analysis

### Purpose

Use the **contractor graph** (projects ↔ contractors via `project_contractors`) to identify contractors linked to delayed or high-risk projects.

### Logic (in `IntelligenceService.get_contractor_risk_network`)

- Restrict to projects in the authority (via parks → allocations → projects).
- Collect all contractors linked to those projects.
- For each contractor:
  - **linked_projects**: Count of authority projects linked to the contractor.
  - **delayed_projects**: Count of those with overdue milestones.
  - **risk_index**: Composite of average project risk score, delayed ratio, and share of high-risk projects (0–100).

Results are sorted by `risk_index` descending (highest risk first).

### API

- **GET /api/intelligence/contractor-risk-network?authority_id=**  
  Response: `contractors[]` with `contractor_id`, `contractor_name`, `linked_projects`, `delayed_projects`, `risk_index`.  
  Cached, rate-limited.  
  Prometheus counter: `arvion_contractor_risk_network_queries_total`.

---

## 5. Executive Intelligence Summary

### Purpose

Single aggregated view for leadership: project counts, investment/jobs totals, and high-risk counts.

### Logic (in `IntelligenceService.get_executive_summary`)

- **total_projects**, **active_projects**, **delayed_projects** (milestone-based).
- **total_investment_committed**, **total_investment_realized**, **jobs_committed**, **jobs_created**.
- **high_risk_projects**: Projects with latest risk_score ≥ 70.
- **high_risk_companies**: Companies with delivery_reliability < 50 (from company reliability ranking).

### API

- **GET /api/intelligence/executive-summary?authority_id=**  
  Response: All fields above.  
  Cached, rate-limited.  
  Prometheus counter: `arvion_executive_dashboard_queries_total`.

---

## 6. AI Insight Generation

### Purpose

Generate short, readable insights (e.g. for dashboards or reports) comparing parks/companies to authority averages.

### Service: `InsightService`

- **get_insights(authority_id)** – Builds authority-wide averages (investment realization, job realization, delay rate), then:
  - **By park**: e.g. “Projects in Park X show N% higher delay rate than authority average”; “Park X has investment realization below average.”
  - **By company**: e.g. “Company Y has only delivered N% of promised investment/jobs.”
- Insights are tagged by **category** (park, company, authority) and **severity** (high, medium, info). Response is capped (e.g. 20 items).

### API

- **GET /api/intelligence/insights?authority_id=**  
  Response: `insights[]` with `text`, `category`, `severity`.  
  Cached, rate-limited.

---

## 7. Event Extensions

When the following events occur, the system triggers:

1. **Risk recalculation** – Celery task to recompute project risk and append to `project_risk_history`.
2. **Early warning evaluation** – Celery task to run `scan_projects_for_risk` for the project’s authority.
3. **Analytics refresh** – Invalidation of relevant Redis cache keys for that authority so the next request recomputes.

**Events:**

- Milestone created (projects router)
- Commitment created (projects router)
- Project update created (projects router, company portal router)
- Inspection created (inspections router)

Implemented in `risk_events.py`: `trigger_risk_recalculation(project_id)`, `trigger_early_warning_evaluation(authority_id)`, `trigger_analytics_refresh(authority_id)`.

---

## 8. Database Optimization

Indexes added or ensured for analytics and intelligence:

- **early_warning_alerts**: authority_id, project_id, status.
- **land_allocations**: company_id (for company-scoped queries).
- Existing: milestones(project_id), project_commitments(project_id), land_allocations(park_id), and other authority/project/park indexes.

---

## 9. Prometheus Metrics

- **arvion_early_warning_alerts_total** – Incremented when early-warnings endpoint returns (by number of alerts returned).
- **arvion_contractor_risk_network_queries_total** – Incremented on each contractor-risk-network request.
- **arvion_executive_dashboard_queries_total** – Incremented on each executive-summary request.

---

## 10. ML Delay Prediction Engine

### Purpose

Predict probability of project delay and a predicted risk score using a lightweight **RandomForestClassifier** (scikit-learn) trained on project historical data.

### Service: `delay_prediction_service.py`

- **Features used**: `milestone_delay_days`, `investment_realization_rate`, `employment_realization_rate`, `inspection_failure_rate`, `contractor_risk_index`.
- **Training**: Uses all authority projects; label = 1 if project has any overdue milestone, else 0. Model is trained on first request or loaded from disk (see AI training pipeline).
- **predict_project_delay(db, project_id, authority_id)** returns:
  - `probability_of_delay` (float)
  - `predicted_risk_score` (float, 0–100)
  - `model_version` ("v1")
  - `prediction_confidence` (float)
- **train_and_persist_model(db, authority_id)** – Trains and persists model to disk for the API to load (used by Celery daily task).

### API

- **GET /api/intelligence/project-delay-prediction/{project_id}**  
  Response: `DelayPredictionResponse`. Authority from JWT (optional query).  
  Prometheus: `arvion_delay_predictions_total`.

---

## 11. National Industrial Risk Map

### Purpose

Aggregate risk at **parks → states → national** level for the authority.

### Logic (in `IntelligenceService.get_national_risk_map`)

- Group authority parks by `state`.
- For each state: aggregate projects (from parks in that state), then `total_projects`, `delayed_projects`, `avg_risk_score` (from latest project risk history).

### API

- **GET /api/intelligence/national-risk-map**  
  Response: `{ states: [ { state, total_projects, delayed_projects, avg_risk_score } ] }`.  
  Cached (Redis, 5 min), rate-limited.

---

## 12. Contractor Risk Propagation Engine

### Purpose

Compute per-contractor metrics and a **contractor_risk_index** (0–100) for risk propagation analysis.

### Service: `contractor_intelligence_service.py`

- **get_contractor_risk_propagation(db, authority_id)** – For each contractor linked to authority projects:
  - **projects_per_contractor**, **delayed_projects**, **average_risk_score**
  - **contractor_risk_index** (0–100): blend of average risk, delay ratio, and high-risk project share.

### API

- **GET /api/intelligence/contractor-risk-propagation**  
  Response: `contractors[]` with `contractor_id`, `contractor_name`, `projects_per_contractor`, `delayed_projects`, `average_risk_score`, `contractor_risk_index`.  
  Cached (5 min), rate-limited.  
  Prometheus: `arvion_contractor_network_queries_total`.

---

## 13. AI Training Pipeline (Celery)

- **daily_risk_recompute** – Runs `recalculate_risk_all` (recompute risk for all active projects, append to `project_risk_history`). Increments **arvion_risk_recomputations_total**.
- **daily_delay_prediction_training** – For each authority, trains the delay prediction model and persists it to disk so the API can load it on next request. Scheduled daily via Celery Beat.

---

## 14. Prometheus Metrics (additional)

- **arvion_delay_predictions_total** – ML delay prediction API calls.
- **arvion_risk_recomputations_total** – Risk recomputation tasks run (daily).
- **arvion_contractor_network_queries_total** – Contractor risk propagation (and network) API queries.

---

## 15. Security and Compatibility

- All intelligence endpoints require **JWT**. **Authority** is taken from the token by default (`get_current_authority`); **optional** `authority_id` query parameter is supported for backward compatibility (must match the authenticated user’s authority).
- **Rate limiting** (SlowAPI) applies to intelligence endpoints (e.g. 60/minute).
- **Redis caching** (TTL 5 minutes) is used for: national-risk-map, company-reliability-ranking, park-health-ranking, contractor-risk-propagation, executive-summary, insights, and other heavy analytics.
