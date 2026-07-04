/**
 * Incident entity (frontend type).
 * Incidents are currently simulated from early warnings; later from a unified API.
 */
export type IncidentSeverity = "critical" | "warning" | "info";
export type IncidentStatus = "open" | "investigating" | "resolved";

export interface Incident {
  id: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  project_id: string;
  park_id: string | null;
  created_at: string;
  resolved_at: string | null;
  description: string;
  /** Alert IDs that were grouped into this incident (for detail view). */
  alert_ids?: string[];
  /** Raw alert count for this project. */
  alert_count?: number;
}

export type AlertLike = {
  id: string;
  project_id: string | null;
  alert_type: string;
  risk_score: number;
  reason: string | null;
  recommended_action: string | null;
  status: string;
  created_at?: string;
};

/**
 * Build simulated incidents from early warnings: group by project_id.
 * Multiple critical/warning events for the same project become one incident.
 */
export function buildIncidentsFromAlerts(
  alerts: AlertLike[],
  projectNames: Record<string, string>,
  projectIdsWithOpenInvestigation: Set<string>
): Incident[] {
  const byProject = new Map<string, AlertLike[]>();
  for (const a of alerts) {
    if (!a.project_id) continue;
    const list = byProject.get(a.project_id) || [];
    list.push(a);
    byProject.set(a.project_id, list);
  }

  const incidents: Incident[] = [];
  for (const [project_id, list] of byProject.entries()) {
    const sorted = [...list].sort((a, b) => {
      const ta = (a as AlertLike & { created_at?: string }).created_at
        ? new Date((a as AlertLike & { created_at: string }).created_at).getTime()
        : 0;
      const tb = (b as AlertLike & { created_at?: string }).created_at
        ? new Date((b as AlertLike & { created_at: string }).created_at).getTime()
        : 0;
      return tb - ta;
    });
    const maxRisk = Math.max(...list.map((a) => a.risk_score), 0);
    const severity: IncidentSeverity =
      maxRisk >= 70 ? "critical" : maxRisk >= 40 ? "warning" : "info";
    const hasOpenInv = projectIdsWithOpenInvestigation.has(project_id);
    const status: IncidentStatus = hasOpenInv ? "investigating" : "open";
    const first = sorted[0];
    const title =
      first.reason?.slice(0, 60) ||
      (first.alert_type === "contractor_delay"
        ? "Contractor delay"
        : first.alert_type === "investment_delay"
        ? "Investment lag"
        : first.alert_type === "milestone_missed"
        ? "Milestone missed"
        : "Project delay");
    const projectLabel = projectNames[project_id] || `Project ${project_id.slice(0, 8)}`;
    incidents.push({
      id: project_id,
      title: title.length > 50 ? title.slice(0, 47) + "…" : title,
      severity,
      status,
      project_id,
      park_id: null,
      created_at: (first as AlertLike & { created_at?: string }).created_at || new Date().toISOString(),
      resolved_at: null,
      description: list.map((a) => a.reason || a.alert_type).filter(Boolean).join(" · ") || "—",
      alert_ids: list.map((a) => a.id),
      alert_count: list.length,
    });
  }
  incidents.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return incidents;
}
