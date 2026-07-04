"use client";

import { useMemo } from "react";
import {
  forecastProjectDelayRisk,
  type ProjectForForecast,
  type ContractorRiskForForecast,
  type ForecastConfidence,
} from "@/lib/riskForecast";
import { AlertTriangle, Shield, ListChecks } from "lucide-react";

interface RiskForecastCardProps {
  project: ProjectForForecast;
  contractorRisk: ContractorRiskForForecast | null;
  incidents: unknown[];
  investigations: unknown[];
}

function probabilityColor(prob: number): string {
  if (prob >= 70) return "text-danger";
  if (prob >= 40) return "text-warning";
  return "text-success";
}

function probabilityBg(prob: number): string {
  if (prob >= 70) return "bg-danger/10 border-danger/30";
  if (prob >= 40) return "bg-warning/10 border-warning/30";
  return "bg-success/10 border-success/30";
}

function confidenceColor(c: ForecastConfidence): string {
  if (c === "high") return "text-danger";
  if (c === "medium") return "text-warning";
  return "text-success";
}

export function RiskForecastCard({
  project,
  contractorRisk,
  incidents,
  investigations,
}: RiskForecastCardProps) {
  const forecast = useMemo(
    () => forecastProjectDelayRisk(project, contractorRisk, incidents, investigations),
    [project, contractorRisk, incidents, investigations]
  );

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <h2 className="section-title border-b border-borderSubtle pb-2">
        Delay Risk Forecast
      </h2>
      <p className="body-muted mt-1">
        Estimated probability of project delay in the next 90 days (heuristic model).
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div
          className={`rounded-lg border p-4 ${probabilityBg(forecast.delay_probability)}`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-textMuted" />
            <span className="card-title text-textSecondary">Delay Probability</span>
          </div>
          <p className={`metric-lg mt-1 ${probabilityColor(forecast.delay_probability)}`}>
            {forecast.delay_probability}%
          </p>
          <p className="body-muted mt-0.5 text-xs">Next 90 days</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-textMuted" />
            <span className="card-title text-textSecondary">Confidence</span>
          </div>
          <p className={`metric-lg mt-1 capitalize ${confidenceColor(forecast.confidence)}`}>
            {forecast.confidence}
          </p>
          <p className="body-muted mt-0.5 text-xs">Forecast reliability</p>
        </div>
        <div className="rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-textMuted" />
            <span className="card-title text-textSecondary">Key Drivers</span>
          </div>
          <ul className="body-muted mt-2 space-y-1 text-sm">
            {forecast.drivers.map((d) => (
              <li key={d} className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-textMuted" />
                {d}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
