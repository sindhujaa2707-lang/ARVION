# Arvion – Architecture & Codebase Analysis

## 1. Repository structure

```
Niral/
├── backend/           # FastAPI + SQLAlchemy
├── frontend/          # Next.js 14 + TypeScript + Tailwind
├── ai-service/        # FastAPI microservice (risk, extract)
├── docker-compose.yml
└── ARCHITECTURE.md
```

---

## 2. Backend architecture

### 2.1 Layout

- **app/main.py** – FastAPI app, CORS, router registration, startup (DB create_all).
- **app/config.py** – Pydantic Settings (DB, JWT, AI_SERVICE_URL, Celery/Redis).
- **app/database.py** – SQLAlchemy engine, SessionLocal, Base, get_db.
- **app/auth.py** – JWT (create/decode), password hashing, get_current_user_authority / get_current_user_company, require_role.
- **app/models/** – SQLAlchemy models (Authority, Company, IndustrialPark, LandAllocation, Project, Commitments, Milestones, Updates, Inspections, Documents, Alerts, Notifications, AuditLog, ProjectRiskHistory, ProjectSimulation, DocumentExtraction).
- **app/schemas/** – Pydantic request/response schemas.
- **app/routers/** – API route modules (auth, authorities, companies, projects, dashboard, inspections, documents, alerts, reports, notifications, company_portal, analytics, export, intelligence, parks).
- **app/services/** – audit, notification_service, document_intelligence.
- **app/intelligence/** – project_intelligence (delay prediction, inspection recommendation, timeline simulation, anomaly detection).
- **app/celery_app.py** – Celery app and beat schedule.
- **app/tasks.py** – recalculate_risk_all, generate_alerts, generate_monthly_reports.

### 2.2 API structure

- All HTTP APIs under **/api**.
- Auth: **POST /api/auth/login** (body: email, password, user_type).
- Authority-scoped: most list/detail endpoints take **authority_id** (query or from project/park).
- Company-scoped: **/api/company/** (projects, updates, documents, compliance) use company JWT.
- Key groups: **/api/dashboard**, **/api/analytics**, **/api/export**, **/api/intelligence**, **/api/parks**.

### 2.3 Database schema relationships

- **Authority** 1:N **AuthorityUser**, 1:N **IndustrialPark**.
- **IndustrialPark** 1:N **LandAllocation**.
- **Company** 1:N **LandAllocation**; **CompanyUser** N:1 **Company**.
- **LandAllocation** N:1 **IndustrialPark**, N:1 **Company**, 1:1 **Project**.
- **Project** N:1 **Authority** (denormalized), 1:1 **ProjectCommitment**, 1:N **Milestone**, **ProjectUpdate**, **Inspection**, **Document**, **Alert**, **ProjectRiskHistory**, **ProjectSimulation**.
- **Document** 1:N **DocumentExtraction** (by document_id).
- **Notification** references authority_id, project_id, user_id.
- **AuditLog** stores user_id, authority_id, action, resource_type, resource_id.

### 2.4 Indexes (recommended / in use)

- **authority_id**: projects, notifications, audit_logs, industrial_parks.
- **company_id**: land_allocations, company_users.
- **project_id**: milestones, project_updates, inspections, documents, alerts, project_risk_history, project_simulations, document_extractions.
- **park_id**: land_allocations.
- **email**: authority_users (unique), company_users.

---

## 3. Frontend architecture

- **Next.js 14** App Router: **src/app/** (layout, page, login, dashboard/*).
- **src/lib/api.ts** – api(), login(), getDashboardSummary(), getProjects(), getProjectRisk(), getAlerts(), getAuthority().
- Dashboard: summary, projects list, risk heatmap, alerts; layout loads authority and nav.
- Auth: JWT in localStorage; getAuthority() used to resolve authority_id for API calls.

---

## 4. AI service structure

- **ai-service/main.py** – FastAPI app; **GET /risk/{project_id}**, **POST /risk/calculate**, **POST /extract**, **GET /health**.
- Risk formula: 40% milestone delay + 30% investment + 30% employment (+ reporting).
- Backend calls AI service for risk and document extraction; has fallbacks when AI is down.

---

## 5. Docker setup

- **postgres** (16-alpine), **redis** (7-alpine), **backend** (FastAPI), **celery_worker**, **celery_beat**, **ai-service**, **frontend**.
- Backend env: DATABASE_URL, JWT_SECRET, AI_SERVICE_URL, CELERY_BROKER_URL, CELERY_RESULT_BACKEND.
- Backend depends on postgres (healthcheck) and redis; celery on backend and redis.

---

## 6. Celery background jobs

- **Broker/backend**: Redis.
- **Tasks**: recalculate_risk_all (daily), generate_alerts (daily), generate_monthly_reports (every 30 days).
- **Session**: SessionLocal() in each task; commit and close in finally.

---

## 7. Problems found and fixes applied

### Backend

- **main.py**: Removed redundant comment; kept single import of engine, Base and model import for create_all.
- **auth.py**: JWT `sub` (user_id) is now validated and converted to **UUID** before querying AuthorityUser/CompanyUser to avoid type mismatch and injection.
- **Project model**: Added **risk_history** relationship to **ProjectRiskHistory**; **ProjectRiskHistory** has **back_populates="project"**.

### New features

- **GET /api/intelligence/company/{company_id}** – Company intelligence (total/delayed projects, average risk, investment/jobs commitment, risk_profile).
- **GET /api/intelligence/park/{park_id}** – Park intelligence (total/delayed projects, average risk, investment utilization, jobs_created).
- **GET /api/analytics/risk-radar** – Authority risk radar (milestone_compliance_score, investment_pace_score, employment_generation_score, reporting_discipline_score, inspection_outcomes_score).
- **GET /api/companies/{company_id}/risk-profile** – Company risk profile (reliability_score, delayed_project_count, investment_realization_rate).
- **GET /api/parks/{park_id}/health-score** – Park health score (health_score, delayed_project_ratio, total_investment_realized, job_creation_performance).

---

## 8. Architecture diagram (high level)

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                     Docker Compose                        │
                    └─────────────────────────────────────────────────────────┘
                      │              │              │              │
                      ▼              ▼              ▼              ▼
              ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐
              │ Postgres  │  │  Redis    │  │  Backend  │  │ AI Service│
              │           │  │           │  │  FastAPI  │  │  FastAPI  │
              └─────▲─────┘  └─────▲─────┘  └─────▲─────┘  └─────▲─────┘
                    │              │              │              │
                    │              │         Celery Worker       │
                    │              │         Celery Beat         │
                    │              │              │              │
                    │              └──────────────┼──────────────┘
                    │                             │
                    │  ┌──────────────────────────┴──────────────────────────┐
                    │  │                  Backend (app/)                     │
                    │  │  routers → services → intelligence → models          │
                    │  │  auth (JWT) │ config │ database (SessionLocal)      │
                    │  └────────────────────────────────────────────────────┘
                    │
              ┌─────┴─────┐
              │ Frontend  │  Next.js → /api (Backend)
              │  (Next)   │
              └───────────┘
```

---

## 9. Security

- JWT: secret from config; algorithm HS256; expiry 24h.
- Authority/company scope enforced in routers (user.authority_id vs resource).
- Passwords hashed with bcrypt.
- **auth**: token decoded and **sub** validated as UUID before DB lookup.

---

## 10. Optional next steps

- **Pagination**: Add `skip`/`limit` or `page`/`page_size` to list endpoints (e.g. projects, alerts).
- **Caching**: Use Redis for dashboard summary and risk-radar per authority (TTL 5–15 min).
- **Repositories**: Move DB queries from routers into `repositories/` and keep business logic in `services/`.
- **Async**: Migrate to asyncpg and async endpoints where throughput matters.
- **Alembic**: Replace create_all with migrations for production schema changes.
