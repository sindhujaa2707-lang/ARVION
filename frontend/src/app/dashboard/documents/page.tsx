"use client";

import Link from "next/link";
import * as React from "react";
import { Download, FileText } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Badge } from "@/components/v0/ui/badge";
import { downloadDocument, getAuthority, getProjects, listDocumentsByAuthority } from "@/lib/api";
import { toast } from "sonner";

export default function DocumentsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [docs, setDocs] = React.useState<any[]>([]);
  const [projectNames, setProjectNames] = React.useState<Record<string, string>>({});
  const [filterProjectId, setFilterProjectId] = React.useState<string>("all");
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);

  const refresh = React.useCallback(async (authorityId: string) => {
    const [docsRes, projsRes] = await Promise.all([
      listDocumentsByAuthority(authorityId),
      getProjects(authorityId),
    ]);
    setDocs(docsRes ?? []);
    const names: Record<string, string> = {};
    for (const p of projsRes ?? []) {
      names[String(p.id)] = String(
        p.allocation?.project_name ?? `Project ${String(p.id).slice(0, 8)}`
      );
    }
    setProjectNames(names);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAuthority()
      .then(async (a) => {
        if (cancelled) return;
        await refresh(a.id);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load documents");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const filteredDocs = React.useMemo(() => {
    if (filterProjectId === "all") return docs;
    return docs.filter((d) => String(d.project_id) === filterProjectId);
  }, [docs, filterProjectId]);

  const projectOptions = React.useMemo(() => {
    const ids = [...new Set(docs.map((d) => String(d.project_id)))];
    return ids.map((id) => ({ id, name: projectNames[id] ?? id.slice(0, 8) }));
  }, [docs, projectNames]);

  const onDownload = async (doc: { id: string; file_name?: string | null }) => {
    try {
      setDownloadingId(doc.id);
      setError(null);
      await downloadDocument(doc.id, doc.file_name ?? undefined);
      toast.success("Download started");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Download failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Submitted documents</h1>
        <p className="text-muted-foreground">
          Reports and files uploaded by companies through the company portal. Download to review.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Company submissions</CardTitle>
            <CardDescription>
              Companies upload progress reports and compliance files from their project workspace.
            </CardDescription>
          </div>
          {projectOptions.length > 0 ? (
            <select
              className="h-9 rounded-md border bg-background px-3 text-sm"
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              aria-label="Filter by project"
            >
              <option value="all">All projects</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : null}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : filteredDocs.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>No submissions yet</EmptyTitle>
                <EmptyDescription>
                  When a company uploads a document from the company portal (project → Reporting tab), it
                  will appear here for download.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href="/dashboard/projects">View projects</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Download</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocs.slice(0, 100).map((d: any) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.file_name ?? String(d.id).slice(0, 8)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {(d.document_type ?? "report").replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/projects/${d.project_id}`}
                        className="text-sm text-primary hover:underline"
                      >
                        {projectNames[String(d.project_id)] ??
                          String(d.project_id ?? "").slice(0, 8).toUpperCase()}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {d.upload_date
                        ? new Date(d.upload_date).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={downloadingId === d.id}
                        onClick={() => onDownload(d)}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        {downloadingId === d.id ? "Downloading…" : "Download"}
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
