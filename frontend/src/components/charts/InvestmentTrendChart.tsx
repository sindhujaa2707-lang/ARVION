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
import { CHART_GRID_STROKE, CHART_AXIS_COLOR, chartTooltipStyle, CHART_SERIES_INVESTMENT } from "@/styles/charts";

interface InvestmentTrendChartProps {
  /** Current realization rate 0-100 */
  realizationRate: number;
  title?: string;
}

function buildTrendData(rate: number): Array<{ month: string; rate: number }> {
  const months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
  return months.map((month, i) => {
    const progress = (i + 1) / months.length;
    const trendRate = Math.min(100, rate * 0.4 + rate * 0.6 * progress);
    return { month, rate: Math.round(trendRate) };
  });
}

export function InvestmentTrendChart({ realizationRate, title = "Investment realization trend" }: InvestmentTrendChartProps) {
  const data = useMemo(() => buildTrendData(realizationRate), [realizationRate]);

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-ds-md dark:bg-card dark:text-textPrimary">
      <h3 className="section-title border-b border-border pb-2">{title}</h3>
      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: 8, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
            <XAxis dataKey="month" stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={chartTooltipStyle} labelStyle={{ color: "#f8fafc" }}
              formatter={(value: number) => [`${value}%`, "Realization"]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="rate"
              name="Realization %"
              stroke={CHART_SERIES_INVESTMENT}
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
