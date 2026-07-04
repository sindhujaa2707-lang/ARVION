"use client";

import { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { CHART_GRID_STROKE, CHART_AXIS_COLOR, chartTooltipStyle, CHART_SERIES_RISK, CHART_SERIES_DELAY } from "@/styles/charts";

interface DelayTrendChartProps {
  totalProjects: number;
  delayedProjects: number;
  /** Optional: label for the chart */
  title?: string;
}

/** Builds synthetic trend data (last 6 months) from current delayed ratio for visualization. */
function buildTrendData(total: number, delayed: number): Array<{ month: string; delayRate: number; delayed: number; onTrack: number }> {
  const ratio = total > 0 ? delayed / total : 0;
  const months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
  return months.map((month, i) => {
    const progress = (i + 1) / months.length;
    const trendRate = Math.min(1, ratio * 0.5 + ratio * 0.5 * progress);
    const d = Math.round(total * trendRate);
    return {
      month,
      delayRate: Math.round(trendRate * 100),
      delayed: d,
      onTrack: total - d,
    };
  });
}

export function DelayTrendChart({ totalProjects, delayedProjects, title = "Delay rate over time" }: DelayTrendChartProps) {
  const data = useMemo(
    () => buildTrendData(totalProjects, delayedProjects),
    [totalProjects, delayedProjects]
  );

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-ds-md dark:bg-card dark:text-textPrimary">
      <h3 className="section-title border-b border-border pb-2">{title}</h3>
      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: 8, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
            <XAxis dataKey="month" stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <YAxis stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={chartTooltipStyle}
              labelStyle={{ color: "#f8fafc" }}
              formatter={(value: number) => [value, ""]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.month}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="delayRate"
              name="Delay rate %"
              stroke={CHART_SERIES_RISK}
              strokeWidth={2}
              dot={{ r: 4 }}
              isAnimationActive
            />
            <Line
              type="monotone"
              dataKey="delayed"
              name="Delayed projects"
              stroke={CHART_SERIES_DELAY}
              strokeWidth={2}
              dot={{ r: 4 }}
              isAnimationActive
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
