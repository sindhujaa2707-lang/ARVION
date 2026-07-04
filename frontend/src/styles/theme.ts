/**
 * Arvion design system tokens.
 * Use these in Tailwind (via config) and for chart/component styling.
 */
export const theme = {
  colors: {
    /** Page background */
    bgPage: "#0B1220",
    /** Primary card background */
    bgCard: "#111827",
    /** Elevated surface / panels */
    bgSurface: "#1F2937",
    /** Subtle borders / dividers */
    borderSubtle: "#1F2937",
    textPrimary: "#F9FAFB",
    textSecondary: "#9CA3AF",
    textMuted: "#6B7280",
    accent: "#3B82F6",
    success: "#22C55E",
    warning: "#F59E0B",
    danger: "#EF4444",
    critical: "#DC2626",
    riskLow: "#22C55E",
    riskMedium: "#F59E0B",
    riskHigh: "#EF4444",
    riskCritical: "#DC2626",
    chartInvestment: "#3B82F6",
    chartJobs: "#22C55E",
    chartDelay: "#F59E0B",
    chartRisk: "#EF4444",
  },
  spacing: {
    page: "2rem",      // p-8
    section: "1.5rem", // gap-6
    card: "1.5rem",    // p-6
    compact: "0.75rem", // p-3
  },
  radius: {
    sm: "0.5rem",   // rounded-lg
    md: "0.75rem",  // rounded-xl
    lg: "1rem",     // rounded-2xl
    full: "9999px",
  },
  shadows: {
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  },
  typography: {
    pageTitle: "text-2xl font-semibold tracking-tight",
    sectionTitle: "text-lg font-medium",
    body: "text-sm",
    bodyMuted: "text-sm text-textSecondary",
    label: "text-xs font-medium uppercase tracking-wide text-textSecondary",
  },
} as const;

/** Recharts: consistent grid, axis, tooltip (dark theme). */
export const chartTheme = {
  gridStroke: "#1F2937",
  axisColor: "#9CA3AF",
  tooltipBg: "#111827",
  tooltipBorder: "#1F2937",
  tooltipText: "#F9FAFB",
};
