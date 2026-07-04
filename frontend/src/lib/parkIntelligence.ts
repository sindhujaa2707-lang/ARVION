/**
 * Park intelligence: compute park-level risk and performance from projects, incidents, investigations.
 */

export interface ProjectForPark {
  id: string;
  completion_percentage?: number;
  investment_committed?: number;
  jobs_committed?: number;
  milestone_delayed?: boolean;
}

export interface IncidentForPark {
  project_id: string;
}

export interface InvestigationForPark {
  project_id: string;
}

export interface ParkRiskResult {
  park_id: string;
  risk_score: number;
  project_count: number;
  delayed_projects: number;
  incident_count: number;
  investigation_count: number;
  investment_realization_pct: number;
  jobs_realization_pct: number;
}

/**
 * Compute park risk score and realization metrics.
 * incidentCount/investigationCount: count where project_id is in this park's project ids.
 * riskScore = (delayedProjects*10 + incidentCount*5 + investigationCount*7) / projectCount, clamped 0–100.
 */
export function computeParkRisk(
  parkId: string,
  projects: ProjectForPark[],
  incidents: IncidentForPark[],
  investigations: InvestigationForPark[]
): ParkRiskResult {
  const projectIds = new Set(projects.map((p) => p.id));
  const projectCount = projects.length;

  const delayedProjects = projects.filter(
    (p) =>
      (p.completion_percentage ?? 0) < 50 || p.milestone_delayed === true
  ).length;

  const incidentCount = incidents.filter((i) => projectIds.has(i.project_id)).length;
  const investigationCount = investigations.filter((i) => projectIds.has(i.project_id)).length;

  const investmentCommitted = projects.reduce(
    (sum, p) => sum + (Number(p.investment_committed) || 0),
    0
  );
  const investmentRealized = projects.reduce(
    (sum, p) =>
      sum +
      ((Number(p.investment_committed) || 0) * ((p.completion_percentage ?? 0) / 100)),
    0
  );
  const jobsCommitted = projects.reduce(
    (sum, p) => sum + (Number(p.jobs_committed) || 0),
    0
  );
  const jobsRealized = projects.reduce(
    (sum, p) =>
      sum + ((Number(p.jobs_committed) || 0) * ((p.completion_percentage ?? 0) / 100)),
    0
  );

  const investment_realization_pct =
    investmentCommitted > 0
      ? Math.round((investmentRealized / investmentCommitted) * 100)
      : 100;
  const jobs_realization_pct =
    jobsCommitted > 0 ? Math.round((jobsRealized / jobsCommitted) * 100) : 100;

  let riskScore = 0;
  if (projectCount > 0) {
    riskScore =
      (delayedProjects * 10 + incidentCount * 5 + investigationCount * 7) / projectCount;
  }
  riskScore = Math.max(0, Math.min(100, Math.round(riskScore)));

  return {
    park_id: parkId,
    risk_score: riskScore,
    project_count: projectCount,
    delayed_projects: delayedProjects,
    incident_count: incidentCount,
    investigation_count: investigationCount,
    investment_realization_pct,
    jobs_realization_pct,
  };
}

/**
 * Compute park risk when only aggregated park data is available (no per-project list).
 * Use this when you have project_count, delayed_projects, incident_count, investigation_count
 * and realization rates from another source (e.g. park health ranking).
 */
export function computeParkRiskFromAggregates(
  parkId: string,
  projectCount: number,
  delayedProjects: number,
  incidentCount: number,
  investigationCount: number,
  investmentRealizationPct: number,
  jobsRealizationPct: number
): ParkRiskResult {
  let riskScore = 0;
  if (projectCount > 0) {
    riskScore =
      (delayedProjects * 10 + incidentCount * 5 + investigationCount * 7) / projectCount;
  }
  riskScore = Math.max(0, Math.min(100, Math.round(riskScore)));

  return {
    park_id: parkId,
    risk_score: riskScore,
    project_count: projectCount,
    delayed_projects: delayedProjects,
    incident_count: incidentCount,
    investigation_count: investigationCount,
    investment_realization_pct: investmentRealizationPct,
    jobs_realization_pct: jobsRealizationPct,
  };
}
