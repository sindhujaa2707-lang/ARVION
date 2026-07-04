"use client";

import { useEffect, useState, useMemo } from "react";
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
import { ContractorRiskFlow } from "@/components/network/ContractorRiskFlow";
import { RiskPropagationPanel } from "@/components/network/RiskPropagationPanel";
import { Card } from "@/components/ui/Card";
import { Table, TableRow, TableCell } from "@/components/ui/Table";
import { ListPageSkeleton } from "@/components/ui/ListPageSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Users, Eye } from "lucide-react";
import type { ContractorNode } from "@/components/network/ContractorRiskFlow";

export default function ContractorsPage() {
  const [contractors, setContractors] = useState<ContractorNode[]>([]);
  const [contractorProjects, setContractorProjects] = useState<Record<string, string[]>>({});
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [investigations, setInvestigations] = useState<Array<{ project_id: string }>>([]);
  const [highRiskProjectIds, setHighRiskProjectIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const openInvIds = new Set<string>();
    Promise.all([
      getAuthority().catch(() => null),
      getContractorRiskPropagation().then((d) => d.contractors ?? []).catch(() => []),
      getContractorProjects().then((r) => {
        const map: Record<string, string[]> = {};
        (r.items ?? []).forEach((i) => {
          map[i.contractor_id] = i.project_ids ?? [];
        });
        return map;
      }).catch(() => ({})),
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getInvestigations().then((list) => {
        list.forEach((i) => {
          if (i.status !== "closed") openInvIds.add(i.project_id);
        });
        return list;
      }).catch(() => []),
      getTopRiskProjects(200).then((r) => new Set((r.items ?? []).map((p) => p.project_id))).catch(() => new Set<string>()),
    ])
      .then(([auth, list, cp, alerts, invs, hrIds]) => {
        setContractors(list);
        setContractorProjects(cp);
        setHighRiskProjectIds(hrIds);
        setInvestigations(invs.map((i) => ({ project_id: i.project_id })));
        const projectNames: Record<string, string> = {};
        const incidentsList = buildIncidentsFromAlerts(alerts, projectNames, openInvIds);
        setIncidents(incidentsList);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load");
        setContractors([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const riskResults = useMemo(() => {
    const projects = Array.from(highRiskProjectIds).map((id) => ({
      id: id,
      high_risk: true,
    }));
    return contractors.map((c) => {
      const projectIds = contractorProjects[c.contractor_id] ?? [];
      const result = computeContractorRisk(
        c as ContractorInput,
        projectIds,
        incidents.map((i) => ({ id: i.id, project_id: i.project_id, severity: i.severity })),
        investigations,
        projects
      );
      return { contractor: c, risk: result };
    });
  }, [contractors, contractorProjects, incidents, investigations, highRiskProjectIds]);

  if (loading) return <ListPageSkeleton />;
  if (error) {
    return (
      <div className="space-y-8">
        <h1 className="page-title">Contractor risk network</h1>
        <div className="rounded-xl border border-danger bg-danger/10 p-6 text-danger">{error}</div>
      </div>
    );
  }

  if (contractors.length === 0) {
    return (
      <div className="space-y-8">
        <h1 className="page-title">Contractor risk network</h1>
        <p className="body-muted mt-1">Risk propagation across contractors and projects.</p>
        <EmptyState icon={Users} title="No contractors found" description="No contractor risk data available yet." />
      </div>
    );
  }

  const riskIndicatorClass = (score: number) => {
    const band = riskBand(score);
    if (band === "low") return "bg-success/20 text-success";
    if (band === "medium") return "bg-warning/20 text-warning";
    return "bg-danger/20 text-danger";
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Contractor risk network</h1>
        <p className="body-muted mt-1">
          Risk scoring from delays, incidents, and investigations. Green 0–30, Amber 31–60, Red 61–100.
        </p>
      </div>

      <Card title="Contractor risk table" subtitle="Risk score, delayed projects, incidents, investigations." noPadding>
        <Table
          columns={[
            { key: "contractor", label: "Contractor" },
            { key: "risk_score", label: "Risk Score" },
            { key: "delayed", label: "Delayed Projects" },
            { key: "incidents", label: "Incident Count" },
            { key: "investigations", label: "Investigations" },
            { key: "actions", label: "Actions", align: "right" },
          ]}
        >
          {riskResults.map(({ contractor, risk }) => (
            <TableRow key={contractor.contractor_id}>
              <TableCell>
                <Link
                  href={`/dashboard/contractors/${contractor.contractor_id}`}
                  className="font-medium text-textPrimary hover:text-accent hover:underline"
                >
                  {contractor.contractor_name}
                </Link>
              </TableCell>
              <TableCell>
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${riskIndicatorClass(risk.risk_score)}`}>
                  {risk.risk_score}
                </span>
              </TableCell>
              <TableCell className="text-textSecondary">{risk.delayed_projects}</TableCell>
              <TableCell className="text-textSecondary">{risk.incident_count}</TableCell>
              <TableCell className="text-textSecondary">{risk.investigation_count}</TableCell>
              <TableCell align="right">
                <Link
                  href={`/dashboard/contractors/${contractor.contractor_id}`}
                  className="inline-flex items-center gap-1 rounded bg-accent/20 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/30"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      </Card>

      <div className="card">
        <ContractorRiskFlow contractors={contractors} />
      </div>
      <RiskPropagationPanel contractors={contractors} limit={10} />
    </div>
  );
}
