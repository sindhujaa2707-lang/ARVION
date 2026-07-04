"use client";

import Link from "next/link";
import clsx from "clsx";

export type AlertSeverity = "critical" | "high" | "medium" | "low";

export interface AlertCardData {
  id: string;
  project_id: string | null;
  alert_type: string;
  risk_score: number;
  reason: string | null;
  recommended_action: string | null;
  status: string;
  project_name?: string;
  company_name?: string;
}

interface AlertCardProps {
  alert: AlertCardData;
}

const ALERT_TYPE_LABELS: Record<string, string> = {
  milestone_delay: "Milestone delay",
  investment_gap: "Investment gap",
  job_gap: "Job gap",
  contractor_risk: "Contractor risk",
};

function severityFromScore(score: number): AlertSeverity {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
}

const severityStyles = {
  critical: {
    border: "border-l-danger",
    bg: "bg-danger/10 dark:bg-danger/20",
    badge: "bg-danger/20 text-danger",
  },
  high: {
    border: "border-l-warning",
    bg: "bg-warning/10 dark:bg-warning/20",
    badge: "bg-warning/20 text-warning",
  },
  medium: {
    border: "border-l-warning/70",
    bg: "bg-amber-50 dark:bg-warning/10",
    badge: "bg-amber-100 text-amber-700 dark:bg-warning/20 dark:text-warning",
  },
  low: {
    border: "border-l-accent",
    bg: "bg-accent/10 dark:bg-accent/20",
    badge: "bg-accent/20 text-accent",
  },
};

export function AlertCard({ alert }: AlertCardProps) {
  const severity = severityFromScore(alert.risk_score);
  const styles = severityStyles[severity];
  const typeLabel = ALERT_TYPE_LABELS[alert.alert_type] ?? alert.alert_type?.replace(/_/g, " ") ?? "Alert";

  return (
    <div
      className={clsx(
        "rounded-xl border border-border bg-card p-6 shadow-lg border-l-4 dark:bg-card dark:text-textPrimary",
        styles.border,
        styles.bg
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={clsx("rounded-full px-2.5 py-0.5 text-xs font-medium capitalize", styles.badge)}>
              {severity}
            </span>
            <span className="card-desc text-xs font-medium">{typeLabel}</span>
            <span className="text-xs font-bold text-textPrimary">
              Score: {alert.risk_score.toFixed(0)}
            </span>
          </div>
          {alert.project_name && (
            <p className="mt-1 text-sm font-medium text-textPrimary">Project: {alert.project_name}</p>
          )}
          {alert.company_name && (
            <p className="card-desc text-sm">Company: {alert.company_name}</p>
          )}
          {alert.reason && (
            <p className="mt-1 text-sm text-textPrimary">{alert.reason}</p>
          )}
          {alert.recommended_action && (
            <p className="mt-2 text-sm font-medium text-accent">
              → {alert.recommended_action}
            </p>
          )}
        </div>
        {alert.project_id && (
          <Link
            href={`/dashboard/projects/${alert.project_id}`}
            className="shrink-0 text-sm font-medium text-accent hover:underline"
          >
            View project →
          </Link>
        )}
      </div>
    </div>
  );
}
