/**
 * Project delay risk forecast: estimate probability of delay in the next 90 days.
 * Simple heuristic model; can be replaced by ML/AI later.
 */

export interface ProjectForForecast {
  completion_percentage: number;
  investment_committed?: number;
  jobs_committed?: number;
}

export interface ContractorRiskForForecast {
  risk_score: number;
}

export type ForecastConfidence = "high" | "medium" | "low";

export interface DelayRiskForecast {
  delay_probability: number;
  confidence: ForecastConfidence;
  drivers: string[];
}

/**
 * Heuristic: baseRisk 30 + contractor contribution + incidents + investigations + low completion.
 * Result clamped 0–100. Confidence from magnitude: >80 high, 50–80 medium, <50 low.
 */
export function forecastProjectDelayRisk(
  project: ProjectForForecast,
  contractorRisk: ContractorRiskForForecast | null,
  incidents: unknown[],
  investigations: unknown[]
): DelayRiskForecast {
  const baseRisk = 30;
  const completion = Number(project.completion_percentage) ?? 0;
  const contractorScore = contractorRisk?.risk_score ?? 0;
  const incidentCount = Array.isArray(incidents) ? incidents.length : 0;
  const investigationCount = Array.isArray(investigations) ? investigations.length : 0;

  let score = baseRisk;
  score += contractorScore * 0.4;
  score += incidentCount * 5;
  score += investigationCount * 7;
  score += (100 - completion) * 0.2;

  const delay_probability = Math.max(0, Math.min(100, Math.round(score)));

  const confidence: ForecastConfidence =
    delay_probability > 80 ? "high" : delay_probability > 50 ? "medium" : "low";

  const drivers: string[] = [];
  if (contractorScore > 50) drivers.push("Contractor risk");
  if (incidentCount > 0) drivers.push("Recent incidents");
  if (investigationCount > 0) drivers.push("Active investigations");
  if (completion < 50) drivers.push("Low project completion");
  if (drivers.length === 0) drivers.push("Baseline risk");

  return {
    delay_probability,
    confidence,
    drivers,
  };
}
