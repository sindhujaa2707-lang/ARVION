"use client";

import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Users } from "lucide-react";

interface ContractorItem {
  contractor_id: string;
  contractor_name: string;
  projects_per_contractor: number;
  delayed_projects: number;
  average_risk_score: number;
  contractor_risk_index: number;
}

interface RiskPropagationPanelProps {
  contractors: ContractorItem[];
  loading?: boolean;
  limit?: number;
}

export function RiskPropagationPanel({ contractors, loading, limit = 8 }: RiskPropagationPanelProps) {
  const chartData = useMemo(
    () =>
      [...contractors]
        .sort((a, b) => b.delayed_projects - a.delayed_projects)
        .slice(0, limit)
        .map((c) => ({
          name: c.contractor_name.length > 16 ? c.contractor_name.slice(0, 16) + "…" : c.contractor_name,
          fullName: c.contractor_name,
          delayed: c.delayed_projects,
          risk: c.average_risk_score.toFixed(1),
          projects: c.projects_per_contractor,
        })),
    [contractors, limit]
  );

  if (loading) {
    return (
      <div className="card h-80 animate-pulse">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="mt-4 h-52 rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
        <Users className="h-5 w-5 text-red-600" />
        <h3 className="font-semibold text-slate-900 dark:text-slate-100">Top Contractors Causing Delays</h3>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Delayed projects · Avg risk score
      </p>
      <div className="mt-4 h-64">
        {chartData.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-slate-500">No data</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 4, right: 8 }}>
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 10 }} />
              <Tooltip
                content={({ payload }) =>
                  payload?.[0] ? (
                    <div className="rounded bg-slate-800 px-2 py-1 text-xs text-white">
                      {payload[0].payload.fullName}
                      <br />
                      Delayed: {payload[0].payload.delayed} · Risk: {payload[0].payload.risk}
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="delayed" name="Delayed projects" radius={[0, 4, 4, 0]} fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
