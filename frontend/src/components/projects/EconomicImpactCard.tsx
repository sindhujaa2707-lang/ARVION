"use client";

import { useState, useMemo } from "react";
import {
  simulateProjectDelayImpact,
  type ProjectForSimulation,
  type SimulatedImpact,
} from "@/lib/economicImpact";
import { IndianRupee, Users, TrendingUp } from "lucide-react";

interface EconomicImpactCardProps {
  project: ProjectForSimulation;
  /** Optional label for project (e.g. name) for summary text. */
  projectLabel?: string;
}

function formatCrores(amount: number): string {
  if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(1)} Cr`;
  if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(1)} L`;
  return `₹${Math.round(amount).toLocaleString()}`;
}

export function EconomicImpactCard({ project, projectLabel }: EconomicImpactCardProps) {
  const [delayMonths, setDelayMonths] = useState(6);

  const impact = useMemo<SimulatedImpact>(
    () => simulateProjectDelayImpact(project, delayMonths),
    [project, delayMonths]
  );

  const summaryText =
    delayMonths > 0
      ? `If this project is delayed by ${delayMonths} month${delayMonths === 1 ? "" : "s"}, approximately ${impact.jobs_affected.toLocaleString()} jobs and ${formatCrores(impact.investment_delay_amount)} of investment could be affected.`
      : "Adjust the slider to simulate delay impact.";

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <h2 className="section-title border-b border-borderSubtle pb-2">
        Economic Impact Simulation
      </h2>
      <p className="body-muted mt-1">
        Estimate impact of project delay on investment realization and job creation.
      </p>

      <div className="mt-6">
        <label className="card-title block text-textSecondary">
          Delay duration: <span className="font-semibold text-textPrimary">{delayMonths} months</span>
        </label>
        <input
          type="range"
          min={0}
          max={24}
          value={delayMonths}
          onChange={(e) => setDelayMonths(Number(e.target.value))}
          className="mt-2 h-2 w-full appearance-none rounded-full bg-bgSurface accent-accent"
        />
        <div className="mt-1 flex justify-between text-xs text-textMuted">
          <span>0</span>
          <span>24</span>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-chart-investment" />
            <span className="card-title text-textSecondary">Investment Impact</span>
          </div>
          <p className="metric-lg mt-1 text-chart-investment">
            {formatCrores(impact.investment_delay_amount)}
          </p>
          <p className="body-muted mt-0.5 text-xs">Delay-affected amount</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-chart-jobs" />
            <span className="card-title text-textSecondary">Jobs Impact</span>
          </div>
          <p className="metric-lg mt-1 text-chart-jobs">
            {impact.jobs_affected.toLocaleString()}
          </p>
          <p className="body-muted mt-0.5 text-xs">Jobs affected</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-chart-risk" />
            <span className="card-title text-textSecondary">Risk Increase</span>
          </div>
          <p className="metric-lg mt-1 text-chart-risk">
            +{impact.risk_increase}
          </p>
          <p className="body-muted mt-0.5 text-xs">Additional risk points</p>
        </div>
      </div>

      <p className="body-muted mt-4 rounded-lg border border-borderSubtle bg-bgSurface/30 px-4 py-3 text-sm">
        {summaryText}
      </p>
    </div>
  );
}
