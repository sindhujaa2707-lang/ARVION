"use client";

import { Skeleton } from "./Skeleton";

export function SkeletonMetric() {
  return (
    <div className="space-y-2">
      <Skeleton height={32} width={80} className="rounded" />
      <Skeleton height={12} width={120} className="rounded" />
    </div>
  );
}
