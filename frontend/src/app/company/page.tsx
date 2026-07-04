"use client";

import * as React from "react";
import Link from "next/link";
import { listCompanyProjects, getCompanyProjectCompliance, type CompanyProjectSummary } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Badge } from "@/components/v0/ui/badge";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { KPICard, KPICardSkeleton } from "@/components/v0/ui/kpi-card";
import { FolderKanban, TrendingUp, ClipboardCheck } from "lucide-react";

function formatInr(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}

export default function CompanyOverviewPage() {
  const [projects, setProjects] = React.useState<CompanyProjectSummary[]>([]);
  const [avgCompliance, setAvgCompliance] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listCompanyProjects();
        if (cancelled) return;
        setProjects(list);
        if (list.length > 0) {
          const scores = await Promise.all(
            list.map((p) => getCompanyProjectCompliance(p.id).then((c) => c.compliance_score))
          );
          if (cancelled) return;
          const valid = scores.filter((s) => typeof s === "number");
          if (valid.length) setAvgCompliance(valid.reduce((a, b) => a + b, 0) / valid.length);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-9 w-64" />
          <Skeleton className="mt-2 h-5 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <KPICardSkeleton />
          <KPICardSkeleton />
          <KPICardSkeleton />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle>Could not load portal</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const totalCommitted = projects.reduce((acc, p) => acc + (p.commitment?.investment_committed ?? 0), 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="mt-1 text-muted-foreground">
          Your allocated projects, commitments, and reporting status.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <KPICard
          title="Active projects"
          value={String(projects.length)}
          icon={FolderKanban}
          subtitle="Land allocations"
        />
        <KPICard
          title="Investment committed"
          value={formatInr(totalCommitted)}
          icon={TrendingUp}
          subtitle="Across all projects"
        />
        <KPICard
          title="Compliance score (avg.)"
          value={avgCompliance != null ? `${avgCompliance.toFixed(0)}%` : "—"}
          icon={ClipboardCheck}
          subtitle="Based on latest updates"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle>Projects</CardTitle>
            <CardDescription>Select a project to submit progress, documents, and view compliance.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/company/projects">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No projects are linked to your company yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-3 pr-4 font-medium">Project</th>
                    <th className="pb-3 pr-4 font-medium">Park</th>
                    <th className="pb-3 pr-4 font-medium">Plot</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 pr-4 font-medium">Risk</th>
                    <th className="pb-3 pr-4 font-medium">Committed (jobs)</th>
                    <th className="pb-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.id} className="border-b border-border/60 last:border-0">
                      <td className="py-3 pr-4 font-medium">{p.project_name ?? "—"}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{p.park_name ?? "—"}</td>
                      <td className="py-3 pr-4">{p.plot_number ?? "—"}</td>
                      <td className="py-3 pr-4">
                        <Badge variant="secondary">{p.status}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        {p.risk_level != null ? (
                          <span className="capitalize">{p.risk_level}</span>
                        ) : (
                          "—"
                        )}
                        {p.risk_score != null ? (
                          <span className="ml-1 text-muted-foreground">({p.risk_score.toFixed(0)})</span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4">{p.commitment?.jobs_committed ?? "—"}</td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="ghost" asChild>
                          <Link href={`/company/projects/${p.id}`}>Open</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
