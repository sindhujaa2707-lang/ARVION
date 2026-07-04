const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8002";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = (err as { detail?: string | unknown }).detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? (detail[0] as { msg?: string })?.msg ?? (detail as unknown[]).join(", ")
          : "Request failed";
    throw new Error(message || "Request failed");
  }
  return res.json();
}

/** OAuth2 form login (authority). Backend expects application/x-www-form-urlencoded with username + password. */
export async function login(
  email: string,
  password: string,
  userType: "authority" | "company"
): Promise<{ access_token: string }> {
  if (userType === "company") {
    const res = await fetch(`${API_URL}/api/auth/login/json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, user_type: "company" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const detail = data.detail;
      const isAuthOrValidation = res.status === 401 || res.status === 422;
      const message = isAuthOrValidation
        ? "Invalid email or password"
        : typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? (detail[0] as { msg?: string })?.msg ?? String(detail)
            : "Login failed";
      throw new Error(message);
    }
    const data = await res.json();
    if (typeof window !== "undefined" && data.access_token) {
      localStorage.setItem("token", data.access_token);
    }
    return data;
  }

  // Authority login: OAuth2 form (application/x-www-form-urlencoded; username=email, password).
  // IMPORTANT: Do not use api() here—it forces Content-Type: application/json and would cause 422.
  const body = new URLSearchParams();
  body.append("username", email);
  body.append("password", password);

  const bodyString = body.toString();
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: bodyString,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = data.detail;
    // 422 = validation/format error; 401 = bad credentials. Show user-friendly message only.
    const isAuthOrValidation = res.status === 401 || res.status === 422;
    const message = isAuthOrValidation
      ? "Invalid email or password"
      : typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? (detail[0] as { msg?: string })?.msg ?? String(detail)
          : "Login failed";
    throw new Error(message);
  }

  const data = await res.json();
  if (typeof window !== "undefined" && data.access_token) {
    localStorage.setItem("token", data.access_token);
  }
  return data;
}

export function getDashboardSummary(authorityId: string) {
  return api<{
    total_projects: number;
    projects_on_track: number;
    delayed_projects: number;
    high_risk_projects: number;
    investment_committed: number;
    investment_realized: number;
    jobs_promised: number;
    jobs_created: number;
  }>(`/api/dashboard/summary?authority_id=${authorityId}`);
}

export function getProjects(authorityId: string, parkId?: string) {
  let path = `/api/projects?authority_id=${authorityId}`;
  if (parkId) path += `&park_id=${parkId}`;
  return api<any[]>(path);
}

// --- Documents ---
export function listDocumentsByAuthority(authorityId: string) {
  return api<any[]>(`/api/documents/by-authority?authority_id=${encodeURIComponent(authorityId)}`);
}

export function listDocumentsByProject(projectId: string) {
  return api<any[]>(`/api/documents?project_id=${encodeURIComponent(projectId)}`);
}

export async function uploadDocument(args: { projectId: string; documentType: string; file: File }) {
  const token = getToken();
  const form = new FormData();
  form.append("project_id", args.projectId);
  form.append("document_type", args.documentType);
  form.append("file", args.file);
  const res = await fetch(`${API_URL}/api/documents/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = (data as any).detail;
    throw new Error(typeof detail === "string" ? detail : "Upload failed");
  }
  return res.json();
}

/** Authenticated download — saves the file in the browser (requires JWT). */
export async function downloadDocument(documentId: string, fileName?: string) {
  const token = getToken();
  const res = await fetch(
    `${API_URL}/api/documents/${encodeURIComponent(documentId)}/download`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = (data as { detail?: string }).detail;
    throw new Error(typeof detail === "string" ? detail : "Download failed");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName || "document";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function uploadCompanyDocument(args: {
  projectId: string;
  documentType: string;
  file: File;
}) {
  const token = getToken();
  const form = new FormData();
  form.append("project_id", args.projectId);
  form.append("document_type", args.documentType);
  form.append("file", args.file);
  const res = await fetch(`${API_URL}/api/company/documents/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = (data as { detail?: string }).detail;
    throw new Error(typeof detail === "string" ? detail : "Upload failed");
  }
  return res.json();
}

// --- Inspections ---
export function listInspections(authorityId: string, projectId?: string) {
  const q = new URLSearchParams({ authority_id: authorityId });
  if (projectId) q.set("project_id", projectId);
  return api<any[]>(`/api/inspections?${q.toString()}`);
}

export function createInspection(body: {
  project_id: string;
  inspector_id?: string | null;
  inspection_date?: string | null; // YYYY-MM-DD
  inspection_status?: string;
  findings?: string | null;
  report_document_url?: string | null;
}) {
  return api<any>(`/api/inspections`, { method: "POST", body: JSON.stringify(body) });
}

// --- Reports ---
export function reportMonthlyProgress(authorityId: string, year: number, month: number) {
  const q = new URLSearchParams({
    authority_id: authorityId,
    year: String(year),
    month: String(month),
  });
  return api<any>(`/api/reports/monthly-progress?${q.toString()}`);
}

export function reportDelayedProjects(authorityId: string) {
  return api<any>(`/api/reports/delayed-projects?authority_id=${encodeURIComponent(authorityId)}`);
}

export function reportInvestmentRealization(authorityId: string) {
  return api<any>(`/api/reports/investment-realization?authority_id=${encodeURIComponent(authorityId)}`);
}

export function reportEmploymentGeneration(authorityId: string) {
  return api<any>(`/api/reports/employment-generation?authority_id=${encodeURIComponent(authorityId)}`);
}

export function generateMonthlyReports(authorityId: string) {
  return api<any>(`/api/reports/generate-monthly?authority_id=${encodeURIComponent(authorityId)}`, {
    method: "POST",
  });
}

export function getProjectRisk(projectId: string) {
  return api<{ risk_score: number; risk_level: string; reasons: string[] }>(
    `/api/dashboard/projects/${projectId}/risk`
  );
}

export function getAlerts(authorityId: string, riskLevel?: string) {
  let path = `/api/alerts?authority_id=${authorityId}`;
  if (riskLevel) path += `&risk_level=${riskLevel}`;
  return api<any[]>(path);
}

export function getAuthority() {
  return api<{ id: string; name: string; state: string; subscription_plan: string }>("/api/authorities/me");
}

// --- Intelligence APIs (use api() so Authorization header is sent) ---

export function getExecutiveSummary() {
  return api<{
    total_projects: number;
    active_projects: number;
    delayed_projects: number;
    total_investment_committed: number;
    total_investment_realized: number;
    jobs_committed: number;
    jobs_created: number;
    high_risk_projects: number;
    high_risk_companies: number;
  }>("/api/intelligence/executive-summary");
}

export function getStateRiskHeatmap() {
  return api<{ parks: Array<{ park_id: string; park_name: string; total_projects: number; delayed_projects: number; avg_risk_score: number; risk_ratio: number }> }>(
    "/api/intelligence/state-risk-heatmap"
  );
}

export function getNationalRiskMap() {
  return api<{ states: Array<{ state: string; total_projects: number; delayed_projects: number; avg_risk_score: number }> }>(
    "/api/intelligence/national-risk-map"
  );
}

export function getEarlyWarnings(status?: string) {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return api<{
    alerts: Array<{
      id: string;
      project_id: string | null;
      alert_type: string;
      risk_score: number;
      reason: string | null;
      recommended_action: string | null;
      status: string;
      created_at?: string;
      assigned_to_user_id?: string | null;
      assigned_to_user_name?: string | null;
    }>;
    total: number;
  }>(
    `/api/intelligence/early-warnings${q}`
  );
}

export function acknowledgeEarlyWarning(alertId: string) {
  return api<{ id: string; status: string }>(
    `/api/intelligence/alerts/${encodeURIComponent(alertId)}/acknowledge`,
    { method: "POST" }
  );
}

export function resolveEarlyWarning(alertId: string) {
  return api<{ id: string; status: string }>(
    `/api/intelligence/alerts/${encodeURIComponent(alertId)}/resolve`,
    { method: "POST" }
  );
}

export function assignEarlyWarningToMe(alertId: string) {
  return api<{ id: string; assigned_to_user_id: string | null; assigned_to_user_name: string | null }>(
    `/api/intelligence/alerts/${encodeURIComponent(alertId)}/assign-to-me`,
    { method: "POST" }
  );
}

export function getInvestmentRealization() {
  return api<{
    investment_commitment_total: number;
    investment_realized_total: number;
    investment_realization_rate: number;
    by_park: Array<Record<string, unknown>>;
    by_company: Array<Record<string, unknown>>;
    by_sector: Array<Record<string, unknown>>;
  }>("/api/intelligence/investment-realization");
}

export function getEmploymentImpact() {
  return api<{
    jobs_committed: number;
    jobs_created: number;
    job_realization_rate: number;
    by_park: Array<Record<string, unknown>>;
    by_company: Array<Record<string, unknown>>;
    by_sector: Array<Record<string, unknown>>;
  }>("/api/intelligence/employment-impact");
}

export function getContractorRiskPropagation() {
  return api<{
    contractors: Array<{
      contractor_id: string;
      contractor_name: string;
      projects_per_contractor: number;
      delayed_projects: number;
      average_risk_score: number;
      contractor_risk_index: number;
    }>;
  }>("/api/intelligence/contractor-risk-propagation");
}

export function getContractorRiskNetwork() {
  return api<{
    contractors: Array<{ contractor_id: string; contractor_name: string; linked_projects: number; delayed_projects: number; risk_index: number }>;
  }>("/api/intelligence/contractor-risk-network");
}

export function getContractorProjects() {
  return api<{ items: Array<{ contractor_id: string; project_ids: string[] }> }>(
    "/api/intelligence/contractor-projects"
  );
}

export function getInsights() {
  return api<{ insights: Array<{ text: string; category: string; severity?: string }> }>("/api/intelligence/insights");
}

export function getProjectDelayPrediction(projectId: string) {
  return api<{ probability_of_delay: number; predicted_risk_score: number; model_version: string; prediction_confidence: number }>(
    `/api/intelligence/project-delay-prediction/${projectId}`
  );
}

export function getTopRiskProjects(limit?: number) {
  const q = limit != null ? `?limit=${limit}` : "";
  return api<{ items: Array<{ project_id: string; project_name?: string; risk_score: number; status: string }> }>(
    `/api/intelligence/top-risk-projects${q}`
  );
}

export function getTopRiskCompanies(limit?: number) {
  const q = limit != null ? `?limit=${limit}` : "";
  return api<{ items: Array<{ company_id: string; company_name: string; delivery_reliability: number; projects_total: number; projects_delayed: number }> }>(
    `/api/intelligence/top-risk-companies${q}`
  );
}

export function getTopPerformingParks(limit?: number) {
  const q = limit != null ? `?limit=${limit}` : "";
  return api<{ items: Array<{ park_id: string; park_name: string; health_score: number; project_completion_rate: number }> }>(
    `/api/intelligence/top-performing-parks${q}`
  );
}

export function getParkHealthRanking() {
  return api<{
    parks: Array<{
      park_id: string;
      park_name: string;
      health_score: number;
      project_completion_rate: number;
      average_project_delay: number;
      investment_realization_rate: number;
      job_creation_rate: number;
      inspection_violations: number;
    }>;
  }>("/api/intelligence/park-health-ranking");
}

// --- Investigations (Arvion V2) ---

export function getInvestigations(params?: { status?: string; project_id?: string }) {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.project_id) q.set("project_id", params.project_id);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return api<Array<{
    id: string;
    project_id: string;
    authority_id: string;
    status: string;
    priority: string;
    assigned_officer_id: string | null;
    assigned_officer_name: string | null;
    resolution_notes: string | null;
    created_at: string;
    updated_at: string;
  }>>(`/api/investigations${suffix}`);
}

export function createInvestigation(project_id: string, priority: string = "medium") {
  return api<{
    id: string;
    project_id: string;
    status: string;
    priority: string;
    created_at: string;
    updated_at: string;
  }>("/api/investigations/create", {
    method: "POST",
    body: JSON.stringify({ project_id, priority }),
  });
}

export function getInvestigation(id: string) {
  return api<{
    id: string;
    project_id: string;
    authority_id: string;
    status: string;
    priority: string;
    assigned_officer_id: string | null;
    assigned_officer_name: string | null;
    resolution_notes: string | null;
    created_at: string;
    updated_at: string;
  }>(`/api/investigations/${id}`);
}

export function updateInvestigation(
  id: string,
  body: { status?: string; assigned_officer_id?: string | null; resolution_notes?: string }
) {
  return api<{
    id: string;
    status: string;
    resolution_notes: string | null;
    updated_at: string;
  }>(`/api/investigations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

// --- Risk Analysis with drivers (Arvion V2) ---

export function getProjectRiskAnalysis(projectId: string) {
  return api<{
    project_id: string;
    risk_score: number;
    confidence: number;
    drivers: Record<string, number>;
    recommended_mitigation: string | null;
  }>(`/api/projects/${projectId}/risk-analysis`);
}

/** All progress submissions (company + authority) for admin project view — same rows as company Activity. */
export function getProjectUpdates(projectId: string) {
  return api<
    Array<{
      id: string;
      project_id: string;
      update_date: string;
      construction_progress_percent?: number | null;
      investment_spent?: number | null;
      employees_hired?: number | null;
      comments?: string | null;
      submitted_by?: string | null;
      created_at?: string | null;
      attachments: Array<{
        id: string;
        attachment_type: string;
        file_url: string;
        file_name?: string | null;
      }>;
    }>
  >(`/api/projects/${encodeURIComponent(projectId)}/updates`);
}

// --- Company portal (JWT must have type=company) ---

export type CompanyMe = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  company_id: string;
  company_name: string;
};

export type CompanyProjectSummary = {
  id: string;
  project_name: string | null;
  plot_number: string | null;
  park_name?: string | null;
  company_name?: string | null;
  status: string;
  risk_score?: number | null;
  risk_level?: string | null;
  commitment: { investment_committed: number | null; jobs_committed: number | null } | null;
  latest_update: {
    update_date: string;
    construction_progress_percent: number | null;
    investment_spent: number | null;
    employees_hired: number | null;
  } | null;
};

export function getCompanyMe() {
  return api<CompanyMe>("/api/company/me");
}

export function listCompanyProjects() {
  return api<CompanyProjectSummary[]>("/api/company/projects");
}

export function getCompanyProject(projectId: string) {
  return api<CompanyProjectSummary>(`/api/company/projects/${encodeURIComponent(projectId)}`);
}

export type CompanyMilestone = {
  id: string;
  milestone_name: string;
  planned_date: string | null;
  actual_date: string | null;
  status: string;
};

export type CompanyUpdateRow = {
  id: string;
  update_date: string | null;
  construction_progress_percent: number | null;
  investment_spent: number | null;
  employees_hired: number | null;
  comments: string | null;
  submitted_by: string | null;
  attachments?: Array<{
    id: string;
    attachment_type: string;
    file_url: string;
    file_name?: string | null;
  }>;
};

export type CompanyDocumentRow = {
  id: string;
  document_type: string;
  file_url: string;
  file_name?: string | null;
  upload_date: string | null;
};

export type CompanyProjectWorkspace = {
  project: CompanyProjectSummary;
  milestones: CompanyMilestone[];
  recent_updates: CompanyUpdateRow[];
  documents: CompanyDocumentRow[];
  schedule: {
    construction_start_date: string | null;
    construction_completion_date: string | null;
    production_start_date: string | null;
  } | null;
};

export function getCompanyProjectWorkspace(projectId: string) {
  return api<CompanyProjectWorkspace>(
    `/api/company/projects/${encodeURIComponent(projectId)}/workspace`
  );
}

export function getCompanyProjectCompliance(projectId: string) {
  return api<{
    project_id: string;
    investment_committed: number;
    investment_realized: number;
    investment_percentage: number;
    jobs_committed: number;
    jobs_created: number;
    jobs_percentage: number;
    compliance_score: number;
  }>(`/api/company/projects/${encodeURIComponent(projectId)}/compliance`);
}

export function submitCompanyUpdate(body: {
  project_id: string;
  update_date: string;
  construction_progress_percent?: number | null;
  investment_spent?: number | null;
  employees_hired?: number | null;
  comments?: string | null;
  attachments?: Array<{ attachment_type?: string; file_url?: string; file_name?: string | null }>;
}) {
  return api<{
    id: string;
    project_id: string;
    update_date: string;
    submitted_by?: string | null;
  }>("/api/company/updates", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function createCompanyDocument(body: {
  project_id: string;
  document_type: string;
  file_url: string;
  file_name?: string | null;
}) {
  return api<{ id: string; project_id: string; document_type: string; file_url: string; file_name?: string | null }>(
    "/api/company/documents",
    { method: "POST", body: JSON.stringify(body) }
  );
}

/** Stored on login so the correct shell loads after refresh (also inferred from /me vs /authorities/me). */
export const SESSION_USER_TYPE_KEY = "arvion_user_type";

export function setSessionUserType(type: "authority" | "company") {
  if (typeof window !== "undefined") localStorage.setItem(SESSION_USER_TYPE_KEY, type);
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem(SESSION_USER_TYPE_KEY);
}

/** Decode JWT payload (browser). Used to hydrate company shell when /api/company/me is unavailable (e.g. older API). */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
    const json = atob(base64 + pad);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * If the current token is a company JWT (optionally with profile claims from login), return a CompanyMe-shaped object.
 * Does not replace server validation for API calls.
 */
export function readCompanySessionFromToken(): CompanyMe | null {
  const token = getToken();
  if (!token) return null;
  const p = decodeJwtPayload(token);
  if (!p || p.type !== "company" || typeof p.sub !== "string") return null;
  return {
    id: p.sub,
    email: typeof p.email === "string" ? p.email : "",
    full_name: typeof p.full_name === "string" ? p.full_name : "Company user",
    role: typeof p.role === "string" ? p.role : "company_user",
    company_id: typeof p.company_id === "string" ? p.company_id : "",
    company_name: typeof p.company_name === "string" ? p.company_name : "",
  };
}
