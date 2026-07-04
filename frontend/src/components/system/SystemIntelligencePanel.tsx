"use client";

import Link from "next/link";
import type { SystemInsights } from "@/lib/systemIntelligence";
import { AlertTriangle, Factory, Users, Activity } from "lucide-react";

const MAX_ITEMS = 3;

interface SystemIntelligencePanelProps {
  insights: SystemInsights;
  loading?: boolean;
}

export function SystemIntelligencePanel({ insights, loading }: SystemIntelligencePanelProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm">
        <div className="h-5 w-48 rounded bg-bgSurface" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-bgSurface/60" />
          ))}
        </div>
      </div>
    );
  }

  const sections = [
    {
      title: "High Risk Projects",
      icon: AlertTriangle,
      items: insights.high_risk_projects.slice(0, MAX_ITEMS),
      render: (p: { project_id: string; project_name?: string; risk_score: number }) => (
        <Link
          key={p.project_id}
          href={`/dashboard/projects/${p.project_id}`}
          className="block rounded-lg border border-borderSubtle bg-bgSurface/40 px-3 py-2 text-sm transition hover:bg-bgSurface hover:border-danger/30"
        >
          <span className="font-medium text-textPrimary">
            {p.project_name ?? p.project_id.slice(0, 8)}
          </span>
          <span className="ml-2 text-xs text-danger">Risk {p.risk_score}</span>
        </Link>
      ),
      empty: "No high-risk projects",
    },
    {
      title: "High Risk Parks",
      icon: Factory,
      items: insights.high_risk_parks.slice(0, MAX_ITEMS),
      render: (p: { park_id: string; park_name?: string; risk_score: number }) => (
        <Link
          key={p.park_id}
          href={`/dashboard/parks?park_id=${encodeURIComponent(p.park_id)}`}
          className="block rounded-lg border border-borderSubtle bg-bgSurface/40 px-3 py-2 text-sm transition hover:bg-bgSurface hover:border-warning/30"
        >
          <span className="font-medium text-textPrimary">
            {p.park_name ?? p.park_id.slice(0, 8)}
          </span>
          <span className="ml-2 text-xs text-warning">Risk {p.risk_score}</span>
        </Link>
      ),
      empty: "No high-risk parks",
    },
    {
      title: "Risky Contractors",
      icon: Users,
      items: insights.risky_contractors.slice(0, MAX_ITEMS),
      render: (c: { contractor_id: string; contractor_name: string; risk_score: number }) => (
        <Link
          key={c.contractor_id}
          href={`/dashboard/contractors/${c.contractor_id}`}
          className="block rounded-lg border border-borderSubtle bg-bgSurface/40 px-3 py-2 text-sm transition hover:bg-bgSurface hover:border-danger/30"
        >
          <span className="font-medium text-textPrimary">{c.contractor_name}</span>
          <span className="ml-2 text-xs text-danger">Risk {c.risk_score}</span>
        </Link>
      ),
      empty: "No risky contractors",
    },
    {
      title: "Recent Incidents",
      icon: Activity,
      items: insights.recent_incidents.slice(0, MAX_ITEMS),
      render: (i: { id: string; title?: string; created_at?: string; project_id?: string | null }) => (
        <Link
          key={i.id}
          href={i.project_id ? `/dashboard/projects/${i.project_id}` : "/dashboard/incidents"}
          className="block rounded-lg border border-borderSubtle bg-bgSurface/40 px-3 py-2 text-sm transition hover:bg-bgSurface"
        >
          <span className="font-medium text-textPrimary">{i.title ?? "Incident"}</span>
          {i.created_at && (
            <span className="ml-2 text-xs text-textMuted">
              {new Date(i.created_at).toLocaleDateString()}
            </span>
          )}
        </Link>
      ),
      empty: "No recent incidents",
    },
  ];

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm">
      <h2 className="section-title border-b border-borderSubtle pb-2">System Intelligence</h2>
      <p className="body-muted mt-1">Key operational signals across the authority</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {sections.map(({ title, icon: Icon, items, render, empty }) => (
          <div key={title} className="rounded-lg border border-borderSubtle bg-bgSurface/30 p-3">
            <div className="mb-2 flex items-center gap-2">
              <Icon className="h-4 w-4 text-textMuted" />
              <span className="card-title text-textSecondary">{title}</span>
            </div>
            <div className="space-y-1.5">
              {items.length === 0 ? (
                <p className="body-muted text-xs">{empty}</p>
              ) : (
                items.map((item) => render(item as any))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
