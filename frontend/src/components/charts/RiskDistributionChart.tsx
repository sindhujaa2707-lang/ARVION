"use client";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card } from "@/components/ui/Card";
import { chartTooltipStyle } from "@/styles/charts";

interface RiskDistributionChartProps {
  onTrack: number;
  delayed: number;
  highRisk: number;
}

const COLORS = ["#22C55E", "#F59E0B", "#EF4444"];

export function RiskDistributionChart({ onTrack, delayed, highRisk }: RiskDistributionChartProps) {
  const data = [
    { name: "On track", value: onTrack, fill: COLORS[0] },
    { name: "Delayed", value: delayed, fill: COLORS[1] },
    { name: "High risk", value: highRisk, fill: COLORS[2] },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <Card title="Project risk distribution" subtitle="By status">
        <div className="flex h-72 items-center justify-center text-textSecondary">
          No project data for risk distribution.
        </div>
      </Card>
    );
  }

  return (
    <Card title="Project risk distribution" subtitle="By status (donut)">
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={70}
              outerRadius={110}
              paddingAngle={2}
              dataKey="value"
              nameKey="name"
              isAnimationActive
            >
              {data.map((_, i) => (
                <Cell key={i} fill={data[i].fill} />
              ))}
            </Pie>
            <Tooltip contentStyle={chartTooltipStyle} formatter={(v: number) => [v, "Projects"]} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
