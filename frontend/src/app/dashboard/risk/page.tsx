"use client";

import { useEffect, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { getNationalRiskMap } from "@/lib/api";
import { PageSkeleton } from "@/components/ui/LoadingSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { LastUpdated } from "@/components/ui/LastUpdated";
import { Card } from "@/components/ui/Card";
import { Map, AlertTriangle, Building2, TrendingUp } from "lucide-react";

type StateRisk = { state: string; total_projects: number; delayed_projects: number; avg_risk_score: number };

const NationalRiskMapView = dynamic(
  () => import("@/components/maps/NationalRiskMap").then((m) => m.NationalRiskMapView),
  { ssr: false, loading: () => <div className="min-h-[520px] animate-pulse rounded-xl border border-borderSubtle bg-bgCard" /> }
);

export default function RiskMapPage() {
  const [states, setStates] = useState<StateRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());

  useEffect(() => {
    getNationalRiskMap()
      .then((d) => {
        setStates(d.states ?? []);
        setLastUpdated(new Date());
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load risk map");
        setStates([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const summary = useMemo(() => {
    const totalProjects = states.reduce((s, x) => s + x.total_projects, 0);
    const totalDelayed = states.reduce((s, x) => s + x.delayed_projects, 0);
    const highRiskStates = states.filter((s) => s.avg_risk_score >= 70).length;
    return { totalProjects, totalDelayed, highRiskStates, stateCount: states.length };
  }, [states]);

  const topRiskStates = useMemo(
    () => [...states].sort((a, b) => b.avg_risk_score - a.avg_risk_score).slice(0, 8),
    [states]
  );

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <Card title="Error">
        <p className="body-muted">{error}</p>
      </Card>
    );
  }

  if (states.length === 0) {
    return (
      <div className="space-y-section">
        <div>
          <h1 className="page-title">Risk Map</h1>
          <p className="body-muted mt-1">Geographic view of industrial risk by state.</p>
        </div>
        <EmptyState icon={Map} title="No state data" description="No state-level risk data available yet." />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">National Risk Map</h1>
          <p className="body-muted mt-1">
            State-wise industrial risk. Click a state to filter parks. Hover for details.
          </p>
        </div>
        <LastUpdated timestamp={lastUpdated} />
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Card noPadding className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-bgSurface/60 p-2">
              <Map className="h-5 w-5 text-textSecondary" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-textSecondary">States</p>
              <p className="text-xl font-semibold text-textPrimary">{summary.stateCount}</p>
            </div>
          </div>
        </Card>
        <Card noPadding className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-bgSurface/60 p-2">
              <Building2 className="h-5 w-5 text-textSecondary" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-textSecondary">Total projects</p>
              <p className="text-xl font-semibold text-textPrimary">{summary.totalProjects}</p>
            </div>
          </div>
        </Card>
        <Card noPadding className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-bgSurface/60 p-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-textSecondary">Delayed</p>
              <p className="text-xl font-semibold text-textPrimary">{summary.totalDelayed}</p>
            </div>
          </div>
        </Card>
        <Card noPadding className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-danger/20 p-2">
              <TrendingUp className="h-5 w-5 text-danger" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-textSecondary">High-risk states</p>
              <p className="text-xl font-semibold text-textPrimary">{summary.highRiskStates}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Legend */}
      <Card title="Risk levels" subtitle="Color scale for state risk score">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 rounded" style={{ backgroundColor: "#22c55e" }} />
            <span className="text-sm text-textSecondary">Low (0–39)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 rounded" style={{ backgroundColor: "#f59e0b" }} />
            <span className="text-sm text-textSecondary">Medium (40–69)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 rounded" style={{ backgroundColor: "#ef4444" }} />
            <span className="text-sm text-textSecondary">High (70+)</span>
          </div>
        </div>
      </Card>

      {/* Map */}
      <NationalRiskMapView states={states} />

      {/* Top risk states panel */}
      {topRiskStates.length > 0 && (
        <Card
          title="Top risk states"
          subtitle="States with highest average risk score. Click to filter parks."
        >
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {topRiskStates.map((s) => (
              <a
                key={s.state}
                href={`/dashboard/parks?state=${encodeURIComponent(s.state)}`}
                className="rounded-lg border border-borderSubtle bg-bgSurface/30 p-4 transition hover:border-accent/50 hover:bg-bgSurface/60"
              >
                <p className="font-medium text-textPrimary">{s.state}</p>
                <p className="text-sm text-textSecondary">
                  {s.total_projects} projects · {s.delayed_projects} delayed
                </p>
                <p className="mt-1 text-sm font-semibold text-textPrimary">
                  Risk: {s.avg_risk_score.toFixed(1)}
                </p>
              </a>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
