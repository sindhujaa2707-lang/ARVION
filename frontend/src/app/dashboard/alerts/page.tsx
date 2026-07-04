"use client";

import * as React from "react";
import Link from "next/link";
import { acknowledgeEarlyWarning, assignEarlyWarningToMe, getEarlyWarnings, resolveEarlyWarning } from "@/lib/api";
import { MoreHorizontal, CheckCircle, CheckCheck, UserPlus } from "lucide-react";

import { Button } from "@/components/v0/ui/button";
import { Badge } from "@/components/v0/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { SeverityChip } from "@/components/v0/ui/severity-chip";
import { StatusChip } from "@/components/v0/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Input } from "@/components/v0/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/v0/ui/dropdown-menu";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";

type AlertRow = {
  id: string;
  severity: "low" | "medium" | "high" | "critical";
  type: string;
  projectId: string | null;
  reason: string | null;
  recommendedAction: string | null;
  createdAt?: string;
  status: "active" | "acknowledged" | "resolved";
  assignedToName?: string | null;
};

function severityFromScore(score: number): AlertRow["severity"] {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
}

export default function AlertsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<AlertRow[]>([]);
  const [query, setQuery] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    const d = await getEarlyWarnings();
    const mapped: AlertRow[] = (d.alerts ?? []).map((a: any) => ({
      id: String(a.id),
      severity: severityFromScore(Number(a.risk_score ?? 0)),
      type: String(a.alert_type ?? "alert"),
      projectId: a.project_id ?? null,
      reason: a.reason ?? null,
      recommendedAction: a.recommended_action ?? null,
      createdAt: a.created_at,
      status: (a.status ?? "active") as AlertRow["status"],
      assignedToName: a.assigned_to_user_name ?? null,
    }));
    setRows(mapped);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    refresh()
      .then(() => setError(null))
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load alerts");
        setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    try {
      setBusyId(id);
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      return (
        r.type.toLowerCase().includes(q) ||
        (r.reason ?? "").toLowerCase().includes(q) ||
        (r.projectId ?? "").toLowerCase().includes(q) ||
        (r.assignedToName ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Alerts Center</h1>
          <p className="text-muted-foreground">Monitor and manage early warnings and risk alerts</p>
        </div>
        <Input placeholder="Search alerts…" className="w-72" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Alert Queue</CardTitle>
          <CardDescription>Live list from Intelligence (Early Warnings)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">{error}</div>
          ) : filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle />
                </EmptyMedia>
                <EmptyTitle>No alerts found</EmptyTitle>
                <EmptyDescription>Try adjusting your search, or wait for new warnings.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link href="/dashboard">Back to dashboard</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Severity</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell><SeverityChip severity={a.severity} /></TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{a.type.replace(/_/g, " ")}</Badge>
                    </TableCell>
                    <TableCell>
                      {a.projectId ? (
                        <Link href={`/dashboard/projects/${a.projectId}`} className="font-medium hover:underline">
                          {a.projectId.slice(0, 8).toUpperCase()}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[420px] whitespace-normal">
                      <span className="text-sm text-muted-foreground line-clamp-2">{a.reason ?? "—"}</span>
                      {a.recommendedAction ? (
                        <div className="text-xs text-primary mt-1 line-clamp-1">Recommended: {a.recommendedAction}</div>
                      ) : null}
                      {a.assignedToName ? (
                        <div className="text-xs text-muted-foreground mt-1">Owner: {a.assignedToName}</div>
                      ) : null}
                    </TableCell>
                    <TableCell><StatusChip status={a.status} /></TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            disabled={busyId === a.id || a.status !== "active"}
                            onClick={() => act(a.id, () => acknowledgeEarlyWarning(a.id))}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Acknowledge
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={busyId === a.id || a.status === "resolved"}
                            onClick={() => act(a.id, () => resolveEarlyWarning(a.id))}
                          >
                            <CheckCheck className="h-4 w-4 mr-2" />
                            Resolve
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={busyId === a.id}
                            onClick={() => act(a.id, () => assignEarlyWarningToMe(a.id))}
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            Assign to me
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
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
