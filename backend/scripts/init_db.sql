-- Arvion database schema (PostgreSQL)
-- Run after Alembic or use for reference; tables are created via SQLAlchemy create_all or Alembic.

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Authorities (tenants)
CREATE TABLE IF NOT EXISTS authorities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    state VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'India',
    subscription_plan VARCHAR(50) NOT NULL DEFAULT 'basic',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    settings JSONB DEFAULT '{}'
);

-- Authority users
CREATE TABLE IF NOT EXISTS authority_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    is_active VARCHAR(10) DEFAULT 'true',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_authority_users_authority ON authority_users(authority_id);
CREATE INDEX IF NOT EXISTS idx_authority_users_email ON authority_users(email);

-- Companies
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    industry_type VARCHAR(100) NOT NULL,
    contact_person VARCHAR(255) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    headquarters_location VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Company users
CREATE TABLE IF NOT EXISTS company_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    is_active VARCHAR(10) DEFAULT 'true',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_company_users_company ON company_users(company_id);

-- Industrial parks
CREATE TABLE IF NOT EXISTS industrial_parks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    state VARCHAR(100) NOT NULL,
    total_area NUMERIC(14,2),
    number_of_projects INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_industrial_parks_authority ON industrial_parks(authority_id);

-- Land allocations
CREATE TABLE IF NOT EXISTS land_allocations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    park_id UUID NOT NULL REFERENCES industrial_parks(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    plot_number VARCHAR(50) NOT NULL,
    land_area NUMERIC(14,2) NOT NULL,
    allocation_date TIMESTAMP NOT NULL,
    agreement_document_url TEXT,
    project_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_land_allocations_park ON land_allocations(park_id);
CREATE INDEX IF NOT EXISTS idx_land_allocations_company ON land_allocations(company_id);

-- Projects (1:1 with allocation)
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    allocation_id UUID NOT NULL UNIQUE REFERENCES land_allocations(id) ON DELETE CASCADE,
    authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'active',
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_projects_authority ON projects(authority_id);
CREATE INDEX IF NOT EXISTS idx_projects_allocation ON projects(allocation_id);

-- Project commitments
CREATE TABLE IF NOT EXISTS project_commitments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    investment_committed NUMERIC(18,2) NOT NULL,
    jobs_committed INTEGER NOT NULL,
    construction_start_date DATE,
    construction_completion_date DATE,
    production_start_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_commitments_project ON project_commitments(project_id);

-- Milestones
CREATE TABLE IF NOT EXISTS milestones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    milestone_name VARCHAR(255) NOT NULL,
    planned_date DATE,
    actual_date DATE,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_milestones_project ON milestones(project_id);

-- Project updates
CREATE TABLE IF NOT EXISTS project_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    update_date TIMESTAMP NOT NULL,
    construction_progress_percent NUMERIC(5,2),
    investment_spent NUMERIC(18,2),
    employees_hired INTEGER,
    comments TEXT,
    submitted_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_project_updates_project ON project_updates(project_id);

-- Update attachments
CREATE TABLE IF NOT EXISTS update_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_update_id UUID NOT NULL REFERENCES project_updates(id) ON DELETE CASCADE,
    attachment_type VARCHAR(50) NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Inspections
CREATE TABLE IF NOT EXISTS inspections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    inspector_id UUID REFERENCES authority_users(id) ON DELETE SET NULL,
    inspection_date DATE,
    inspection_status VARCHAR(50) DEFAULT 'scheduled',
    findings TEXT,
    report_document_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_inspections_project ON inspections(project_id);

-- Documents
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255),
    upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    extracted_commitments JSONB,
    compliance_flags JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);

-- Alerts
CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    alert_type VARCHAR(100) NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    reason TEXT,
    is_acknowledged VARCHAR(10) DEFAULT 'false',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_alerts_project ON alerts(project_id);

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID,
    user_type VARCHAR(50),
    authority_id UUID,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id UUID,
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_authority ON audit_logs(authority_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID,
    type VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'unread',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_authority ON notifications(authority_id);
CREATE INDEX IF NOT EXISTS idx_notifications_project ON notifications(project_id);

-- Project risk history
CREATE TABLE IF NOT EXISTS project_risk_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    risk_score NUMERIC(5,2) NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_project_risk_history_project ON project_risk_history(project_id);

-- Document extractions (AI-extracted data per document)
CREATE TABLE IF NOT EXISTS document_extractions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    extracted_commitments JSONB,
    compliance_flags JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_document_extractions_document ON document_extractions(document_id);
CREATE INDEX IF NOT EXISTS idx_document_extractions_project ON document_extractions(project_id);

-- Project simulations (timeline simulation persistence)
CREATE TABLE IF NOT EXISTS project_simulations (
    simulation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scenario VARCHAR(50) NOT NULL,
    predicted_completion DATE,
    delay_probability NUMERIC(5,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_project_simulations_project ON project_simulations(project_id);

-- Phase 10: Additional indexes for intelligence/analytics performance
CREATE INDEX IF NOT EXISTS idx_project_risk_history_calculated ON project_risk_history(project_id, calculated_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(authority_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_authority_status ON notifications(authority_id, status);

-- Phase 8: Contractors and project-contractor association (graph foundation)
CREATE TABLE IF NOT EXISTS contractors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    registration_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_contractors_registration ON contractors(registration_id);

CREATE TABLE IF NOT EXISTS project_contractors (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    contractor_id UUID NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
    role VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (project_id, contractor_id)
);
CREATE INDEX IF NOT EXISTS idx_project_contractors_contractor ON project_contractors(contractor_id);
CREATE INDEX IF NOT EXISTS idx_project_contractors_project ON project_contractors(project_id);

-- Early warning alerts (Phase 1)
CREATE TABLE IF NOT EXISTS early_warning_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    park_id UUID REFERENCES industrial_parks(id) ON DELETE SET NULL,
    alert_type VARCHAR(100) NOT NULL,
    risk_score NUMERIC(5,2) NOT NULL,
    reason TEXT,
    recommended_action TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_early_warning_alerts_authority ON early_warning_alerts(authority_id);
CREATE INDEX IF NOT EXISTS idx_early_warning_alerts_project ON early_warning_alerts(project_id);
CREATE INDEX IF NOT EXISTS idx_early_warning_alerts_status ON early_warning_alerts(status);

-- Phase 8: Additional indexes for analytics optimization
CREATE INDEX IF NOT EXISTS idx_land_allocations_company ON land_allocations(company_id);
