"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getCompanyProjectWorkspace,
  getCompanyProjectCompliance,
  listCompanyProjects,
  submitCompanyUpdate,
  uploadCompanyDocument,
  downloadDocument,
  type CompanyProjectSummary,
  type CompanyProjectWorkspace,
  type CompanyMilestone,
  type CompanyUpdateRow,
  type CompanyDocumentRow,
} from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Input } from "@/components/v0/ui/input";
import { Label } from "@/components/v0/ui/label";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Progress } from "@/components/v0/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/v0/ui/tabs";
import { Badge } from "@/components/v0/ui/badge";
import { Separator } from "@/components/v0/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/v0/ui/table";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ClipboardList,
  Download,
  FileText,
  ExternalLink,
  IndianRupee,
  MapPin,
  Paperclip,
  Send,
  Shield,
  TrendingUp,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatInr(n: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function riskStyles(level: string | undefined) {
  const l = (level ?? "").toLowerCase();
  if (l === "high") return "border-destructive/40 bg-destructive/5 text-destructive";
  if (l === "medium") return "border-amber-500/40 bg-amber-500/5 text-amber-900 dark:text-amber-200";
  if (l === "low") return "border-emerald-500/40 bg-emerald-500/5 text-emerald-900 dark:text-emerald-200";
  return "border-border bg-muted/40";
}

export default function CompanyProjectDetailPage() {
  const params = useParams();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : (rawId ?? "");

  const [loading, setLoading] = React.useState(true);
  const [project, setProject] = React.useState<CompanyProjectSummary | null>(null);
  const [milestones, setMilestones] = React.useState<CompanyMilestone[]>([]);
  const [recentUpdates, setRecentUpdates] = React.useState<CompanyUpdateRow[]>([]);
  const [documents, setDocuments] = React.useState<CompanyDocumentRow[]>([]);
  const [schedule, setSchedule] = React.useState<CompanyProjectWorkspace["schedule"]>(null);
  const [compliance, setCompliance] = React.useState<Awaited<ReturnType<typeof getCompanyProjectCompliance>> | null>(
    null
  );
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [partialFromList, setPartialFromList] = React.useState(false);

  const [progressPct, setProgressPct] = React.useState("");
  const [investmentSpent, setInvestmentSpent] = React.useState("");
  const [employeesHired, setEmployeesHired] = React.useState("");
  const [comments, setComments] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const [docType, setDocType] = React.useState("progress_report");
  const [docFile, setDocFile] = React.useState<File | null>(null);
  const [docSubmitting, setDocSubmitting] = React.useState(false);
  const docFileInputRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    setPartialFromList(false);

    try {
      const ws = await getCompanyProjectWorkspace(id);
      setProject(ws.project);
      setMilestones(ws.milestones);
      setRecentUpdates(ws.recent_updates);
      setDocuments(ws.documents ?? []);
      setSchedule(ws.schedule);
    } catch {
      try {
        const list = await listCompanyProjects();
        const found = list.find((p) => p.id.toLowerCase() === id.toLowerCase());
        if (found) {
          setProject(found);
          setMilestones([]);
          setRecentUpdates([]);
          setDocuments([]);
          setSchedule(null);
          setPartialFromList(true);
          toast.message("Limited view", {
            description: "Showing summary from your project list. Refresh the backend if details are missing.",
          });
        } else {
          setProject(null);
          setLoadError("This project is not in your organization or the link is invalid.");
        }
      } catch {
        setProject(null);
        setLoadError("Could not load this project. Check your connection and try again.");
      }
    }

    try {
      const c = await getCompanyProjectCompliance(id);
      setCompliance(c);
    } catch {
      setCompliance(null);
    }

    setLoading(false);
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function onSubmitUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    try {
      await submitCompanyUpdate({
        project_id: id,
        update_date: new Date().toISOString(),
        construction_progress_percent: progressPct ? Number(progressPct) : undefined,
        investment_spent: investmentSpent ? Number(investmentSpent) : undefined,
        employees_hired: employeesHired ? parseInt(employeesHired, 10) : undefined,
        comments: comments || undefined,
      });
      toast.success("Progress update submitted");
      setProgressPct("");
      setInvestmentSpent("");
      setEmployeesHired("");
      setComments("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmitDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !docFile) {
      toast.error("Choose a file to upload");
      return;
    }
    setDocSubmitting(true);
    try {
      await uploadCompanyDocument({
        projectId: id,
        documentType: docType,
        file: docFile,
      });
      toast.success("Document uploaded");
      setDocFile(null);
      if (docFileInputRef.current) docFileInputRef.current.value = "";
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload document");
    } finally {
      setDocSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-full max-w-xl rounded-xl" />
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!project) {
    return (
      <Card className="max-w-lg border-dashed">
        <CardHeader>
          <CardTitle>Project not available</CardTitle>
          <CardDescription>{loadError ?? "We could not load this project."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="default">
            <Link href="/company/projects">
              <ArrowLeft className="mr-2 size-4" />
              Back to projects
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const latest = project.latest_update;
  const constructionPct = latest?.construction_progress_percent ?? null;
  const invCommitted = project.commitment?.investment_committed ?? 0;
  const invSpent = latest?.investment_spent ?? 0;
  const jobsCommitted = project.commitment?.jobs_committed ?? 0;
  const jobsHired = latest?.employees_hired ?? 0;
  const invProgress =
    invCommitted > 0 ? Math.min(100, Math.round((Number(invSpent) / Number(invCommitted)) * 100)) : 0;
  const jobsProgress = jobsCommitted > 0 ? Math.min(100, Math.round((jobsHired / jobsCommitted) * 100)) : 0;

  return (
    <div className="space-y-8 pb-8">
      {partialFromList && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2 text-sm text-amber-950 dark:text-amber-100">
          Showing a summary-only view. Update the API and refresh to see milestones and full activity.
        </p>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="-ml-3 w-fit gap-1 text-muted-foreground" asChild>
            <Link href="/company/projects">
              <ArrowLeft className="size-4" />
              All projects
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {project.project_name ?? "Project"}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {project.company_name ? (
              <span className="inline-flex items-center gap-1">
                <Building2 className="size-3.5 shrink-0" />
                {project.company_name}
              </span>
            ) : null}
            {project.park_name ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" />
                {project.park_name}
              </span>
            ) : null}
            <span>Plot {project.plot_number ?? "—"}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="capitalize">
            {project.status}
          </Badge>
          {project.risk_level ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium capitalize",
                riskStyles(project.risk_level)
              )}
            >
              <Shield className="size-3.5" />
              {project.risk_level} risk
              {project.risk_score != null ? ` · ${project.risk_score.toFixed(0)}` : ""}
            </span>
          ) : null}
        </div>
      </div>

      {/* Hero metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="overflow-hidden border bg-gradient-to-br from-card to-muted/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
              <ClipboardList className="size-3.5" />
              Compliance
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {compliance != null ? `${Math.round(compliance.compliance_score)}%` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {compliance != null ? (
              <Progress value={Math.min(100, compliance.compliance_score)} className="h-1.5" />
            ) : (
              <p className="text-xs text-muted-foreground">Report progress to calculate score.</p>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden border bg-gradient-to-br from-card to-muted/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
              <TrendingUp className="size-3.5" />
              Construction
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {constructionPct != null ? `${constructionPct.toFixed(1)}%` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {constructionPct != null ? (
              <Progress value={Math.min(100, constructionPct)} className="h-1.5" />
            ) : (
              <p className="text-xs text-muted-foreground">No progress update yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden border bg-gradient-to-br from-card to-muted/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
              <IndianRupee className="size-3.5" />
              Investment
            </CardDescription>
            <CardTitle className="text-lg tabular-nums leading-snug">
              {formatInr(Number(invSpent))}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {formatInr(Number(invCommitted))}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Progress value={invProgress} className="h-1.5" />
            <p className="mt-1.5 text-xs text-muted-foreground">{invProgress}% of commitment</p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border bg-gradient-to-br from-card to-muted/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
              <Users className="size-3.5" />
              Employment
            </CardDescription>
            <CardTitle className="text-lg tabular-nums leading-snug">
              {jobsHired}{" "}
              <span className="text-sm font-normal text-muted-foreground">/ {jobsCommitted} jobs</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Progress value={jobsProgress} className="h-1.5" />
            <p className="mt-1.5 text-xs text-muted-foreground">{jobsProgress}% of commitment</p>
          </CardContent>
        </Card>
      </div>

      {schedule && (schedule.construction_start_date || schedule.production_start_date) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4" />
              Planned schedule
            </CardTitle>
            <CardDescription>Key dates from your signed commitment (as on record with the authority).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Construction start</p>
                <p className="mt-0.5 font-medium">{formatDate(schedule.construction_start_date)}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Construction completion</p>
                <p className="mt-0.5 font-medium">{formatDate(schedule.construction_completion_date)}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Production start</p>
                <p className="mt-0.5 font-medium">{formatDate(schedule.production_start_date)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full max-w-2xl grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="reporting">Reporting</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          {compliance && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Compliance detail</CardTitle>
                <CardDescription>Investment and employment versus what was committed for this site.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-muted-foreground">Investment realization</p>
                  <p className="mt-1 text-lg font-medium tabular-nums">
                    {formatInr(compliance.investment_realized)} / {formatInr(compliance.investment_committed)}
                  </p>
                  <p className="text-sm text-muted-foreground">{compliance.investment_percentage}% complete</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Job creation</p>
                  <p className="mt-1 text-lg font-medium tabular-nums">
                    {compliance.jobs_created} / {compliance.jobs_committed}
                  </p>
                  <p className="text-sm text-muted-foreground">{compliance.jobs_percentage}% of commitment</p>
                </div>
              </CardContent>
            </Card>
          )}

          {latest && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Latest submission</CardTitle>
                <CardDescription>Most recent progress update on file.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="text-muted-foreground">{formatDate(latest.update_date)}</p>
                <Separator className="my-3" />
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Built </span>
                    <span className="font-medium">
                      {latest.construction_progress_percent != null
                        ? `${latest.construction_progress_percent}%`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Spend </span>
                    <span className="font-medium tabular-nums">
                      {latest.investment_spent != null ? formatInr(latest.investment_spent) : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Hired </span>
                    <span className="font-medium">{latest.employees_hired ?? "—"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="milestones" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Milestone schedule</CardTitle>
              <CardDescription>Tracked milestones for this allocation (same timeline the authority monitors).</CardDescription>
            </CardHeader>
            <CardContent>
              {milestones.length === 0 ? (
                <p className="text-sm text-muted-foreground">No milestones on record yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Milestone</TableHead>
                      <TableHead>Planned</TableHead>
                      <TableHead>Actual</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {milestones.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.milestone_name}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">{formatDate(m.planned_date)}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">{formatDate(m.actual_date)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {m.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Submission history</CardTitle>
              <CardDescription>
                All progress updates for this project — from your company or from authority staff (newest first).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recentUpdates.length === 0 ? (
                <p className="text-sm text-muted-foreground">No updates submitted yet.</p>
              ) : (
                <ul className="space-y-4">
                  {recentUpdates.map((u, i) => (
                    <li key={u.id}>
                      {i > 0 ? <Separator className="mb-4" /> : null}
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                        <p className="text-sm font-medium">{formatDate(u.update_date)}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.submitted_by ? `By ${u.submitted_by}` : ""}
                        </p>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        {u.construction_progress_percent != null && (
                          <span>{u.construction_progress_percent}% built</span>
                        )}
                        {u.investment_spent != null && (
                          <span className="tabular-nums">{formatInr(u.investment_spent)} spent</span>
                        )}
                        {u.employees_hired != null && <span>{u.employees_hired} hired</span>}
                      </div>
                      {u.comments ? (
                        <p className="mt-2 rounded-md bg-muted/50 p-3 text-sm text-foreground">{u.comments}</p>
                      ) : null}
                      {u.attachments && u.attachments.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {u.attachments.map((att) => (
                            <a
                              key={att.id}
                              href={att.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-primary hover:bg-muted/50"
                            >
                              <Paperclip className="size-3" />
                              {att.file_name || att.attachment_type || "Attachment"}
                              <ExternalLink className="size-3 opacity-70" />
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reporting" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="size-4" />
                Documents on file
              </CardTitle>
              <CardDescription>
                Files you upload here are visible to the monitoring authority on their Documents page.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents registered yet. Add one below.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Uploaded</TableHead>
                      <TableHead className="text-right">Open</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell>
                          <Badge variant="outline" className="text-xs capitalize">
                            {doc.document_type.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">{doc.file_name ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{formatDate(doc.upload_date)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1 text-primary"
                            onClick={() =>
                              downloadDocument(doc.id, doc.file_name ?? undefined).catch((err) =>
                                toast.error(err instanceof Error ? err.message : "Download failed")
                              )
                            }
                          >
                            Download <Download className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Send className="size-4" />
                  Submit progress update
                </CardTitle>
                <CardDescription>
                  Report construction progress, spend, and hiring. This is shared with the monitoring authority.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={onSubmitUpdate} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="progress">Construction progress (%)</Label>
                    <Input
                      id="progress"
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      placeholder="e.g. 45"
                      value={progressPct}
                      onChange={(e) => setProgressPct(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="spent">Investment realized to date (₹)</Label>
                    <Input
                      id="spent"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Amount in INR"
                      value={investmentSpent}
                      onChange={(e) => setInvestmentSpent(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="jobs">Employees hired</Label>
                    <Input
                      id="jobs"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Headcount"
                      value={employeesHired}
                      onChange={(e) => setEmployeesHired(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="comments">Comments</Label>
                    <Input
                      id="comments"
                      placeholder="Optional notes"
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                    {submitting ? "Submitting…" : "Submit update"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="size-4" />
                  Upload document
                </CardTitle>
                <CardDescription>
                  Upload a progress report or compliance file. It is stored on the server for authority review.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={onSubmitDocument} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="docType">Document type</Label>
                    <Input
                      id="docType"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      placeholder="e.g. progress_report, permit"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="docFile">File</Label>
                    <Input
                      id="docFile"
                      ref={docFileInputRef}
                      type="file"
                      required
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg"
                      onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={docSubmitting || !docFile}
                    className="w-full sm:w-auto"
                  >
                    {docSubmitting ? "Uploading…" : "Upload document"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
