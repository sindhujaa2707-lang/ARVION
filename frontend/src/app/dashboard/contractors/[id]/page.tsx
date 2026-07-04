"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  getContractorRiskPropagation,
  getContractorProjects,
  getEarlyWarnings,
  getInvestigations,
  getAuthority,
  getTopRiskProjects,
} from "@/lib/api";
import { buildIncidentsFromAlerts } from "@/lib/incidents";
import { computeContractorRisk, riskBand } from "@/lib/contractorRisk";
import type { ContractorInput } from "@/lib/contractorRisk";
import type { Incident } from "@/lib/incidents";
import { Card } from "@/components/ui/Card";
import { PageSkeleton } from "@/components/ui/LoadingSkeleton";
import type { ContractorNode } from "@/components/network/ContractorRiskFlow";
import { Users, ArrowLeft, FolderKanban, AlertTriangle, SearchCheck } from "lucide-react";

export default function ContractorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [contractor, setContractor] = useState<ContractorNode | null>(null);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [riskResult, setRiskResult] = useState<{
    risk_score: number;
    delayed_projects: number;
    incident_count: number;
    investigation_count: number;
    avg_delay_days: number;
  } | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [investigations, setInvestigations] = useState<Array<{ id: string; project_id: string; status: string; priority: string; created_at: string }>>([]);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    const openInvIds = new Set<string>();
    Promise.all([
      getAuthority().catch(() => null),
      getContractorRiskPropagation().then((d) => d.contractors ?? []).catch(() => []),
      getContractorProjects().then((r) => {
        const item = (r.items ?? []).find((i) => i.contractor_id === id);
        return item?.project_ids ?? [];
      }).catch(() => []),
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getInvestigations().then((list) => {
        list.forEach((i) => {
          if (i.status !== "closed") openInvIds.add(i.project_id);
        });
        return list;
      }).catch(() => []),
      getTopRiskProjects(200).then((r) => {
        const names: Record<string, string> = {};
        (r.items ?? []).forEach((p) => {
          names[p.project_id] = p.project_name ?? p.project_id.slice(0, 8);
        });
        setProjectNames(names);
        return new Set((r.items ?? []).map((p) => p.project_id));
      }).catch(() => new Set<string>()),
    ])
      .then(([auth, list, pids, alerts, invs, hrIds]) => {
        const c = list.find((x) => x.contractor_id === id) ?? null;
        setContractor(c);
        setProjectIds(pids);
        setInvestigations(invs);
        const projectNamesMap: Record<string, string> = {};
        const incidentsList = buildIncidentsFromAlerts(alerts, projectNamesMap, openInvIds);
        setIncidents(incidentsList);
        if (c) {
          const projects = Array.from(hrIds).map((pid) => ({ id: pid, high_risk: true }));
          const result = computeContractorRisk(
            c as ContractorInput,
            pids,
            incidentsList.map((i) => ({ id: i.id, project_id: i.project_id, severity: i.severity })),
            invs.map((i) => ({ project_id: i.project_id })),
            projects
          );
          setRiskResult(result);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [id, router]);

  const contractorIncidents = useMemo(
    () => incidents.filter((i) => projectIds.includes(i.project_id)),
    [incidents, projectIds]
  );
  const contractorInvestigations = useMemo(
    () => investigations.filter((i) => projectIds.includes(i.project_id)),
    [investigations, projectIds]
  );

  const timelineEvents = useMemo(() => {
    const out: Array<{ id: string; date: string; type: string; title: string; description: string; projectId?: string }> = [];
    contractorIncidents.forEach((i) => {
      out.push({
        id: `inc-${i.id}`,
        date: i.created_at,
        type: "incident",
        title: i.title,
        description: i.description,
        projectId: i.project_id,
      });
    });
    contractorInvestigations.forEach((inv) => {
      out.push({
        id: `inv-${inv.id}`,
        date: inv.created_at,
        type: "investigation",
        title: "Investigation opened",
        description: `Status: ${inv.status}, Priority: ${inv.priority}`,
        projectId: inv.project_id,
      });
    });
    out.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return out.slice(0, 30);
  }, [contractorIncidents, contractorInvestigations]);

  if (loading && !contractor) return <PageSkeleton />;
  if (error) {
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-danger bg-danger/10 p-6 text-danger">{error}</div>
        <Link href="/dashboard/contractors" className="text-sm font-medium text-accent hover:underline">
          ← Back to contractors
        </Link>
      </div>
    );
  }

  if (!contractor) {
    return (
      <div className="space-y-8">
        <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 text-center text-textSecondary">
          Contractor not found.
        </div>
        <Link href="/dashboard/contractors" className="text-sm font-medium text-accent hover:underline">
          ← Back to contractors
        </Link>
      </div>
    );
  }

  const band = riskResult ? riskBand(riskResult.risk_score) : "medium";
  const riskClass =
    band === "low" ? "bg-success/20 text-success" : band === "medium" ? "bg-warning/20 text-warning" : "bg-danger/20 text-danger";

  return (
    <div className="space-y-8">
      <Link
        href="/dashboard/contractors"
        className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to contractors
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Users className="h-7 w-7 text-textSecondary" />
            {contractor.contractor_name}
          </h1>
          <p className="body-muted mt-1">
            {contractor.projects_per_contractor} project(s) · Delayed: {contractor.delayed_projects}
          </p>
        </div>
        {riskResult && (
          <span className={`rounded-full px-4 py-2 text-lg font-semibold ${riskClass}`}>
            Risk score: {riskResult.risk_score}
          </span>
        )}
      </div>

      {riskResult && (
        <Card title="Risk score breakdown" subtitle="Factors contributing to contractor risk.">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <dt className="text-xs font-medium uppercase text-textMuted">Risk score</dt>
              <dd className="text-2xl font-semibold text-textPrimary">{riskResult.risk_score}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-textMuted">Delayed projects</dt>
              <dd className="text-2xl font-semibold text-textPrimary">{riskResult.delayed_projects}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-textMuted">Incidents</dt>
              <dd className="text-2xl font-semibold text-textPrimary">{riskResult.incident_count}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-textMuted">Investigations</dt>
              <dd className="text-2xl font-semibold text-textPrimary">{riskResult.investigation_count}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-textMuted">Avg delay (days)</dt>
              <dd className="text-2xl font-semibold text-textPrimary">{riskResult.avg_delay_days}</dd>
            </div>
          </dl>
        </Card>
      )}

      <Card title="Projects worked on" subtitle="Projects linked to this contractor.">
        {projectIds.length === 0 ? (
          <p className="body-muted py-4">No projects linked.</p>
        ) : (
          <ul className="space-y-2">
            {projectIds.slice(0, 20).map((pid) => (
              <li key={pid}>
                <Link
                  href={`/dashboard/projects/${pid}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-bgSurface/50 px-3 py-2 text-sm text-textPrimary transition hover:bg-bgSurface hover:border-accent/50"
                >
                  <FolderKanban className="h-4 w-4" />
                  {projectNames[pid] ?? pid.slice(0, 8)}
                </Link>
              </li>
            ))}
            {projectIds.length > 20 && (
              <p className="body-muted text-sm">+ {projectIds.length - 20} more</p>
            )}
          </ul>
        )}
      </Card>

      {contractorIncidents.length > 0 && (
        <Card title="Incidents linked" subtitle="Critical incidents on this contractor's projects.">
          <ul className="space-y-2">
            {contractorIncidents.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-bgSurface/40 px-4 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-textPrimary">{i.title}</p>
                  <p className="text-xs text-textSecondary">{i.description}</p>
                </div>
                <Link
                  href={`/dashboard/incidents/${i.project_id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  View incident
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {contractorInvestigations.length > 0 && (
        <Card title="Investigations linked" subtitle="Investigations on this contractor's projects.">
          <ul className="space-y-2">
            {contractorInvestigations.map((inv) => (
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

      <Card title="Timeline" subtitle="Contractor-related events (incidents and investigations).">
        {timelineEvents.length === 0 ? (
          <p className="body-muted py-4">No timeline activity yet.</p>
        ) : (
          <div className="space-y-2">
            {timelineEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex gap-4 rounded-md border-b border-borderSubtle px-2 py-3 last:border-b-0 hover:bg-bgSurface/50"
              >
                <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent mt-1.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-textMuted">
                    {new Date(ev.date).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="text-sm font-medium text-textPrimary">{ev.title}</p>
                  <p className="text-sm text-textSecondary">{ev.description}</p>
                  {ev.projectId && (
                    <Link
                      href={`/dashboard/projects/${ev.projectId}`}
                      className="mt-1 inline-block text-xs font-medium text-accent hover:underline"
                    >
                      View project →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
