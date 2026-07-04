"use client";

import type { ParkRiskResult } from "@/lib/parkIntelligence";
import { MapPin, FolderKanban, AlertTriangle, IndianRupee, Users, SearchCheck } from "lucide-react";

interface ParkIntelligenceCardProps {
  result: ParkRiskResult;
  parkName?: string;
  /** When true, apply high-risk styling (red border/background). */
  highRisk?: boolean;
}

function riskColor(score: number): string {
  if (score >= 70) return "text-danger";
  if (score >= 40) return "text-warning";
  return "text-success";
}

function riskBg(score: number): string {
  if (score >= 70) return "bg-danger/10 border-danger/30";
  if (score >= 40) return "bg-warning/10 border-warning/30";
  return "bg-success/10 border-success/30";
}

export function ParkIntelligenceCard({ result, parkName, highRisk }: ParkIntelligenceCardProps) {
  const cardBorder = highRisk
    ? "border-danger/50 bg-danger/5"
    : "border-borderSubtle";

  return (
    <div
      className={`rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-md ${cardBorder}`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-borderSubtle pb-2">
        <h3 className="section-title flex items-center gap-2">
          <MapPin className="h-5 w-5 text-textMuted" />
          {parkName ?? `Park ${result.park_id.slice(0, 8)}`}
        </h3>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${riskBg(result.risk_score)} ${riskColor(result.risk_score)}`}
        >
          Risk {result.risk_score}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-textMuted" />
            <span className="card-title text-textSecondary">Projects</span>
          </div>
          <p className="metric-lg mt-1 text-textPrimary">{result.project_count}</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <span className="card-title text-textSecondary">Delayed Projects</span>
          </div>
          <p className="metric-lg mt-1 text-textPrimary">{result.delayed_projects}</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-chart-investment" />
            <span className="card-title text-textSecondary">Investment Realization</span>
          </div>
          <p className="metric-lg mt-1 text-chart-investment">{result.investment_realization_pct}%</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-chart-jobs" />
            <span className="card-title text-textSecondary">Jobs Realization</span>
          </div>
          <p className="metric-lg mt-1 text-chart-jobs">{result.jobs_realization_pct}%</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-danger" />
            <span className="card-title text-textSecondary">Incident Count</span>
          </div>
          <p className="metric-lg mt-1 text-textPrimary">{result.incident_count}</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-3">
          <div className="flex items-center gap-2">
            <SearchCheck className="h-4 w-4 text-textMuted" />
            <span className="card-title text-textSecondary">Investigations</span>
          </div>
          <p className="metric-lg mt-1 text-textPrimary">{result.investigation_count}</p>
        </div>
      </div>
    </div>
  );
}
