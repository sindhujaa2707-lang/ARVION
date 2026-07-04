"use client";

import { Skeleton } from "./Skeleton";

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-5 space-y-3">
      <Skeleton height={20} width="40%" className="rounded" />
      <Skeleton height={14} width="70%" className="rounded" />
      <div className="flex gap-4 pt-2">
        <Skeleton height={32} width={80} className="rounded" />
        <Skeleton height={32} width={80} className="rounded" />
        <Skeleton height={32} width={80} className="rounded" />
      </div>
    </div>
  );
}
