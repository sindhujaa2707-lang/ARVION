"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { AlertTriangle } from "lucide-react";

interface ProjectItem {
  project_id: string;
  project_name?: string;
  risk_score: number;
  status: string;
}

interface TopRiskProjectsProps {
  items: ProjectItem[];
  loading?: boolean;
  limit?: number;
}

export function TopRiskProjects({ items, loading, limit = 6 }: TopRiskProjectsProps) {
  const router = useRouter();
  const chartData = useMemo(
    () =>
      items.slice(0, limit).map((p) => ({
        name: (p.project_name || p.project_id.slice(0, 8)).slice(0, 12),
        fullName: p.project_name || p.project_id,
        risk: p.risk_score,
        id: p.project_id,
      })),
    [items, limit]
  );

  if (loading) {
    return (
      <div className="card h-80 animate-pulse">
        <div className="h-5 w-24 rounded bg-slate-200" />
        <div className="mt-4 h-48 rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <AlertTriangle className="h-5 w-5 text-danger" />
        <h3 className="card-title">Top risky projects</h3>
      </div>
      <div className="mt-4 h-52">
        {chartData.length === 0 ? (
          <p className="card-desc flex h-full items-center justify-center">No data</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ left: 4, right: 8 }}
              onClick={(state) => {
                const active = state?.activePayload?.[0]?.payload;
                if (active?.id) router.push(`/dashboard/projects/${active.id}`);
              }}
            >
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <YAxis type="category" dataKey="name" width={72} tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <Tooltip
                cursor={{ fill: "rgba(51,65,85,0.3)" }}
                content={({ payload }) =>
                  payload?.[0] ? (
                    <div className="rounded border border-border bg-card px-2 py-1 text-xs text-textPrimary shadow-lg">
                      {payload[0].payload.fullName} — Risk {payload[0].payload.risk} (click to open)
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="risk" name="Risk" radius={[0, 4, 4, 0]} isAnimationActive cursor="pointer">
                {chartData.map((_, i) => (
                  <Cell key={i} fill={chartData[i].risk >= 70 ? "#ef4444" : chartData[i].risk >= 40 ? "#f59e0b" : "#22c55e"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      <ul className="mt-2 space-y-1">
        {chartData.slice(0, 4).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => router.push(`/dashboard/projects/${p.id}`)}
              className="text-left text-xs font-medium text-accent hover:underline"
            >
              {p.fullName} — {p.risk.toFixed(0)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
