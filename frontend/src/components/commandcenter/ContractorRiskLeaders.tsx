"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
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

interface ContractorRiskLeadersProps {
  contractors: ContractorItem[];
  loading?: boolean;
  limit?: number;
}

export function ContractorRiskLeaders({ contractors, loading, limit = 6 }: ContractorRiskLeadersProps) {
  const router = useRouter();
  const chartData = useMemo(
    () =>
      [...contractors]
        .sort((a, b) => b.contractor_risk_index - a.contractor_risk_index)
        .slice(0, limit)
        .map((c) => ({
          name: c.contractor_name.length > 14 ? c.contractor_name.slice(0, 14) + "…" : c.contractor_name,
          fullName: c.contractor_name,
          risk: c.contractor_risk_index,
          delayed: c.delayed_projects,
          id: c.contractor_id,
        })),
    [contractors, limit]
  );

  if (loading) {
    return (
      <div className="card h-80 animate-pulse">
        <div className="h-5 w-36 rounded bg-slate-200" />
        <div className="mt-4 h-48 rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Users className="h-5 w-5 text-textSecondary" />
        <h3 className="card-title">Contractors causing delays</h3>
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
                if (active?.id) router.push("/dashboard/contractors");
              }}
            >
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <Tooltip
                cursor={{ fill: "rgba(51,65,85,0.3)" }}
                content={({ payload }) =>
                  payload?.[0] ? (
                    <div className="rounded border border-border bg-card px-2 py-1 text-xs text-textPrimary shadow-lg">
                      {payload[0].payload.fullName} — Risk {payload[0].payload.risk.toFixed(0)} · {payload[0].payload.delayed} delayed (click to open)
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="risk" name="Risk index" radius={[0, 4, 4, 0]} isAnimationActive cursor="pointer">
                {chartData.map((_, i) => (
                  <Cell key={i} fill={chartData[i].risk >= 70 ? "#ef4444" : chartData[i].risk >= 40 ? "#f59e0b" : "#22c55e"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
