"use client";

import { Skeleton } from "./Skeleton";
import { SkeletonCard } from "./SkeletonCard";
import { SkeletonMetric } from "./SkeletonMetric";
import { SkeletonTable } from "./SkeletonTable";

export function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      <div>
        <Skeleton height={32} width={280} className="rounded-lg" />
        <Skeleton height={16} width={420} className="mt-2 rounded" />
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 sm:col-span-6 xl:col-span-4">
          <div className="rounded-xl border border-borderSubtle bg-bgCard p-5">
            <SkeletonMetric />
          </div>
        </div>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="col-span-12 sm:col-span-6 xl:col-span-2">
            <div className="rounded-xl border border-borderSubtle bg-bgCard p-5">
              <SkeletonMetric />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-6">
          <SkeletonCard />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <SkeletonCard />
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-6">
          <SkeletonTable rows={4} cols={3} />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <SkeletonTable rows={4} cols={3} />
        </div>
      </div>
    </div>
  );
}
