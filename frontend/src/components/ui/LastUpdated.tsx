"use client";

import { useMemo } from "react";
import { Clock } from "lucide-react";

interface LastUpdatedProps {
  timestamp: Date;
  className?: string;
}

export function LastUpdated({ timestamp, className = "" }: LastUpdatedProps) {
  const formatted = useMemo(
    () =>
      timestamp.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }),
    [timestamp]
  );

  return (
    <div
      className={`flex items-center gap-1.5 text-xs text-slate-500 dark:text-textSecondary ${className}`}
      title={timestamp.toISOString()}
    >
      <Clock className="h-3.5 w-3.5" />
      <span>Last updated: {formatted}</span>
    </div>
  );
}
