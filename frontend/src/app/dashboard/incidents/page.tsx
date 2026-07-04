"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  getEarlyWarnings,
  getTopRiskProjects,
  getInvestigations,
} from "@/lib/api";
import { buildIncidentsFromAlerts, type Incident, type IncidentSeverity, type IncidentStatus } from "@/lib/incidents";
import { ListPageSkeleton } from "@/components/ui/ListPageSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Table, TableRow, TableCell, StatusBadge } from "@/components/ui/Table";
import { AlertTriangle, Eye } from "lucide-react";

const severityVariant: Record<IncidentSeverity, "danger" | "warning" | "neutral"> = {
  critical: "danger",
  warning: "warning",
  info: "neutral",
};

const statusVariant: Record<IncidentStatus, "danger" | "warning" | "success"> = {
  open: "danger",
  investigating: "warning",
  resolved: "success",
};

export default function IncidentsPage() {
  const [alerts, setAlerts] = useState<Array<{ id: string; project_id: string | null; alert_type: string; risk_score: number; reason: string | null; recommended_action: string | null; status: string; created_at?: string }>>([]);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [investigations, setInvestigations] = useState<Array<{ project_id: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");

  useEffect(() => {
    Promise.all([
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getTopRiskProjects(100).then((r) => {
        const map: Record<string, string> = {};
        (r.items ?? []).forEach((p) => {
          map[p.project_id] = p.project_name || p.project_id.slice(0, 8);
        });
        return map;
      }).catch(() => ({})),
      getInvestigations().then((list) => list.map((i) => ({ project_id: i.project_id, status: i.status }))).catch(() => []),
    ])
      .then(([a, names, invs]) => {
        setAlerts(a);
        setProjectNames(names);
        setInvestigations(invs);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const openInvestigationProjectIds = useMemo(
    () => new Set(investigations.filter((i) => i.status !== "closed").map((i) => i.project_id)),
    [investigations]
  );

  const incidents = useMemo(
    () => buildIncidentsFromAlerts(alerts, projectNames, openInvestigationProjectIds),
    [alerts, projectNames, openInvestigationProjectIds]
  );

  const filtered = useMemo(() => {
    if (!statusFilter) return incidents;
    return incidents.filter((i) => i.status === statusFilter);
  }, [incidents, statusFilter]);

  if (loading) return <ListPageSkeleton />;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <AlertTriangle className="h-7 w-7 text-warning" />
            Incidents
          </h1>
          <p className="body-muted mt-1">
            Operational incidents grouped by project. Track major problems and link to investigations.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger bg-danger/10 px-4 py-3 text-danger">
          {error}
        </div>
      )}

      <Card
        title="Incident list"
        subtitle="Simulated from early warnings; grouped by project."
        noPadding
      >
        <div className="border-b border-borderSubtle px-6 py-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-borderSubtle bg-bgSurface px-3 py-1.5 text-sm text-textPrimary"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={AlertTriangle}
              title="No incidents detected"
              description="Incidents are derived from early warnings. When multiple alerts occur for a project, they appear here."
            />
          </div>
        ) : (
          <Table
            columns={[
              { key: "incident", label: "Incident" },
              { key: "project", label: "Project" },
              { key: "severity", label: "Severity" },
              { key: "status", label: "Status" },
              { key: "created", label: "Created" },
              { key: "actions", label: "Actions", align: "right" },
            ]}
          >
            {filtered.map((inc) => (
              <TableRow key={inc.id}>
                <TableCell>
                  <Link
                    href={`/dashboard/incidents/${inc.id}`}
                    className="font-medium text-textPrimary hover:text-accent hover:underline"
                  >
                    {inc.title}
                  </Link>
                </TableCell>
                <TableCell>
                  <span className="text-textSecondary">
                    Project: {projectNames[inc.project_id] || inc.project_id.slice(0, 8)}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusBadge variant={severityVariant[inc.severity]}>
                    {inc.severity}
                  </StatusBadge>
                </TableCell>
                <TableCell>
                  <StatusBadge variant={statusVariant[inc.status]}>
                    {inc.status}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-textSecondary">
                  {inc.created_at
                    ? new Date(inc.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </TableCell>
                <TableCell align="right">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/dashboard/projects/${inc.project_id}`}
                      className="inline-flex items-center gap-1 rounded bg-bgSurface px-2 py-1 text-xs font-medium text-textSecondary hover:bg-bgSurface/80 hover:text-textPrimary"
                    >
                      Project
                    </Link>
                    <Link
                      href={`/dashboard/incidents/${inc.id}`}
                      className="inline-flex items-center gap-1 rounded bg-accent/20 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/30"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
