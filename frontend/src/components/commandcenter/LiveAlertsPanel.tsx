"use client";

import Link from "next/link";
import { Bell } from "lucide-react";

export interface AlertItem {
  id: string;
  project_id: string | null;
  alert_type: string;
  risk_score: number;
  reason: string | null;
  recommended_action: string | null;
  status: string;
}

interface LiveAlertsPanelProps {
  alerts: AlertItem[];
  loading?: boolean;
}

function severityFromScore(score: number): "critical" | "high" | "medium" | "low" {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
}

const severityStyles = {
  critical: "border-l-critical bg-critical/15",
  high: "border-l-warning bg-warning/10 dark:bg-warning/20",
  medium: "border-l-warning/80 bg-warning/10",
  low: "border-l-accent bg-accent/10 dark:bg-accent/20",
};

export function LiveAlertsPanel({ alerts, loading }: LiveAlertsPanelProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-borderSubtle bg-bgCard h-80 animate-pulse p-6 shadow-sm">
        <div className="h-5 w-32 rounded bg-bgSurface" />
        <div className="mt-4 space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded bg-bgSurface/60" />
          ))}
        </div>
      </div>
    );
  }

  const sorted = [...alerts].sort((a, b) => b.risk_score - a.risk_score).slice(0, 8);

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard h-full min-h-[320px] p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Bell className="h-5 w-5 text-warning" />
        <h3 className="card-title">Live alerts</h3>
        <span className="ml-auto rounded-full bg-bgSurface/60 px-2 py-0.5 text-xs font-medium text-textSecondary">
          {alerts.length} active
        </span>
      </div>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
        {sorted.length === 0 ? (
          <p className="card-desc py-8 text-center">No active alerts</p>
        ) : (
          sorted.map((a) => {
            const severity = severityFromScore(a.risk_score);
            return (
              <div
                key={a.id}
                className={`rounded-lg border-l-4 px-3 py-2 ${severityStyles[severity]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="card-desc text-xs font-medium uppercase">
                    {a.alert_type?.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs font-bold text-textPrimary">
                    {a.risk_score.toFixed(0)}
                  </span>
                </div>
                {a.reason && (
                  <p className="card-desc mt-0.5 truncate text-sm text-textPrimary">{a.reason}</p>
                )}
                {a.project_id && (
                  <Link
                    href={`/dashboard/projects/${a.project_id}`}
                    className="mt-1 inline-block text-xs font-medium text-accent hover:underline"
                  >
                    View project →
                  </Link>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
