"use client";

export function CardSkeleton() {
  return (
    <div className="card animate-pulse">
      <div className="h-4 w-1/3 rounded bg-slate-200" />
      <div className="mt-3 h-8 w-2/3 rounded bg-slate-200" />
      <div className="mt-2 h-4 w-1/2 rounded bg-slate-200" />
    </div>
  );
}

export function TableRowSkeleton({ cols = 4 }: { cols?: number }) {
  return (
    <tr className="border-b border-slate-100">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-4 rounded bg-slate-200 animate-pulse" />
        </td>
      ))}
    </tr>
  );
}

export function ChartSkeleton() {
  return (
    <div className="card h-80 animate-pulse">
      <div className="h-4 w-32 rounded bg-slate-200" />
      <div className="mt-4 flex h-64 items-end gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex-1 rounded-t bg-slate-200" style={{ height: `${30 + Math.random() * 60}%` }} />
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 rounded bg-slate-200 animate-pulse" />
      <div className="h-4 w-96 rounded bg-slate-200 animate-pulse" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
