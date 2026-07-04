"use client";

import { useEffect, useState, useMemo } from "react";
import { getEarlyWarnings, getInvestigations } from "@/lib/api";

export type TimelineSeverity = "success" | "warning" | "critical" | "informational";

export interface ProjectTimelineEvent {
  id: string;
  timestamp: string; // ISO or display string
  eventType: string;
  title: string;
  description: string;
  severity: TimelineSeverity;
  sortKey: number; // for sorting
}

const MAX_ENTRIES = 30;

const severityDotClass: Record<TimelineSeverity, string> = {
  success: "bg-success",
  warning: "bg-warning",
  critical: "bg-danger",
  informational: "bg-accent",
};

function parseDate(d: string | undefined): number {
  if (!d) return 0;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

interface ProjectTimelineProps {
  projectId: string;
  project?: {
    milestones?: Array<{
      id?: string;
      milestone_name?: string;
      planned_date?: string;
      actual_date?: string;
      status?: string;
    }>;
    commitment?: { investment_committed?: number; jobs_committed?: number };
    allocation?: { project_name?: string };
  };
  /** When provided (e.g. from a unified events API), use these instead of fetching. */
  events?: ProjectTimelineEvent[] | null;
}

export function ProjectTimeline({ projectId, project, events: externalEvents }: ProjectTimelineProps) {
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<Array<{
    id: string;
    project_id: string | null;
    alert_type: string;
    risk_score: number;
    reason: string | null;
    recommended_action: string | null;
    status: string;
    created_at?: string;
  }>>([]);
  const [investigations, setInvestigations] = useState<Array<{
    id: string;
    project_id: string;
    status: string;
    priority: string;
    created_at: string;
    updated_at: string;
    resolution_notes: string | null;
  }>>([]);

  useEffect(() => {
    if (externalEvents !== undefined) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getInvestigations({ project_id: projectId }).catch(() => []),
    ])
      .then(([a, inv]) => {
        setAlerts(a.filter((x) => x.project_id === projectId));
        setInvestigations(inv);
      })
      .finally(() => setLoading(false));
  }, [projectId, externalEvents]);

  const events = useMemo((): ProjectTimelineEvent[] => {
    if (externalEvents !== undefined) {
      return (externalEvents ?? []).slice(0, MAX_ENTRIES);
    }
    const out: ProjectTimelineEvent[] = [];
    const milestones = project?.milestones ?? [];

    // Investment committed (synthetic from project commitment)
    if (project?.commitment) {
      out.push({
        id: `commitment-${projectId}`,
        timestamp: new Date().toISOString().slice(0, 10),
        eventType: "investment_committed",
        title: "Investment committed",
        description: `₹${Number(project.commitment.investment_committed ?? 0).toLocaleString()} committed, ${project.commitment.jobs_committed ?? 0} jobs committed`,
        severity: "informational",
        sortKey: Date.now() - 1e10, // place near start of timeline when no date
      });
    }

    // Milestones
    milestones.forEach((m, i) => {
      const actual = m.actual_date ?? m.planned_date;
      const status = (m.status ?? "").toLowerCase();
      const isCompleted = status === "completed";
      const isDelayed = status === "delayed";
      out.push({
        id: `milestone-${m.id ?? i}-${m.milestone_name ?? ""}`,
        timestamp: actual || new Date().toISOString(),
        eventType: isCompleted ? "milestone_achieved" : isDelayed ? "milestone_missed" : "milestone_planned",
        title: isCompleted ? "Milestone achieved" : isDelayed ? "Milestone missed" : "Milestone planned",
        description: `${m.milestone_name ?? "Milestone"} — Planned: ${m.planned_date ?? "—"}, Actual: ${m.actual_date ?? "—"}`,
        severity: isCompleted ? "success" : isDelayed ? "critical" : "informational",
        sortKey: parseDate(actual) || parseDate(m.planned_date) || 0,
      });
    });

    // Early warnings (alerts)
    alerts.forEach((a) => {
      const created = (a as { created_at?: string }).created_at ?? new Date().toISOString();
      const isCritical = a.risk_score >= 70;
      out.push({
        id: `alert-${a.id}`,
        timestamp: created,
        eventType: a.alert_type ?? "alert",
        title: a.alert_type === "contractor_delay" ? "Contractor delay detected" : a.risk_score >= 70 ? "Risk score increased" : "Alert",
        description: a.reason ?? a.recommended_action ?? `${a.alert_type} — Risk ${a.risk_score}`,
        severity: isCritical ? "critical" : "warning",
        sortKey: parseDate(created),
      });
    });

    // Investigations
    investigations.forEach((inv) => {
      out.push({
        id: `inv-${inv.id}`,
        timestamp: inv.created_at,
        eventType: "investigation_opened",
        title: "Investigation opened",
        description: `Status: ${inv.status}, Priority: ${inv.priority}${inv.resolution_notes ? ` — ${inv.resolution_notes.slice(0, 80)}` : ""}`,
        severity: inv.status === "closed" ? "success" : "warning",
        sortKey: parseDate(inv.created_at),
      });
      if (inv.updated_at && inv.updated_at !== inv.created_at && inv.status === "closed") {
        out.push({
          id: `inv-updated-${inv.id}`,
          timestamp: inv.updated_at,
          eventType: "mitigation_recorded",
          title: "Mitigation action recorded",
          description: inv.resolution_notes ?? "Investigation closed",
          severity: "informational",
          sortKey: parseDate(inv.updated_at),
        });
      }
    });

    out.sort((a, b) => b.sortKey - a.sortKey);
    return out.slice(0, MAX_ENTRIES);
  }, [externalEvents, projectId, project?.milestones, project?.commitment, alerts, investigations]);

  if (loading) {
    return (
      <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm">
        <h2 className="section-title border-b border-borderSubtle pb-2">Project timeline</h2>
        <p className="body-muted mt-1">Operational history and events</p>
        <div className="mt-4 flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-4 border-b border-borderSubtle py-3">
              <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-bgSurface" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="h-3 w-16 rounded bg-bgSurface/60" />
                <div className="h-4 w-48 rounded bg-bgSurface/40" />
                <div className="h-3 w-full max-w-xs rounded bg-bgSurface/30" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm">
      <h2 className="section-title border-b border-borderSubtle pb-2">Project timeline</h2>
      <p className="body-muted mt-1">Operational history and events</p>
      <div className="mt-4 flex flex-col gap-2">
        {events.length === 0 ? (
          <p className="body-muted py-8 text-center">No timeline activity yet.</p>
        ) : (
          <div className="relative">
            <div
              className="absolute left-[5px] top-5 bottom-5 w-px bg-borderSubtle"
              aria-hidden
            />
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex gap-4 rounded-md border-b border-borderSubtle px-2 py-3 transition last:border-b-0 hover:bg-bgSurface"
              >
                <div className="relative z-10 flex shrink-0 items-start pt-0.5">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${severityDotClass[ev.severity]}`}
                    aria-hidden
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-textMuted">{formatTimestamp(ev.timestamp)}</p>
                  <p className="text-sm font-medium text-textPrimary">{ev.title}</p>
                  <p className="text-sm text-textSecondary">{ev.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
