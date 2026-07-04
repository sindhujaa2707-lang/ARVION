"use client";

import Link from "next/link";
import * as React from "react";
import { ClipboardCheck, CalendarPlus } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Input } from "@/components/v0/ui/input";
import { Badge } from "@/components/v0/ui/badge";
import { getAuthority, getProjects, createInspection, listInspections } from "@/lib/api";

export default function InspectionsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [authorityId, setAuthorityId] = React.useState<string | null>(null);
  const [projects, setProjects] = React.useState<Array<{ id: string; name: string }>>([]);
  const [inspections, setInspections] = React.useState<any[]>([]);

  const [projectId, setProjectId] = React.useState("");
  const [date, setDate] = React.useState(""); // YYYY-MM-DD
  const [creating, setCreating] = React.useState(false);

  const refresh = React.useCallback(async (aid: string) => {
    const [inspRes, projsRes] = await Promise.all([listInspections(aid), getProjects(aid)]);
    setInspections(inspRes ?? []);
    const projList = (projsRes ?? []).map((p: any) => ({
      id: String(p.id),
      name: String(p.allocation?.project_name ?? `Project ${String(p.id).slice(0, 8)}`),
    }));
    setProjects(projList);
    if (!projectId && projList[0]?.id) setProjectId(projList[0].id);
  }, [projectId]);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAuthority()
      .then(async (a) => {
        if (cancelled) return;
        setAuthorityId(a.id);
        await refresh(a.id);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load inspections");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const schedule = async () => {
    if (!authorityId || !projectId || !date) return;
    try {
      setCreating(true);
      await createInspection({
        project_id: projectId,
        inspection_date: date,
        inspection_status: "scheduled",
        inspector_id: null,
        findings: null,
        report_document_url: null,
      });
      await refresh(authorityId);
      setDate("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to schedule inspection");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inspections</h1>
          <p className="text-muted-foreground">Schedule and track site inspections</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Schedule inspection</CardTitle>
          <CardDescription>Create a scheduled inspection for a project</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div className="space-y-2 md:col-span-2">
            <div className="text-sm font-medium">Project</div>
            <select
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={loading || projects.length === 0}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">Date</div>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="md:col-span-3">
            <Button onClick={schedule} disabled={loading || creating || !date || !projectId}>
              <CalendarPlus className="h-4 w-4 mr-2" />
              {creating ? "Scheduling…" : "Schedule"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Inspection queue</CardTitle>
          <CardDescription>All inspections in your authority</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : inspections.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardCheck />
                </EmptyMedia>
                <EmptyTitle>No inspections yet</EmptyTitle>
                <EmptyDescription>Schedule your first inspection above.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href="/dashboard/projects">Open a project</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Inspector</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inspections
                  .slice()
                  .sort((a: any, b: any) => String(b.inspection_date ?? "").localeCompare(String(a.inspection_date ?? "")))
                  .slice(0, 50)
                  .map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium">
                        <Link href={`/dashboard/projects/${i.project_id}`} className="hover:underline">
                          {String(i.project_id).slice(0, 8).toUpperCase()}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{i.inspection_date ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{i.inspection_status ?? "scheduled"}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{i.inspector_id ? String(i.inspector_id).slice(0, 8) : "—"}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

