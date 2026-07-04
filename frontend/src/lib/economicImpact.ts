/**
 * Economic impact simulation: estimate effect of project delays on investment and jobs.
 * Future-ready for AI forecasting integration.
 */

export interface ProjectForSimulation {
  investment_committed: number;
  jobs_committed: number;
  completion_percentage: number;
}

export interface SimulatedImpact {
  investment_delay_amount: number;
  jobs_affected: number;
  completion_impact: number;
  risk_increase: number;
}

/**
 * Simulate economic impact of a delay of delayMonths.
 * investment_delay_amount: proportional share of committed investment affected by delay (delayMonths/24).
 * jobs_affected: proportional share of committed jobs affected.
 * completion_impact: estimated completion % after delay (capped at 100).
 * risk_increase: additive risk points from delay.
 */
export function simulateProjectDelayImpact(
  project: ProjectForSimulation,
  delayMonths: number
): SimulatedImpact {
  const inv = Number(project.investment_committed) || 0;
  const jobs = Number(project.jobs_committed) || 0;
  const completion = Number(project.completion_percentage) || 0;

  const investment_delay_amount = (inv * delayMonths) / 24;
  const jobs_affected = Math.round((jobs * delayMonths) / 24);
  const completion_impact = Math.min(100, completion + delayMonths * 2);
  const risk_increase = delayMonths * 3;

  return {
    investment_delay_amount,
    jobs_affected,
    completion_impact,
    risk_increase,
  };
}
