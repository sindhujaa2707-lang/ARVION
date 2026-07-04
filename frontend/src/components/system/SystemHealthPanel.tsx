"use client";

import { useMemo } from "react";
import { Activity, Shield, Cpu, Database } from "lucide-react";
import { MetricCounter } from "@/components/ui/MetricCounter";

interface SystemHealthPanelProps {
  projectsMonitored?: number;
  activeAlerts?: number;
  lastUpdated?: Date;
}

export function SystemHealthPanel({
  projectsMonitored = 0,
  activeAlerts = 0,
  lastUpdated = new Date(),
}: SystemHealthPanelProps) {
  const freshnessMinutes = useMemo(() => {
    const diff = (Date.now() - lastUpdated.getTime()) / 60000;
    return Math.max(0, Math.floor(diff));
  }, [lastUpdated]);

  const items = [
    { label: "Projects monitored", value: projectsMonitored, icon: Activity },
    { label: "Active alerts", value: activeAlerts, icon: Shield },
    { label: "AI accuracy", value: 86, suffix: "%", icon: Cpu },
    { label: "Data freshness", value: freshnessMinutes, suffix: " min", icon: Database },
  ];

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-4 shadow-sm transition-shadow hover:shadow-md">
      <h3 className="section-title border-b border-borderSubtle pb-2">System Status</h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(({ label, value, suffix = "", icon: Icon }) => (
          <div
            key={label}
            className="flex items-center gap-2 rounded-lg border border-borderSubtle bg-bgSurface/40 px-3 py-2"
          >
            <Icon className="h-4 w-4 shrink-0 text-slate-500 dark:text-textSecondary" />
            <div>
              <p className="text-xs text-slate-500 dark:text-textSecondary">{label}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-textPrimary">
                <MetricCounter value={value} suffix={suffix} />
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
