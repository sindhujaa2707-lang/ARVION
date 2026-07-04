/**
 * Contractor risk scoring: evaluate reliability from delays, incidents, investigations.
 * When contractor project IDs are not available, falls back to backend stats (delayed_projects, average_risk_score).
 */

export interface ContractorInput {
  contractor_id: string;
  contractor_name: string;
  projects_per_contractor?: number;
  delayed_projects?: number;
  average_risk_score?: number;
  contractor_risk_index?: number;
}

export interface IncidentInput {
  id: string;
  project_id: string;
  severity: string;
}

export interface InvestigationInput {
  project_id: string;
}

export interface ProjectInput {
  id: string;
  /** Has at least one milestone delayed. */
  has_milestone_delay?: boolean;
  /** Currently high risk (e.g. risk_score >= 70). */
  high_risk?: boolean;
  /** Approximate delay days (optional). */
  delay_days?: number;
}

export interface ContractorRiskResult {
  contractor_id: string;
  risk_score: number;
  delayed_projects: number;
  incident_count: number;
  investigation_count: number;
  avg_delay_days: number;
}

/**
 * Compute contractor risk score (0–100).
 * Formula: start 50, +10 per project with milestone delay, +15 per critical incident, +10 per investigation, +5 per high-risk project. Clamped 0–100.
 * When contractorProjectIds is empty, uses contractor.delayed_projects and contractor.average_risk_score for fallback.
 */
export function computeContractorRisk(
  contractor: ContractorInput,
  contractorProjectIds: string[],
  incidents: IncidentInput[],
  investigations: InvestigationInput[],
  projects: ProjectInput[] = []
): ContractorRiskResult {
  const projectSet = new Set(contractorProjectIds);
  const projectsWithDelay = new Set(
    projects.filter((p) => p.has_milestone_delay && projectSet.has(p.id)).map((p) => p.id)
  );
  const projectsHighRisk = new Set(
    projects.filter((p) => p.high_risk && projectSet.has(p.id)).map((p) => p.id)
  );
  const criticalIncidents = incidents.filter(
    (i) => i.severity === "critical" && projectSet.has(i.project_id)
  );
  const invForContractor = investigations.filter((i) => projectSet.has(i.project_id));

  let delayedCount: number;
  let incidentCount: number;
  let investigationCount: number;
  let highRiskCount: number;
  let avgDelayDays: number;

  if (projectSet.size === 0) {
    delayedCount = contractor.delayed_projects ?? 0;
    incidentCount = 0;
    investigationCount = 0;
    highRiskCount =
      (contractor.average_risk_score ?? 0) >= 70
        ? (contractor.projects_per_contractor ?? 0)
        : 0;
    avgDelayDays = 0;
  } else {
    // Use backend delayed_projects when available; else count from projects with delay flag
    delayedCount =
      projectsWithDelay.size > 0 ? projectsWithDelay.size : (contractor.delayed_projects ?? 0);
    incidentCount = criticalIncidents.length;
    investigationCount = invForContractor.length;
    highRiskCount = projectsHighRisk.size;
    const delayDaysList = projects
      .filter((p) => projectSet.has(p.id) && (p.delay_days ?? 0) > 0)
      .map((p) => p.delay_days!);
    avgDelayDays =
      delayDaysList.length > 0
        ? Math.round(delayDaysList.reduce((a, b) => a + b, 0) / delayDaysList.length)
        : 0;
  }

  let score = 50;
  score += 10 * delayedCount;
  score += 15 * incidentCount;
  score += 10 * investigationCount;
  score += 5 * highRiskCount;
  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    contractor_id: contractor.contractor_id,
    risk_score: score,
    delayed_projects: delayedCount,
    incident_count: incidentCount,
    investigation_count: investigationCount,
    avg_delay_days: avgDelayDays,
  };
}

/** Risk band for UI: green 0–30, amber 31–60, red 61–100. */
export function riskBand(score: number): "low" | "medium" | "high" {
  if (score <= 30) return "low";
  if (score <= 60) return "medium";
  return "high";
}
