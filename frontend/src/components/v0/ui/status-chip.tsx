"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusChipVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    status: {
      active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
      completed: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
      "on-hold": "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
      pending: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400",
      "in-progress": "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
      delayed: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      scheduled: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400",
      "follow-up": "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
      open: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      acknowledged: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
      resolved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
      processing: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
      failed: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      ready: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
      generating: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
    },
  },
  defaultVariants: { status: "pending" },
});

interface StatusChipProps extends VariantProps<typeof statusChipVariants> {
  label?: string;
  className?: string;
}

export function StatusChip({ status, label, className }: StatusChipProps) {
  const displayLabel =
    label ||
    (status
      ? status
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ")
      : "");

  return <span className={cn(statusChipVariants({ status }), className)}>{displayLabel}</span>;
}

