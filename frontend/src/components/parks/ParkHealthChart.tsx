"use client";

import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { CHART_AXIS_COLOR, chartTooltipStyle } from "@/styles/charts";

interface ParkRow {
  park_id: string;
  park_name: string;
  health_score: number;
}

interface ParkHealthChartProps {
  parks: ParkRow[];
}

export function ParkHealthChart({ parks }: ParkHealthChartProps) {
  const chartData = useMemo(
    () =>
      [...parks]
        .sort((a, b) => b.health_score - a.health_score)
        .slice(0, 12)
        .map((p) => ({
          name: p.park_name.length > 14 ? p.park_name.slice(0, 14) + "…" : p.park_name,
          score: p.health_score,
        })),
    [parks]
  );

  if (chartData.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-ds-md dark:bg-card dark:text-textPrimary">
      <h3 className="section-title border-b border-border pb-3">Park Health Ranking</h3>
      <div className="mt-4 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ left: 8, right: 8 }}>
            <XAxis dataKey="name" stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={chartTooltipStyle}
              content={({ payload }) =>
                payload?.[0] ? (
                  <div className="rounded border border-border bg-card px-2 py-1 text-xs text-textPrimary">
                    {payload[0].payload.name} — {payload[0].payload.score.toFixed(1)}
                  </div>
                ) : null
              }
            />
            <Bar dataKey="score" name="Health" radius={[4, 4, 0, 0]} isAnimationActive>
              {chartData.map((_, i) => (
                <Cell
                  key={i}
                  fill={
                    chartData[i].score >= 70
                      ? "#22c55e"
                      : chartData[i].score >= 50
                      ? "#eab308"
                      : "#ef4444"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
