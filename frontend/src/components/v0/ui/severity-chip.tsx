"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const severityChipVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    severity: {
      low: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
      medium: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
      high: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
      critical: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      none: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400",
      minor: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
      major: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
    },
  },
  defaultVariants: { severity: "low" },
});

interface SeverityChipProps extends VariantProps<typeof severityChipVariants> {
  label?: string;
  className?: string;
}

export function SeverityChip({ severity, label, className }: SeverityChipProps) {
  const displayLabel =
    label || (severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : "");
  return <span className={cn(severityChipVariants({ severity }), className)}>{displayLabel}</span>;
}

