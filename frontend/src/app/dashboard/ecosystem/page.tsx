"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  getParkHealthRanking,
  getTopRiskCompanies,
  getContractorRiskPropagation,
  getTopRiskProjects,
} from "@/lib/api";
import { PageSkeleton } from "@/components/ui/LoadingSkeleton";
import { Network } from "lucide-react";

const IndustrialEcosystemGraph = dynamic(
  () => import("@/components/network/IndustrialEcosystemGraph"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[600px] animate-pulse rounded-xl border border-borderSubtle bg-bgCard" />
    ),
  }
);

export default function EcosystemPage() {
  const [parks, setParks] = useState<Array<{ park_id: string; park_name: string; health_score: number }>>([]);
  const [companies, setCompanies] = useState<Array<{ company_id: string; company_name: string; projects_total: number; projects_delayed: number }>>([]);
  const [contractors, setContractors] = useState<Array<{ contractor_id: string; contractor_name: string; contractor_risk_index: number }>>([]);
  const [projects, setProjects] = useState<Array<{ project_id: string; project_name?: string; risk_score: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getParkHealthRanking(),
      getTopRiskCompanies(20),
      getContractorRiskPropagation(),
      getTopRiskProjects(20),
    ])
      .then(([pr, cr, ct, tp]) => {
        setParks(pr.parks ?? []);
        setCompanies(cr.items ?? []);
        setContractors(ct.contractors ?? []);
        setProjects((tp.items ?? []).map((p) => ({ project_id: p.project_id, project_name: p.project_name, risk_score: p.risk_score })));
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load ecosystem data");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <div className="rounded-xl border border-danger bg-danger/10 p-8 text-center text-danger">
        {error}
      </div>
    );
  }

  const companyList = companies;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title flex items-center gap-2">
          <Network className="h-7 w-7 text-accent" />
          Industrial Ecosystem
        </h1>
        <p className="body-muted mt-2 max-w-2xl">
          Explore how industrial parks, companies, projects, and contractors connect. 
          Zoom and drag to navigate; use the minimap for orientation. Hover nodes for details. 
          Edges show Park → Company → Project and Company → Contractor relationships.
        </p>
      </div>

      {/* Legend: node types */}
      <div className="rounded-xl border border-borderSubtle bg-bgCard px-6 py-4 shadow-sm transition-shadow hover:shadow-md">
        <p className="section-title mb-3">Node types</p>
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#3b82f6]" /> Park
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#22c55e]" /> Company
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#ef4444]" /> Project
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#f59e0b]" /> Contractor
          </span>
        </div>
      </div>

      <IndustrialEcosystemGraph
        parks={parks}
        companies={companyList}
        contractors={contractors.map((c) => ({ contractor_id: c.contractor_id, contractor_name: c.contractor_name, contractor_risk_index: c.contractor_risk_index }))}
        projects={projects}
      />
    </div>
  );
}
