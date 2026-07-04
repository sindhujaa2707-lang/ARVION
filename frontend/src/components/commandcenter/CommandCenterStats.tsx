"use client";

import { useMemo } from "react";
import { MetricCounter } from "@/components/ui/MetricCounter";
import { Building2, AlertTriangle, TrendingUp, IndianRupee, Users } from "lucide-react";

interface Summary {
  total_projects: number;
  delayed_projects: number;
  high_risk_projects: number;
  total_investment_committed: number;
  total_investment_realized: number;
  jobs_committed: number;
  jobs_created: number;
}

interface CommandCenterStatsProps {
  summary: Summary | null;
}

export function CommandCenterStats({ summary }: CommandCenterStatsProps) {
  const invPct = useMemo(() => {
    if (!summary?.total_investment_committed) return 0;
    return Math.round((summary.total_investment_realized / summary.total_investment_committed) * 100);
  }, [summary]);

  const jobsPct = useMemo(() => {
    if (!summary?.jobs_committed) return 0;
    return Math.round((summary.jobs_created / summary.jobs_committed) * 100);
  }, [summary]);

  if (!summary) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="card animate-pulse">
            <div className="h-4 w-16 rounded bg-slate-200" />
            <div className="mt-2 h-8 w-20 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    );
  }

  const items = [
    { label: "Total Projects", value: summary.total_projects, icon: Building2, color: "text-slate-700 dark:text-textSecondary" },
    { label: "Delayed Projects", value: summary.delayed_projects, icon: AlertTriangle, color: "text-amber-600 dark:text-warning" },
    { label: "High Risk", value: summary.high_risk_projects, icon: AlertTriangle, color: "text-red-600 dark:text-danger" },
    { label: "Investment Realization", value: invPct, suffix: "%", icon: IndianRupee, color: "text-accent" },
    { label: "Jobs Creation", value: jobsPct, suffix: "%", icon: Users, color: "text-success" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      {items.map(({ label, value, icon: Icon, color, suffix = "" }) => (
        <div key={label} className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="card-desc text-xs font-medium uppercase tracking-wide">{label}</p>
              <p className={`mt-1 text-2xl font-bold ${color}`}>
                <MetricCounter value={value} suffix={suffix} />
              </p>
            </div>
            <Icon className={`h-8 w-8 opacity-80 ${color}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
