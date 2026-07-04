/**
 * System intelligence: surface critical operational signals across projects, parks, contractors, incidents.
 */

export interface ProjectForSystem {
  project_id: string;
  project_name?: string;
  risk_score: number;
  status?: string;
}

export interface ParkForSystem {
  park_id: string;
  park_name?: string;
  risk_score: number;
}

export interface ContractorForSystem {
  contractor_id: string;
  contractor_name: string;
  risk_score: number;
}

export interface IncidentForSystem {
  id: string;
  project_id?: string;
  title?: string;
  created_at?: string;
  severity?: string;
}

export interface SystemInsights {
  high_risk_projects: ProjectForSystem[];
  high_risk_parks: ParkForSystem[];
  risky_contractors: ContractorForSystem[];
  recent_incidents: IncidentForSystem[];
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isRecent(createdAt: string | undefined): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return !Number.isNaN(t) && Date.now() - t <= SEVEN_DAYS_MS;
}

/**
 * Compute system-level insights: high-risk projects (>=70), high-risk parks (>=60),
 * risky contractors (>=70), and incidents from the last 7 days.
 */
export function computeSystemInsights(
  projects: ProjectForSystem[],
  parks: ParkForSystem[],
  contractors: ContractorForSystem[],
  incidents: IncidentForSystem[]
): SystemInsights {
  const high_risk_projects = projects
    .filter((p) => (p.risk_score ?? 0) >= 70)
    .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0));

  const high_risk_parks = parks
    .filter((p) => (p.risk_score ?? 0) >= 60)
    .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0));

  const risky_contractors = contractors
    .filter((c) => (c.risk_score ?? 0) >= 70)
    .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0));

  const recent_incidents = incidents
    .filter((i) => isRecent(i.created_at))
    .sort((a, b) => {
      const ta = new Date(a.created_at ?? 0).getTime();
      const tb = new Date(b.created_at ?? 0).getTime();
      return tb - ta;
    });

  return {
    high_risk_projects,
    high_risk_parks,
    risky_contractors,
    recent_incidents,
  };
}
