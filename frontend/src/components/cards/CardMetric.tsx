"use client";

import type { ReactNode } from "react";
import clsx from "clsx";

type Trend = "up" | "down" | "neutral";

export function CardMetric({
  title,
  value,
  subtitle,
  trend = "neutral",
  icon,
  accent = "accent",
  className,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: Trend;
  icon: ReactNode;
  /** Which token to tint the card with */
  accent?: "accent" | "warning" | "danger" | "success";
  className?: string;
}) {
  const trendText =
    trend === "up"
      ? "text-success"
      : trend === "down"
        ? "text-danger"
        : "text-textSecondary";

  const tint =
    accent === "danger"
      ? "from-danger/20"
      : accent === "warning"
        ? "from-warning/20"
        : accent === "success"
          ? "from-success/20"
          : "from-accent/20";

  return (
    <div
      className={clsx(
        "group relative overflow-hidden rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md",
        className
      )}
    >
      <div className={clsx("pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent", tint)} />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mt-2 flex items-baseline gap-2">
            <p className="metric-xl leading-none tracking-tight">{value}</p>
            <span className={clsx("text-xs font-medium", trendText)}>
              {trend === "up" ? "▲" : trend === "down" ? "▼" : "—"}
            </span>
          </div>
          <p className="mt-2 card-title">{title}</p>
          {subtitle && <p className="mt-2 text-sm text-textSecondary">{subtitle}</p>}
        </div>
        <div className="shrink-0 rounded-lg border border-borderSubtle bg-bgSurface/50 p-2 text-textSecondary transition group-hover:text-textPrimary">
          {icon}
        </div>
      </div>
    </div>
  );
}

