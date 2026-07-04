"use client";

import { useEffect, useState, useMemo } from "react";
import {
  getTopRiskProjects,
  getTopRiskCompanies,
  getTopPerformingParks,
  getInvestmentRealization,
  getExecutiveSummary,
  getEmploymentImpact,
} from "@/lib/api";
import { PageSkeleton } from "@/components/ui/LoadingSkeleton";
import { DelayTrendChart } from "@/components/charts/DelayTrendChart";
import { InvestmentTrendChart } from "@/components/charts/InvestmentTrendChart";
import { EmploymentTrendChart } from "@/components/charts/EmploymentTrendChart";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

export default function AnalyticsPage() {
  const [topProjects, setTopProjects] = useState<Array<{ project_id: string; project_name?: string; risk_score: number; status: string }>>([]);
  const [topCompanies, setTopCompanies] = useState<Array<{ company_id: string; company_name: string; delivery_reliability: number; projects_total: number; projects_delayed: number }>>([]);
  const [topParks, setTopParks] = useState<Array<{ park_id: string; park_name: string; health_score: number; project_completion_rate: number }>>([]);
  const [investment, setInvestment] = useState<{ investment_realization_rate: number } | null>(null);
  const [summary, setSummary] = useState<{ total_projects: number; delayed_projects: number; total_investment_realized: number; total_investment_committed: number; jobs_created: number; jobs_committed: number } | null>(null);
  const [employment, setEmployment] = useState<{ job_realization_rate: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getTopRiskProjects(10),
      getTopRiskCompanies(10),
      getTopPerformingParks(10),
      getInvestmentRealization(),
      getExecutiveSummary(),
      getEmploymentImpact(),
    ])
      .then(([p, c, parks, inv, sum, emp]) => {
        setTopProjects(p.items ?? []);
        setTopCompanies(c.items ?? []);
        setTopParks(parks.items ?? []);
        setInvestment(inv);
        setSummary(sum);
        setEmployment(emp);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load analytics");
      })
      .finally(() => setLoading(false));
  }, []);

  const projectChartData = useMemo(
    () =>
      topProjects.slice(0, 8).map((p) => ({
        name: p.project_name ?? p.project_id.slice(0, 8),
        risk: p.risk_score,
      })),
    [topProjects]
  );
  const companyChartData = useMemo(
    () =>
      topCompanies.slice(0, 8).map((c) => ({
        name: c.company_name.length > 15 ? c.company_name.slice(0, 15) + "…" : c.company_name,
        delayed: c.projects_delayed,
        total: c.projects_total,
      })),
    [topCompanies]
  );
  const parkChartData = useMemo(
    () =>
      topParks.slice(0, 8).map((p) => ({
        name: p.park_name.length > 12 ? p.park_name.slice(0, 12) + "…" : p.park_name,
        health: p.health_score,
        completion: Math.round(p.project_completion_rate * 100),
      })),
    [topParks]
  );

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <div className="card border-red-200 bg-red-50 p-8 text-center text-red-700 dark:border-danger dark:bg-danger/10 dark:text-danger">{error}</div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Advanced analytics</h1>
        <p className="body-muted mt-1">Top risky projects, companies, parks, trend analytics, and investment utilization.</p>
      </div>

      {investment && (
        <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
          <h2 className="section-title">Investment utilization</h2>
          <p className="mt-2 text-3xl font-semibold text-accent">{investment.investment_realization_rate.toFixed(1)}%</p>
          <p className="body-muted">Overall realization rate</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {summary && (
          <DelayTrendChart totalProjects={summary.total_projects} delayedProjects={summary.delayed_projects} />
        )}
        {investment && (
          <InvestmentTrendChart realizationRate={investment.investment_realization_rate} />
        )}
        {employment && (
          <EmploymentTrendChart realizationRate={employment.job_realization_rate} />
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
          <h2 className="section-title">Top risky projects</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectChartData} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} />
                <Legend />
                <Bar dataKey="risk" name="Risk score" fill="#ef4444" radius={[0, 4, 4, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {topProjects.slice(0, 5).map((p) => (
              <Link
                key={p.project_id}
                href={`/dashboard/projects/${p.project_id}`}
                className="block text-sm text-accent hover:underline"
              >
                {p.project_name ?? p.project_id.slice(0, 8)}… — Risk {p.risk_score.toFixed(0)}
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
          <h2 className="section-title">Companies with most delays</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={companyChartData} margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} />
                <Legend />
                <Bar dataKey="delayed" name="Delayed" fill="#ef4444" radius={[4, 4, 0, 0]} isAnimationActive />
                <Bar dataKey="total" name="Total projects" fill="#94a3b8" radius={[4, 4, 0, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
        <h2 className="section-title">Parks with highest health score</h2>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={parkChartData} margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} />
              <Legend />
              <Bar dataKey="health" name="Health score" fill="#22c55e" radius={[4, 4, 0, 0]} isAnimationActive />
              <Bar dataKey="completion" name="Completion %" fill="#3B82F6" radius={[4, 4, 0, 0]} isAnimationActive />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-borderSubtle overflow-hidden bg-bgCard">
        <h2 className="section-title border-b border-borderSubtle bg-bgSurface/40 px-6 py-3">Contractor risk</h2>
        <p className="body-muted px-6 py-2">View the full contractor risk network on the Contractors page.</p>
      </div>
    </div>
  );
}
