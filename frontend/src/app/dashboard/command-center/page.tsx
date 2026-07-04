"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import {
  getExecutiveSummary,
  getNationalRiskMap,
  getEarlyWarnings,
  getInsights,
  getTopRiskProjects,
  getContractorRiskPropagation,
  getStateRiskHeatmap,
} from "@/lib/api";
import { buildIncidentsFromAlerts } from "@/lib/incidents";
import { computeSystemInsights } from "@/lib/systemIntelligence";
import { CommandCenterStats } from "@/components/commandcenter/CommandCenterStats";
import { EventTimeline } from "@/components/events/EventTimeline";
import { TopRiskProjects } from "@/components/commandcenter/TopRiskProjects";
import { ContractorRiskLeaders } from "@/components/commandcenter/ContractorRiskLeaders";
import { LastUpdated } from "@/components/ui/LastUpdated";
import { SystemHealthPanel } from "@/components/system/SystemHealthPanel";
import { SystemIntelligencePanel } from "@/components/system/SystemIntelligencePanel";
import { DashboardSkeleton } from "@/components/ui/DashboardSkeleton";

const REFRESH_MS = 30000;

const NationalRiskMapView = dynamic(
  () => import("@/components/maps/NationalRiskMap").then((m) => m.NationalRiskMapView),
  { ssr: false, loading: () => <div className="rounded-xl border border-borderSubtle bg-bgCard min-h-[520px] animate-pulse" /> }
);

function InsightsPanel({
  insights,
  loading,
}: {
  insights: Array<{ text: string; category: string; severity?: string }>;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-borderSubtle bg-bgCard h-80 animate-pulse p-6 shadow-sm">
        <div className="h-5 w-24 rounded bg-bgSurface" />
        <div className="mt-4 space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded bg-bgSurface/60" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard h-full min-h-[320px] p-6 shadow-sm transition-shadow hover:shadow-md">
      <h3 className="section-title border-b border-borderSubtle pb-3">AI Insights</h3>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
        {insights.length === 0 ? (
          <p className="card-desc py-4 text-center">No insights</p>
        ) : (
          insights.slice(0, 6).map((ins, i) => (
            <div
              key={i}
              className={`rounded-lg border-l-4 px-3 py-2 ${
                ins.severity === "high"
                  ? "border-danger bg-danger/10"
                  : ins.severity === "medium"
                  ? "border-warning bg-warning/10"
                  : "border-borderSubtle bg-bgSurface/40"
              }`}
            >
              <p className="text-sm dark:text-textPrimary">{ins.text}</p>
              <p className="card-desc mt-0.5 capitalize">{ins.category}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function CommandCenterPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getExecutiveSummary>> | null>(null);
  const [states, setStates] = useState<Awaited<ReturnType<typeof getNationalRiskMap>>["states"]>([]);
  const [alerts, setAlerts] = useState<Awaited<ReturnType<typeof getEarlyWarnings>>["alerts"]>([]);
  const [insights, setInsights] = useState<Awaited<ReturnType<typeof getInsights>>["insights"]>([]);
  const [topProjects, setTopProjects] = useState<Awaited<ReturnType<typeof getTopRiskProjects>>["items"]>([]);
  const [contractors, setContractors] = useState<Awaited<ReturnType<typeof getContractorRiskPropagation>>["contractors"]>([]);
  const [heatmapParks, setHeatmapParks] = useState<Array<{ park_id: string; park_name: string; avg_risk_score: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());
  const prevCriticalCount = useRef(0);

  const fetchAll = useCallback(() => {
    Promise.all([
      getExecutiveSummary(),
      getNationalRiskMap(),
      getEarlyWarnings(),
      getInsights(),
      getTopRiskProjects(10),
      getContractorRiskPropagation(),
      getStateRiskHeatmap(),
    ])
      .then(([s, nm, ew, ins, tp, cr, heatmap]) => {
        setSummary(s);
        setStates(nm.states ?? []);
        const newAlerts = ew.alerts ?? [];
        setAlerts(newAlerts);
        setInsights(ins.insights ?? []);
        setTopProjects(tp.items ?? []);
        setContractors(cr.contractors ?? []);
        setHeatmapParks(heatmap.parks ?? []);
        setError(null);
        setLastUpdated(new Date());
        const critical = newAlerts.filter((a) => a.risk_score >= 80);
        if (critical.length > prevCriticalCount.current) {
          toast.error(`Critical project delay detected (${critical.length} critical alert${critical.length > 1 ? "s" : ""})`);
        }
        prevCriticalCount.current = critical.length;
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load");
      })
      .finally(() => setLoading(false));
  }, []);

  const systemInsights = useMemo(() => {
    const projectNames: Record<string, string> = {};
    const incidents = buildIncidentsFromAlerts(alerts, projectNames, new Set());
    const projects = (topProjects ?? []).map((p) => ({
      project_id: p.project_id,
      project_name: p.project_name,
      risk_score: p.risk_score ?? 0,
    }));
    const parks = (heatmapParks ?? []).map((p) => ({
      park_id: p.park_id,
      park_name: p.park_name,
      risk_score: p.avg_risk_score ?? 0,
    }));
    const contractorsList = (contractors ?? []).map((c) => ({
      contractor_id: c.contractor_id,
      contractor_name: c.contractor_name,
      risk_score: c.contractor_risk_index ?? 0,
    }));
    const incidentsForSystem = incidents.map((i) => ({
      id: i.id,
      project_id: i.project_id,
      title: i.title,
      created_at: i.created_at,
      severity: i.severity,
    }));
    return computeSystemInsights(projects, parks, contractorsList, incidentsForSystem);
  }, [topProjects, heatmapParks, contractors, alerts]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const id = setInterval(fetchAll, REFRESH_MS);
    return () => clearInterval(id);
  }, [fetchAll]);

  if (loading && !summary) return <DashboardSkeleton />;
  if (error) {
    return (
      <div className="rounded-xl border border-danger bg-danger/10 p-8 text-center text-danger dark:bg-danger/20">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">National Industrial Development Command Center</h1>
          <p className="body-muted mt-1">Live monitoring · Auto-refresh every 30s</p>
        </div>
        <LastUpdated timestamp={lastUpdated} />
      </div>

      <CommandCenterStats summary={summary} />

      <SystemHealthPanel
        projectsMonitored={summary?.total_projects ?? 0}
        activeAlerts={alerts.length}
        lastUpdated={lastUpdated}
      />

      <SystemIntelligencePanel insights={systemInsights} loading={loading} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="min-h-[520px] w-full lg:col-span-2">
          <NationalRiskMapView states={states} />
        </div>
        <div className="min-h-[320px]">
          <EventTimeline loading={loading} useMockData />
        </div>
        <div>
          <InsightsPanel insights={insights} loading={loading} />
        </div>
        <div>
          <TopRiskProjects items={topProjects} loading={loading} limit={8} />
        </div>
        <div>
          <ContractorRiskLeaders contractors={contractors} loading={loading} limit={8} />
        </div>
      </div>
    </div>
  );
}
