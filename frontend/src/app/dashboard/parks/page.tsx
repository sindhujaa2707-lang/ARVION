"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  getParkHealthRanking,
  getStateRiskHeatmap,
  getAuthority,
  getEarlyWarnings,
  getInvestigations,
  getProjects,
} from "@/lib/api";
import { buildIncidentsFromAlerts } from "@/lib/incidents";
import { computeParkRiskFromAggregates } from "@/lib/parkIntelligence";
import type { ParkRiskResult } from "@/lib/parkIntelligence";

import Link from "next/link";
import { Factory, MapPin, FolderKanban, AlertTriangle, TrendingUp, Eye } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Badge } from "@/components/v0/ui/badge";
import { Progress } from "@/components/v0/ui/progress";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/v0/ui/sheet";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";
import { SeverityChip } from "@/components/v0/ui/severity-chip";
import { StatusChip } from "@/components/v0/ui/status-chip";

export type ParkHealthRow = {
  park_id: string;
  park_name: string;
  health_score: number;
  project_completion_rate: number;
  average_project_delay: number;
  investment_realization_rate: number;
  job_creation_rate: number;
  inspection_violations: number;
};

type ParkMeta = {
  total_projects: number;
  delayed_projects: number;
  avg_risk_score: number;
};

function ParksContent() {
  const searchParams = useSearchParams();
  const stateFilter = searchParams.get("state");
  const [parks, setParks] = React.useState<ParkHealthRow[]>([]);
  const [parkIntelligence, setParkIntelligence] = React.useState<ParkRiskResult[]>([]);
  const [parkMetaById, setParkMetaById] = React.useState<Record<string, ParkMeta>>({});
  const [selectedParkId, setSelectedParkId] = React.useState<string | null>(null);
  const [selectedParkProjects, setSelectedParkProjects] = React.useState<any[]>([]);
  const [projectsLoading, setProjectsLoading] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"cards" | "table">("cards");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      getParkHealthRanking(),
      getStateRiskHeatmap(),
      getAuthority(),
      getEarlyWarnings(),
      getInvestigations(),
    ])
      .then(([healthRes, heatmapRes, auth, warningsRes, invs]) => {
        if (cancelled) return;
        const healthParks = healthRes.parks ?? [];
        setParks(healthParks);
        const meta: Record<string, ParkMeta> = {};
        for (const p of heatmapRes.parks ?? []) {
          meta[String(p.park_id)] = {
            total_projects: Number(p.total_projects ?? 0),
            delayed_projects: Number(p.delayed_projects ?? 0),
            avg_risk_score: Number(p.avg_risk_score ?? 0),
          };
        }
        setParkMetaById(meta);
        const heatmapByPark = new Map((heatmapRes.parks ?? []).map((p) => [p.park_id, p]));
        // Early warnings endpoint returns a richer alert shape; keep a safe fallback.
        const rawAlerts =
          (warningsRes as {
            alerts?: Array<{
              id?: string;
              project_id?: string | null;
              alert_type?: string;
              risk_score?: number;
              reason?: string | null;
              recommended_action?: string | null;
              status?: string;
              created_at?: string;
            }>;
          }).alerts ?? [];

        const alerts = rawAlerts.map((a, idx) => ({
          id: String(a.id ?? `ew-${idx}`),
          project_id: a.project_id ?? null,
          alert_type: String(a.alert_type ?? "early_warning"),
          risk_score: Number(a.risk_score ?? 0),
          reason: a.reason ?? null,
          recommended_action: a.recommended_action ?? null,
          status: String(a.status ?? "open"),
          created_at: a.created_at,
        }));

        const incidents = buildIncidentsFromAlerts(alerts, {}, new Set());
        return { healthParks, heatmapByPark, auth, invs: invs ?? [], incidents };
      })
      .then(async (data) => {
        if (!data || cancelled) return;
        const { healthParks, heatmapByPark, auth, invs, incidents } = data;
        const results: ParkRiskResult[] = [];
        for (const park of healthParks.slice(0, 12)) {
          const heat = heatmapByPark.get(park.park_id);
          const projectCount = heat?.total_projects ?? 0;
          const delayedProjects = heat?.delayed_projects ?? 0;
          let incidentCount = 0;
          let investigationCount = 0;
          try {
            const projs = await getProjects(auth.id, park.park_id);
            const parkProjectIds = new Set(
              (projs ?? []).map((p: { id: string }) => String(p.id))
            );
            incidentCount = incidents.filter((i) => parkProjectIds.has(i.project_id)).length;
            investigationCount = invs.filter((i) => parkProjectIds.has(i.project_id)).length;
          } catch {
            // use 0 if fetch fails
          }
          const invPct = park.investment_realization_rate ?? 100;
          const jobsPct = park.job_creation_rate ?? 100;
          results.push(
            computeParkRiskFromAggregates(
              park.park_id,
              projectCount,
              delayedProjects,
              incidentCount,
              investigationCount,
              invPct,
              jobsPct
            )
          );
        }
        if (!cancelled)
          setParkIntelligence(results.sort((a, b) => b.risk_score - a.risk_score));
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load parks");
          setParks([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredParks = React.useMemo(() => {
    if (!stateFilter?.trim()) return parks;
    const q = stateFilter.trim().toLowerCase();
    return parks.filter((p) => p.park_name?.toLowerCase().includes(q));
  }, [parks, stateFilter]);

  const parkNameById = React.useMemo(
    () => new Map(parks.map((p) => [p.park_id, p.park_name])),
    [parks]
  );

  const selectedPark = selectedParkId ? parks.find((p) => p.park_id === selectedParkId) ?? null : null;
  const selectedRisk = selectedParkId ? parkIntelligence.find((p) => p.park_id === selectedParkId) ?? null : null;
  const selectedMeta = selectedParkId ? parkMetaById[selectedParkId] : undefined;

  const openPark = async (parkId: string) => {
    setSelectedParkId(parkId);
    setProjectsLoading(true);
    try {
      const auth = await getAuthority();
      const projs = await getProjects(auth.id, parkId);
      setSelectedParkProjects(projs ?? []);
    } catch {
      setSelectedParkProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="card border-red-200 bg-red-50 p-8 text-center text-red-700 dark:bg-red-950/50 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (parks.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Industrial Parks</h1>
        <p className="text-muted-foreground mt-1">No park health data available yet.</p>
        <div className="mt-6">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MapPin />
              </EmptyMedia>
              <EmptyTitle>No park data</EmptyTitle>
              <EmptyDescription>Once parks are seeded, you’ll see health, risk and project counts here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Industrial Parks</h1>
          <p className="text-muted-foreground">
            Health index and risk intelligence across parks
            {stateFilter ? <span className="ml-2"><Badge variant="outline">Filter: {stateFilter}</Badge></span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center border rounded-lg">
            <Button
              variant={viewMode === "cards" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("cards")}
            >
              Cards
            </Button>
            <Button
              variant={viewMode === "table" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("table")}
            >
              Table
            </Button>
          </div>
        </div>
      </div>

      {viewMode === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredParks.map((park) => {
            const meta = parkMetaById[String(park.park_id)];
            const delayed = meta?.delayed_projects ?? 0;
            const total = meta?.total_projects ?? 0;
            const avgRisk = meta?.avg_risk_score ?? 0;
            return (
              <Card
                key={park.park_id}
                className="cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => openPark(park.park_id)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <CardTitle className="text-lg truncate">{park.park_name}</CardTitle>
                      <CardDescription className="flex items-center gap-1 mt-1">
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">Health score: {Math.round(park.health_score)}%</span>
                      </CardDescription>
                    </div>
                    <Factory className="h-5 w-5 text-muted-foreground shrink-0" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Health</span>
                      <span className="font-medium">{Math.round(park.health_score)}%</span>
                    </div>
                    <Progress value={Math.round(park.health_score)} className="h-2" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
                        <FolderKanban className="h-3 w-3" />
                        Projects
                      </div>
                      <div className="text-2xl font-bold">{total}</div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
                        <AlertTriangle className="h-3 w-3" />
                        Delayed
                      </div>
                      <div className={delayed > 0 ? "text-2xl font-bold text-red-600" : "text-2xl font-bold"}>
                        {delayed}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Avg Risk</span>
                    </div>
                    <Badge
                      variant={
                        avgRisk >= 70 ? "destructive" : avgRisk >= 50 ? "secondary" : "default"
                      }
                    >
                      {Math.round(avgRisk)}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Park table</CardTitle>
            <CardDescription>Click a row to view details</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Park</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead>Projects</TableHead>
                  <TableHead>Delayed</TableHead>
                  <TableHead>Avg Risk</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParks.map((park) => {
                  const meta = parkMetaById[String(park.park_id)];
                  const delayed = meta?.delayed_projects ?? 0;
                  const total = meta?.total_projects ?? 0;
                  const avgRisk = meta?.avg_risk_score ?? 0;
                  return (
                    <TableRow key={park.park_id} className="cursor-pointer" onClick={() => openPark(park.park_id)}>
                      <TableCell className="font-medium">{park.park_name}</TableCell>
                      <TableCell className="w-40">
                        <div className="flex items-center gap-2">
                          <Progress value={Math.round(park.health_score)} className="h-2" />
                          <span className="text-xs text-muted-foreground">{Math.round(park.health_score)}%</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono">{total}</TableCell>
                      <TableCell className={delayed > 0 ? "font-mono text-red-600" : "font-mono text-muted-foreground"}>{delayed}</TableCell>
                      <TableCell className="font-mono">{Math.round(avgRisk)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Sheet open={!!selectedParkId} onOpenChange={(open) => !open && setSelectedParkId(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {selectedPark ? (
            <>
              <SheetHeader>
                <SheetTitle>{selectedPark.park_name}</SheetTitle>
                <SheetDescription className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Park intelligence and projects
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-6 mt-6">
                <div className="grid grid-cols-2 gap-4">
                  <Card className="py-0">
                    <CardContent className="py-4">
                      <div className="text-2xl font-bold">{selectedMeta?.total_projects ?? 0}</div>
                      <div className="text-sm text-muted-foreground">Total projects</div>
                    </CardContent>
                  </Card>
                  <Card className="py-0">
                    <CardContent className="py-4">
                      <div className="text-2xl font-bold text-red-600">{selectedMeta?.delayed_projects ?? 0}</div>
                      <div className="text-sm text-muted-foreground">Delayed</div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Health score</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl font-bold">{Math.round(selectedPark.health_score)}%</span>
                      <Badge variant="outline">Completion {Math.round(selectedPark.project_completion_rate)}%</Badge>
                    </div>
                    <Progress value={Math.round(selectedPark.health_score)} className="h-2" />
                  </CardContent>
                </Card>

                {selectedRisk && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Park risk</CardTitle>
                      <CardDescription>Computed intelligence score</CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between">
                      <div>
                        <div className="text-2xl font-bold">{Math.round(selectedRisk.risk_score)}</div>
                        <div className="text-sm text-muted-foreground">Risk score</div>
                      </div>
                      <SeverityChip
                        severity={selectedRisk.risk_score >= 70 ? "critical" : selectedRisk.risk_score >= 55 ? "high" : selectedRisk.risk_score >= 40 ? "medium" : "low"}
                      />
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Projects in park</CardTitle>
                    <CardDescription>Live list (authority-scoped)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {projectsLoading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ) : selectedParkProjects.length === 0 ? (
                      <Empty>
                        <EmptyHeader>
                          <EmptyMedia variant="icon">
                            <FolderKanban />
                          </EmptyMedia>
                          <EmptyTitle>No projects</EmptyTitle>
                          <EmptyDescription>No projects were returned for this park.</EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Project</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Open</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedParkProjects.slice(0, 10).map((p: any) => (
                            <TableRow key={p.id}>
                              <TableCell className="font-medium">
                                {p.allocation?.project_name ?? `Project ${String(p.id).slice(0, 8)}`}
                              </TableCell>
                              <TableCell>
                                <StatusChip status={String(p.status ?? "active") as any} />
                              </TableCell>
                              <TableCell className="text-right">
                                <Button variant="ghost" size="sm" asChild>
                                  <Link href={`/dashboard/projects/${p.id}`}>Open</Link>
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function ParksPage() {
  return (
    <React.Suspense fallback={<div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full" /></div>}>
      <ParksContent />
    </React.Suspense>
  );
}
