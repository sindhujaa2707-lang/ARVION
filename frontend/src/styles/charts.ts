/**
 * Shared Recharts styling for Arvion design system.
 * Use for CartesianGrid, XAxis, YAxis, Tooltip contentStyle.
 */
export const CHART_GRID_STROKE = "#1F2937";
export const CHART_AXIS_COLOR = "#9CA3AF";
export const CHART_TOOLTIP_BG = "#111827";
export const CHART_TOOLTIP_BORDER = "#1F2937";
export const CHART_TOOLTIP_TEXT = "#F9FAFB";

// Semantic series colors (system-wide)
export const CHART_SERIES_INVESTMENT = "#3B82F6";
export const CHART_SERIES_JOBS = "#22C55E";
export const CHART_SERIES_DELAY = "#F59E0B";
export const CHART_SERIES_RISK = "#EF4444";

export const chartTooltipStyle = {
  backgroundColor: CHART_TOOLTIP_BG,
  border: `1px solid ${CHART_TOOLTIP_BORDER}`,
  borderRadius: "0.5rem",
  color: CHART_TOOLTIP_TEXT,
  fontSize: "12px",
};

export const chartAxisProps = {
  stroke: CHART_AXIS_COLOR,
  tick: { fontSize: 11 },
};
