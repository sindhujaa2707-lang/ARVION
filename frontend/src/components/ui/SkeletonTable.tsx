"use client";

import { Skeleton } from "./Skeleton";

const ROWS = 5;
const COLS = 4;

export function SkeletonTable({ rows = ROWS, cols = COLS }: { rows?: number; cols?: number } = {}) {
  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard overflow-hidden">
      <div className="border-b border-borderSubtle bg-bgSurface/40 px-4 py-3 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} height={12} className="flex-1 rounded" />
        ))}
      </div>
      <div className="divide-y divide-borderSubtle">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex gap-4 px-4 py-3">
            {Array.from({ length: cols }).map((_, colIndex) => (
              <Skeleton key={colIndex} height={16} className="flex-1 rounded" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
