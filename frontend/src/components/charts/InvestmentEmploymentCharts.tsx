"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card } from "@/components/ui/Card";
import { CHART_GRID_STROKE, CHART_AXIS_COLOR, chartTooltipStyle, CHART_SERIES_INVESTMENT, CHART_SERIES_JOBS } from "@/styles/charts";

interface InvestmentEmploymentChartsProps {
  investmentCommitted: number;
  investmentRealized: number;
  jobsCommitted: number;
  jobsCreated: number;
}

export function InvestmentEmploymentCharts({
  investmentCommitted,
  investmentRealized,
  jobsCommitted,
  jobsCreated,
}: InvestmentEmploymentChartsProps) {
  const investmentData = [
    { name: "Committed", value: investmentCommitted / 1e7, fill: CHART_SERIES_INVESTMENT },
    { name: "Realized", value: investmentRealized / 1e7, fill: CHART_SERIES_JOBS },
  ];
  const jobsData = [
    { name: "Promised", value: jobsCommitted, fill: CHART_SERIES_INVESTMENT },
    { name: "Created", value: jobsCreated, fill: CHART_SERIES_JOBS },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Investment realization" subtitle="Committed vs realized (₹ Crore)">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={investmentData} layout="vertical" margin={{ left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
              <XAxis type="number" unit=" Cr" tickFormatter={(v) => `${v}`} stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={80} stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(v: number) => [`₹${v?.toFixed(1)} Cr`, ""]} />
              <Legend />
              <Bar dataKey="value" name="₹ Crore" radius={[0, 4, 4, 0]} isAnimationActive />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card title="Employment impact" subtitle="Jobs promised vs created">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={jobsData} layout="vertical" margin={{ left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
              <XAxis type="number" stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={80} stroke={CHART_AXIS_COLOR} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Legend />
              <Bar dataKey="value" name="Jobs" radius={[0, 4, 4, 0]} isAnimationActive />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
