"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/Card";
import { CHART_GRID_STROKE, CHART_AXIS_COLOR, chartTooltipStyle } from "@/styles/charts";

interface DelayedTrendChartProps {
  delayedProjects: number;
  totalProjects: number;
}

export function DelayedTrendChart({ delayedProjects, totalProjects }: DelayedTrendChartProps) {
  const onTrack = Math.max(0, totalProjects - delayedProjects);
  const data = [
    { name: "On track", count: onTrack, fill: "#22c55e" },
    { name: "Delayed", count: delayedProjects, fill: "#ef4444" },
  ];

  return (
    <Card title="Project status" subtitle="On track vs delayed (bar)">
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 20, left: 20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
            <XAxis dataKey="name" stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <YAxis stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="count" name="Projects" radius={[6, 6, 0, 0]} isAnimationActive />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
