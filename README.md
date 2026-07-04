# Arvion – AI-Powered GovTech SaaS Platform

Arvion is a multi-tenant SaaS platform that helps government authorities monitor industrial development projects after land allotment. It tracks commitments (investment, employment, milestones), detects risks early, and provides analytics and AI-based scoring.

## Portfolio Page (GitHub Pages)

This repo includes a ready-to-publish portfolio page at `docs/index.html`.

- **Enable GitHub Pages**: Repo → **Settings** → **Pages** → Source: **Deploy from a branch**
- **Branch**: `main`
- **Folder**: `/docs`

After enabling, your portfolio link will look like:

`https://melvin-daniel.github.io/ARVION/`

## Architecture Overview

- **Backend**: Python FastAPI, REST API, PostgreSQL
- **Frontend**: Next.js 14, React, TypeScript, TailwindCSS
- **AI Layer**: Python service for risk scoring and document intelligence
- **Infrastructure**: Docker, multi-tenant (authority-scoped data), Redis + Celery for background jobs

## Quick Start

### Using Docker

```bash
# From project root
docker-compose up -d

# Backend API: http://localhost:8000
# Frontend: http://localhost:3000
# API Docs: http://localhost:8000/docs
```

### Local development

**Backend (Python 3.12+)**

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
# Set DATABASE_URL to your PostgreSQL (e.g. postgresql://arvion:arvion_secret@localhost:5432/arvion)
uvicorn app.main:app --reload --port 8000
# Seed demo data (after DB is up):
python scripts/seed.py
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
```

**AI service (optional, for risk scoring)**

```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --port 8001
```

**Demo login (after seed):** `admin@arvion.demo` / `demo123`

## Project Structure

```
Niral/
├── backend/          # FastAPI application
├── frontend/         # Next.js application
├── ai-service/       # Risk scoring & document AI
├── docker-compose.yml
└── README.md
```

## Key Features

- **Authority Management**: Multi-tenant with subscription plans (Basic/Pro/Enterprise)
- **Industrial Parks & Land Allocation**: Track parks, plots, allocations
- **Project Commitments**: Investment, jobs, construction/production dates
- **Milestone Tracking**: Planned vs actual, status
- **Project Updates**: Companies submit progress, documents, photos
- **Inspection Workflow**: Schedule, conduct, report, follow-up
- **Document Intelligence**: AI extraction of commitments from agreements
- **Alert System**: Milestone delay, low investment, hiring gaps, missing updates
- **AI Risk Score**: 40% milestone + 30% investment + 30% employment
- **Dashboards**: Summary, project list, park view, risk heatmap
- **Reporting**: Monthly progress, delayed projects, investment/employment reports

## Enterprise Features

- **Notification System**: `notifications` table; APIs: `GET/POST /api/notifications`, `PATCH /api/notifications/{id}/read`. Notifications trigger on milestone delay, investment below threshold, employment gap, inspection scheduled.
- **Company Portal**: `GET /api/company/projects`, `POST /api/company/updates`, `POST /api/company/documents`, `GET /api/company/projects/{id}/compliance`. Companies view commitments, submit updates, upload documents, view compliance score.
- **Document Intelligence**: On document upload, AI extracts commitments; results stored in `document_extractions` (document_id, project_id, extracted_commitments, compliance_flags).
- **Map Visualization**: Projects have `latitude`, `longitude`. `GET /api/projects/map?authority_id=...` returns projects with coordinates and risk level for map display.
- **Risk History**: `project_risk_history` table stores each risk calculation (project_id, risk_score, risk_level, calculated_at). History is written whenever risk is fetched or recalculated.
- **Background Workers (Celery + Redis)**: Scheduled tasks: risk recalculation (daily), alert generation (daily), monthly reports (every 30 days). Run Redis, then `celery -A app.celery_app worker -l info` and `celery -A app.celery_app beat -l info`.

## Intelligence Engine (`project_intelligence`)

- **Delay Prediction** – `predict_project_delay(project_id)` uses milestone delays, investment progress, employment progress, reporting frequency, and industry type to return `delay_probability`, `predicted_completion_date`, `risk_level`.
- **Smart Inspection Recommendation** – `recommend_inspection(project_id)` returns "Inspection Recommended" when delay_probability > 70%, or milestone delay > 60 days, or investment progress < 40%.
- **Investment Utilization** – `GET /api/analytics/investment?authority_id=...` returns `investment_committed`, `investment_realized`, `utilization_percentage` (optional `project_id` for single project).
- **Project Forecasting** – `GET /api/projects/{project_id}/forecast` returns `predicted_completion_date`, `delay_probability`, `risk_level`, `inspection_recommendation`.
- **Executive Dashboard** – `GET /api/analytics/authority?authority_id=...` returns `projects_by_industry`, `investment_by_park`, `jobs_created`, `risk_distribution`.
- **Data Export (CSV)** – `GET /api/export/projects?authority_id=...`, `GET /api/export/investment?authority_id=...`, `GET /api/export/employment?authority_id=...` return CSV downloads.
- **Project Timeline Simulation** – `GET /api/projects/{project_id}/simulation` returns `predicted_completion_current`, `predicted_completion_if_investment_improves`, `predicted_completion_if_milestones_on_schedule`.
- **Risk Trend Analysis** – `GET /api/projects/{project_id}/risk-trend` returns `risk_history` (from `project_risk_history`), `trend_direction` (improving/stable/worsening), `risk_change_rate`.
- **Reporting Anomaly Detection** – `detect_reporting_anomaly(project_id)` flags investment vs construction inconsistency, unrealistic employment numbers, irregular reporting frequency; exposed as `GET /api/projects/{project_id}/anomalies`.
- **Government Review Summary** – `GET /api/analytics/review-summary?authority_id=...` returns `total_projects`, `projects_on_track`, `projects_delayed`, `high_risk_projects`, `investment_committed`, `investment_realized`, `jobs_promised`, `jobs_created`.
- **Authority Intelligence Dashboard** – `GET /api/dashboard/intelligence?authority_id=...` returns `risk_distribution`, `investment_utilization`, `jobs_realization`, `inspection_recommendations`, `delayed_milestones`.
- **Risk trend visualization** – `GET /api/projects/{project_id}/risk-trend` also returns `moving_average_7d` and `moving_average_30d` (lists of `{date, value}`) for charts.
- **Anomaly detection severity** – Anomaly flags include `severity` (LOW, MEDIUM, HIGH) in `GET /api/projects/{project_id}/anomalies`.
- **Simulation persistence** – Table `project_simulations` (simulation_id, project_id, scenario, predicted_completion, delay_probability, created_at); each call to `GET /api/projects/{project_id}/simulation` persists the three scenarios.
- **Company intelligence** – `GET /api/intelligence/company/{company_id}` returns total_projects, delayed_projects, average_risk_score, investment_commitment, jobs_commitment, risk_profile.
- **Park intelligence** – `GET /api/intelligence/park/{park_id}` returns total_projects, delayed_projects, average_risk_score, investment_utilization, jobs_created.
- **Risk radar** – `GET /api/analytics/risk-radar?authority_id=...` returns milestone_compliance_score, investment_pace_score, employment_generation_score, reporting_discipline_score, inspection_outcomes_score.
- **Company risk profile** – `GET /api/companies/{company_id}/risk-profile` returns reliability_score, delayed_project_count, investment_realization_rate.
- **Park health score** – `GET /api/parks/{park_id}/health-score` returns health_score, delayed_project_ratio, total_investment_realized, job_creation_performance.
- **Pagination** – `GET /api/projects?page=1&page_size=20` returns `{ total, page, page_size, items }` when page/page_size are provided.

## Security

- JWT authentication
- Role-based access (Authority: Admin, Monitoring Officer, Department Head, Inspector; Company: Admin, Project Manager, Compliance Officer)
- Audit logging for all actions
- Authority-scoped data (authority_id on all tenant tables)

## License

Proprietary – Arvion GovTech Platform.
