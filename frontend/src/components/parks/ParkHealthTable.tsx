"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { Table, TableRow, TableCell, StatusBadge } from "@/components/ui/Table";

export interface ParkHealthRow {
  park_id: string;
  park_name: string;
  health_score: number;
  project_completion_rate: number;
  average_project_delay: number;
  investment_realization_rate: number;
  job_creation_rate: number;
  inspection_violations: number;
}

interface ParkHealthTableProps {
  parks: ParkHealthRow[];
}

const columns = [
  { key: "park", label: "Park", align: "left" as const },
  { key: "completion", label: "Completion %", align: "right" as const },
  { key: "investment", label: "Investment", align: "right" as const },
  { key: "jobs", label: "Jobs", align: "right" as const },
  { key: "delay", label: "Delay (days)", align: "right" as const },
  { key: "health", label: "Health Score", align: "right" as const },
];

export function ParkHealthTable({ parks }: ParkHealthTableProps) {
  const sorted = useMemo(
    () => [...parks].sort((a, b) => b.health_score - a.health_score),
    [parks]
  );

  const healthVariant = (score: number): "success" | "warning" | "danger" =>
    score >= 70 ? "success" : score >= 50 ? "warning" : "danger";

  return (
    <Card title="Park health ranking" subtitle="Sorted by health score" noPadding>
      <Table columns={columns}>
        {sorted.map((p) => (
          <TableRow key={p.park_id}>
            <TableCell>
              <span className="font-medium text-textPrimary">{p.park_name}</span>
            </TableCell>
            <TableCell align="right" className="text-textSecondary">
              {(p.project_completion_rate * 100).toFixed(1)}%
            </TableCell>
            <TableCell align="right" className="text-textSecondary">
              {p.investment_realization_rate.toFixed(1)}%
            </TableCell>
            <TableCell align="right" className="text-textSecondary">
              {p.job_creation_rate.toFixed(1)}%
            </TableCell>
            <TableCell align="right" className="text-textSecondary">
              {p.average_project_delay}
            </TableCell>
            <TableCell align="right">
              <StatusBadge variant={healthVariant(p.health_score)}>
                {p.health_score.toFixed(1)}
              </StatusBadge>
            </TableCell>
          </TableRow>
        ))}
      </Table>
    </Card>
  );
}
