"use client";

import * as React from "react";
import Link from "next/link";
import { listCompanyProjects, type CompanyProjectSummary } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Badge } from "@/components/v0/ui/badge";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { ArrowRight } from "lucide-react";

export default function CompanyProjectsPage() {
  const [projects, setProjects] = React.useState<CompanyProjectSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    listCompanyProjects()
      .then(setProjects)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="mt-1 text-muted-foreground">All projects allocated to your organization.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {projects.map((p) => (
          <Card key={p.id} className="flex flex-col">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-lg">{p.project_name ?? "Project"}</CardTitle>
                <Badge>{p.status}</Badge>
              </div>
              <CardDescription>
                {p.park_name ? `${p.park_name} · ` : ""}Plot {p.plot_number ?? "—"}
                {p.risk_level ? ` · Risk ${p.risk_level}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="mt-auto flex flex-1 flex-col justify-end">
              {p.latest_update ? (
                <p className="mb-4 text-sm text-muted-foreground">
                  Last update: {new Date(p.latest_update.update_date).toLocaleDateString()}
                  {p.latest_update.construction_progress_percent != null
                    ? ` · ${p.latest_update.construction_progress_percent}% built`
                    : ""}
                </p>
              ) : (
                <p className="mb-4 text-sm text-muted-foreground">No progress updates submitted yet.</p>
              )}
              <Button asChild className="w-full sm:w-auto">
                <Link href={`/company/projects/${p.id}`}>
                  Manage project
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {projects.length === 0 && (
        <p className="text-sm text-muted-foreground">No projects found.</p>
      )}
    </div>
  );
}
