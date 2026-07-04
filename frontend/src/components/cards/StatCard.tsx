"use client";

import { LucideIcon } from "lucide-react";
import Link from "next/link";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  href?: string;
  trend?: "up" | "down" | "neutral";
  subtitle?: string;
}

export function StatCard({ title, value, icon: Icon, href, trend, subtitle }: StatCardProps) {
  const content = (
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="rounded-lg bg-slate-100 p-2">
        <Icon className="h-5 w-5 text-slate-600" />
      </div>
    </div>
  );

  const wrapperClass =
    "card transition hover:shadow-md " +
    (trend === "up" ? "border-l-4 border-green-500" : trend === "down" ? "border-l-4 border-red-500" : "");

  if (href) {
    return (
      <Link href={href} className={`block ${wrapperClass}`}>
        {content}
        <span className="mt-4 inline-block text-sm font-medium text-accent hover:underline">View →</span>
      </Link>
    );
  }

  return <div className={wrapperClass}>{content}</div>;
}
