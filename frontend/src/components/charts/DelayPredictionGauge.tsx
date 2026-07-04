"use client";

interface DelayPredictionGaugeProps {
  probabilityOfDelay: number;
  predictedRiskScore: number;
  modelVersion?: string;
  predictionConfidence?: number;
}

export function DelayPredictionGauge({
  probabilityOfDelay,
  predictedRiskScore,
  modelVersion = "—",
  predictionConfidence,
}: DelayPredictionGaugeProps) {
  const pct = Math.round(probabilityOfDelay * 100);
  const color = pct >= 70 ? "#ef4444" : pct >= 40 ? "#eab308" : "#22c55e";

  return (
    <div className="card">
      <h3 className="text-lg font-semibold text-slate-900">ML delay prediction</h3>
      <p className="mt-1 text-sm text-slate-500">Probability of delay and risk classification</p>
      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-end">
        <div className="relative h-32 w-32">
          <svg viewBox="0 0 36 36" className="h-32 w-32 -rotate-90">
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="2"
            />
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeDasharray={`${pct}, 100`}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-bold text-slate-900">{pct}%</span>
          </div>
        </div>
        <div className="flex-1 space-y-2 text-sm">
          <p><span className="text-slate-500">Predicted risk score:</span> <strong>{predictedRiskScore.toFixed(1)}</strong></p>
          {predictionConfidence != null && (
            <p><span className="text-slate-500">Confidence:</span> <strong>{(predictionConfidence * 100).toFixed(0)}%</strong></p>
          )}
          <p><span className="text-slate-500">Model:</span> {modelVersion}</p>
        </div>
      </div>
      {pct >= 50 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <strong>Suggested mitigation:</strong> Review milestones and investment pace; consider scheduling an inspection or follow-up with the company.
        </div>
      )}
    </div>
  );
}
