"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  getEarlyWarnings,
  getInvestigations,
  getTopRiskProjects,
  api,
} from "@/lib/api";
import { buildIncidentsFromAlerts, type Incident } from "@/lib/incidents";
import { PageSkeleton } from "@/components/ui/LoadingSkeleton";
import { Card } from "@/components/ui/Card";
import { ProjectTimeline } from "@/components/projects/ProjectTimeline";
import { AlertTriangle, ArrowLeft, FolderKanban, SearchCheck, Activity } from "lucide-react";

export default function IncidentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [incident, setIncident] = useState<Incident | null>(null);
  const [project, setProject] = useState<any>(null);
  const [investigations, setInvestigations] = useState<Array<{
    id: string;
    project_id: string;
    status: string;
    priority: string;
    created_at: string;
    resolution_notes: string | null;
  }>>([]);
  const [alerts, setAlerts] = useState<Array<{
    id: string;
    project_id: string | null;
    alert_type: string;
    risk_score: number;
    reason: string | null;
    recommended_action: string | null;
    status: string;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    Promise.all([
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getTopRiskProjects(100).then((r) => {
        const map: Record<string, string> = {};
        (r.items ?? []).forEach((p) => {
          map[p.project_id] = p.project_name || p.project_id.slice(0, 8);
        });
        return map;
      }).catch(() => ({})),
      getInvestigations({ project_id: id }).then((list) => list).catch(() => []),
      api(`/api/projects/${id}`).catch(() => null),
    ])
      .then(([a, projectNames, invs, proj]) => {
        setAlerts(a);
        setInvestigations(invs);
        setProject(proj);
        const openInvIds = new Set(
          invs.filter((i) => i.status !== "closed").map((i) => i.project_id)
        );
        const incidents = buildIncidentsFromAlerts(a, projectNames, openInvIds);
        const found = incidents.find((i) => i.id === id) ?? null;
        setIncident(found);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [id, router]);

  const projectAlerts = useMemo(
    () => alerts.filter((a) => a.project_id === id),
    [alerts, id]
  );

  if (loading && !incident) return <PageSkeleton />;
  if (error) {
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-danger bg-danger/10 p-6 text-danger">{error}</div>
        <Link href="/dashboard/incidents" className="text-sm font-medium text-accent hover:underline">
          ← Back to incidents
        </Link>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 text-center text-textSecondary">
          Incident not found. It may have been resolved or the project has no active alerts.
        </div>
        <Link href="/dashboard/incidents" className="text-sm font-medium text-accent hover:underline">
          ← Back to incidents
        </Link>
      </div>
    );
  }

  const severityClass =
    incident.severity === "critical"
      ? "bg-danger/20 text-danger"
      : incident.severity === "warning"
      ? "bg-warning/20 text-warning"
      : "bg-accent/20 text-accent";
  const statusClass =
    incident.status === "resolved"
      ? "bg-success/20 text-success"
      : incident.status === "investigating"
      ? "bg-warning/20 text-warning"
      : "bg-danger/20 text-danger";

  return (
    <div className="space-y-8">
      <Link
        href="/dashboard/incidents"
        className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to incidents
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <AlertTriangle className="h-7 w-7 text-warning" />
            {incident.title}
          </h1>
          <p className="body-muted mt-1">
            Project: {id.slice(0, 8)}… · {incident.alert_count ?? 0} related alert(s)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${severityClass}`}>
            {incident.severity}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}>
            {incident.status}
          </span>
        </div>
      </div>

      <Card title="Incident summary" subtitle="Description and metadata">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase text-textMuted">Created</dt>
            <dd className="text-sm text-textPrimary">
              {incident.created_at
                ? new Date(incident.created_at).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-textMuted">Resolved</dt>
            <dd className="text-sm text-textPrimary">
              {incident.resolved_at
                ? new Date(incident.resolved_at).toLocaleString("en-IN")
                : "—"}
            </dd>
          </div>
        </dl>
        <div className="mt-4">
          <dt className="text-xs font-medium uppercase text-textMuted">Description</dt>
          <dd className="mt-1 text-sm text-textSecondary">{incident.description || "—"}</dd>
        </div>
      </Card>

      <Card title="Linked project" subtitle="View project details and event timeline">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/dashboard/projects/${incident.project_id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-bgSurface/50 px-4 py-2 text-sm font-medium text-textPrimary transition hover:bg-bgSurface hover:border-accent/50"
          >
            <FolderKanban className="h-4 w-4" />
            Open project
          </Link>
          <Link
            href={`/dashboard/projects/${incident.project_id}#timeline`}
            className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-bgSurface/50 px-4 py-2 text-sm font-medium text-textPrimary transition hover:bg-bgSurface hover:border-accent/50"
          >
            <Activity className="h-4 w-4" />
            Event timeline
          </Link>
        </div>
      </Card>

      {projectAlerts.length > 0 && (
        <Card title="Related events" subtitle="Early warnings grouped into this incident">
          <ul className="space-y-2">
            {projectAlerts.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-bgSurface/40 px-4 py-2"
              >
                <span className="text-sm text-textPrimary">
                  {a.reason || a.alert_type} — Risk {a.risk_score}
                </span>
                <span className="text-xs text-textMuted">{a.alert_type}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {investigations.length > 0 && (
        <Card title="Related investigations" subtitle="Investigations for this project">
          <ul className="space-y-2">
            {investigations.map((inv) => (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-bgSurface/40 px-4 py-2"
              >
                <span className="text-sm text-textPrimary">
                  {inv.status} · Priority {inv.priority}
                </span>
                <Link
                  href="/dashboard/investigations"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  <SearchCheck className="h-3.5 w-3.5" />
                  View investigations
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div>
        <h2 className="section-title mb-2">Timeline</h2>
        <p className="body-muted mb-4">
          Project event timeline (milestones, alerts, investigations).
        </p>
        <ProjectTimeline projectId={id} project={project} />
      </div>
    </div>
  );
}
