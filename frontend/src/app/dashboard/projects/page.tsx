"use client";

import * as React from "react";
import Link from "next/link";
import { getAuthority, getProjects } from "@/lib/api";
import { Eye, FolderKanban, Search } from "lucide-react";

import { Button } from "@/components/v0/ui/button";
import { Input } from "@/components/v0/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { StatusChip } from "@/components/v0/ui/status-chip";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";

type ProjectRow = {
  id: string;
  name: string;
  status: string;
};

export default function ProjectsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [items, setItems] = React.useState<ProjectRow[]>([]);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getAuthority()
      .then((a) => getProjects(a.id))
      .then((list) => {
        if (cancelled) return;
        const rows: ProjectRow[] = (list ?? []).map((p: any) => ({
          id: String(p.id),
          name: String(p.allocation?.project_name ?? `Project ${String(p.id).slice(0, 8)}`),
          status: String(p.status ?? "active"),
        }));
        setItems(rows);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load projects");
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground">Manage and monitor all industrial projects</p>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search projects..." className="pl-9 w-72" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Registry</CardTitle>
          <CardDescription>Live list from backend (authority-scoped)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderKanban />
                </EmptyMedia>
                <EmptyTitle>No projects found</EmptyTitle>
                <EmptyDescription>
                  Seed demo data or create projects via the backend APIs, then refresh.
                </EmptyDescription>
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
                  <TableHead>Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      <Link href={`/dashboard/projects/${p.id}`} className="hover:underline">
                        {p.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{p.id.slice(0, 8).toUpperCase()}</div>
                    </TableCell>
                    <TableCell>
                      <StatusChip status={p.status as any} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/dashboard/projects/${p.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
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
  );
}
