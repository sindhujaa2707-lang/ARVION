"use client";

import { Skeleton } from "./Skeleton";
import { SkeletonTable } from "./SkeletonTable";

export function ListPageSkeleton() {
  return (
    <div className="space-y-8">
      <div>
        <Skeleton height={32} width={200} className="rounded-lg" />
        <Skeleton height={16} width={320} className="mt-2 rounded" />
      </div>
      <SkeletonTable rows={5} cols={4} />
    </div>
  );
}
