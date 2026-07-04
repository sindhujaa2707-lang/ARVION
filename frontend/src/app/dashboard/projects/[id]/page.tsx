"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  api,
  getProjectRisk,
  getProjectDelayPrediction,
  getProjectRiskAnalysis,
  getContractorProjects,
  getContractorRiskPropagation,
  getEarlyWarnings,
  getInvestigations,
  getProjectUpdates,
  listDocumentsByProject,
} from "@/lib/api";

import { DelayPredictionGauge } from "@/components/charts/DelayPredictionGauge";
import { ProjectTimeline } from "@/components/projects/ProjectTimeline";
import { RiskForecastCard } from "@/components/projects/RiskForecastCard";
import { EconomicImpactCard } from "@/components/projects/EconomicImpactCard";

import {
  Calendar,
  ChevronLeft,
  ClipboardList,
  ExternalLink,
  FileText,
  IndianRupee,
  Shield,
  TrendingUp,
  Users,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Badge } from "@/components/v0/ui/badge";
import { Button } from "@/components/v0/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/v0/ui/tabs";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { KPICard } from "@/components/v0/ui/kpi-card";
import { SeverityChip } from "@/components/v0/ui/severity-chip";
import { StatusChip } from "@/components/v0/ui/status-chip";
import { Progress } from "@/components/v0/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [project, setProject] = React.useState<any>(null);
  const [risk, setRisk] = React.useState<{ risk_score: number; risk_level: string; reasons: string[] } | null>(null);
  const [delayPred, setDelayPred] = React.useState<{
    probability_of_delay: number;
    predicted_risk_score: number;
    model_version: string;
    prediction_confidence: number;
  } | null>(null);
  const [riskAnalysis, setRiskAnalysis] = React.useState<{
    risk_score: number;
    confidence: number;
    drivers: Record<string, number>;
    recommended_mitigation: string | null;
  } | null>(null);
  const [forecastContractorRisk, setForecastContractorRisk] = React.useState<number | null>(null);
  const [forecastIncidents, setForecastIncidents] = React.useState<any[]>([]);
  const [forecastInvestigations, setForecastInvestigations] = React.useState<any[]>([]);
  const [submissions, setSubmissions] = React.useState<any[]>([]);
  const [projectDocs, setProjectDocs] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    Promise.all([
      api(`/api/projects/${id}`),
      getProjectRisk(id).catch(() => null),
      getProjectDelayPrediction(id).catch(() => null),
      getProjectRiskAnalysis(id).catch(() => null),
      getContractorProjects().catch(() => ({ items: [] as { contractor_id: string; project_ids: string[] }[] })),
      getContractorRiskPropagation().catch(() => ({ contractors: [] })),
      getEarlyWarnings().then((r) => r.alerts ?? []).catch(() => []),
      getInvestigations({ project_id: id }).catch(() => []),
      getProjectUpdates(id).catch(() => []),
      listDocumentsByProject(id).catch(() => []),
    ])
      .then(([p, r, d, ra, cp, cr, alerts, invs, upds, pdocs]) => {
        setProject(p);
        setRisk(r ?? null);
        setDelayPred(d ?? null);
        setRiskAnalysis(ra ?? null);
        setForecastIncidents((alerts as any[]).filter((a) => a.project_id === id));
        setForecastInvestigations(invs);
        setSubmissions(Array.isArray(upds) ? upds : []);
        setProjectDocs(Array.isArray(pdocs) ? pdocs : []);
        const projectIdsByContractor = (cp as { items: { contractor_id: string; project_ids: string[] }[] }).items ?? [];
        const contractorsWithThisProject = projectIdsByContractor.filter((i) =>
          (i.project_ids ?? []).includes(id)
        );
        const contractorIds = new Set(contractorsWithThisProject.map((i) => i.contractor_id));
        const propagation = (cr as { contractors: { contractor_id: string; contractor_risk_index: number }[] }).contractors ?? [];
        const risks = propagation
          .filter((c) => contractorIds.has(c.contractor_id))
          .map((c) => c.contractor_risk_index);
        const maxContractorRisk = risks.length > 0 ? Math.max(...risks) : null;
        setForecastContractorRisk(maxContractorRisk);
      })
      .catch(() => setProject(null))
      .finally(() => setLoading(false));
  }, [id, router]);

  const commitment = project?.commitment;
  const latestUpdate = project?.latest_update;
  const milestones = (project?.milestones ?? []) as any[];
  const invCommitted = Number(commitment?.investment_committed ?? 0);
  const invSpent = Number(latestUpdate?.investment_spent ?? 0);
  const jobsCommitted = Number(commitment?.jobs_committed ?? 0);
  const jobsHired = Number(latestUpdate?.employees_hired ?? 0);
  const invPct = invCommitted > 0 ? Math.min(100, Math.round((invSpent / invCommitted) * 100)) : 0;
  const jobsPct = jobsCommitted > 0 ? Math.min(100, Math.round((jobsHired / jobsCommitted) * 100)) : 0;

  const projectName = project?.allocation?.project_name ?? `Project ${id.slice(0, 8).toUpperCase()}`;
  const status = String(project?.status ?? "active");
  const riskLevel = (risk?.risk_level ?? "medium") as any;
  const riskScore = risk?.risk_score ?? riskAnalysis?.risk_score ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/projects">
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to projects
          </Link>
        </Button>
        <Badge variant="outline" className="text-xs">
          {id.slice(0, 8).toUpperCase()}
        </Badge>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          {loading ? (
            <>
              <Skeleton className="h-8 w-72 mb-2" />
              <Skeleton className="h-4 w-56" />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{projectName}</h1>
                <StatusChip status={status as any} />
                <SeverityChip severity={riskLevel} label={`${riskLevel} risk`} />
              </div>
              <p className="text-muted-foreground">
                {project?.allocation?.company_name ?? "Company"} • {project?.allocation?.park_name ?? "Industrial park"}
              </p>
            </>
          )}
        </div>

        {riskScore != null && (
          <Card className="py-0">
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <TrendingUp className="h-5 w-5 text-muted-foreground" />
                <div>
                  <div className="text-sm text-muted-foreground">Risk score</div>
                  <div className="text-xl font-semibold">{riskScore}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {loading || !project ? (
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <Tabs defaultValue="summary" className="space-y-6">
          <TabsList className="w-full flex-wrap justify-start gap-1">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="submissions">Submissions</TabsTrigger>
            <TabsTrigger value="risk">Risk & Drivers</TabsTrigger>
            <TabsTrigger value="alerts">Alerts</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <KPICard
                title="Investment Committed"
                value={`₹${(invCommitted / 1e7).toFixed(1)} Cr`}
                subtitle={`${invPct}% realized`}
                icon={IndianRupee}
              />
              <KPICard
                title="Investment Realized"
                value={`₹${(invSpent / 1e7).toFixed(1)} Cr`}
                subtitle="Latest reported"
                icon={IndianRupee}
              />
              <KPICard
                title="Jobs Promised"
                value={jobsCommitted.toLocaleString()}
                subtitle={`${jobsPct}% created`}
                icon={Users}
              />
              <KPICard
                title="Jobs Created"
                value={jobsHired.toLocaleString()}
                subtitle="Latest reported"
                icon={Users}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <IndianRupee className="h-5 w-5" />
                    Investment progress
                  </CardTitle>
                  <CardDescription>Committed vs realized</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={invPct} className="h-3" />
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>₹{(invSpent / 1e7).toFixed(2)} Cr</span>
                    <span>₹{(invCommitted / 1e7).toFixed(2)} Cr</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Jobs progress
                  </CardTitle>
                  <CardDescription>Committed vs created</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={jobsPct} className="h-3" />
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>{jobsHired.toLocaleString()}</span>
                    <span>{jobsCommitted.toLocaleString()}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {delayPred && (
              <DelayPredictionGauge
                probabilityOfDelay={delayPred.probability_of_delay}
                predictedRiskScore={delayPred.predicted_risk_score}
                modelVersion={delayPred.model_version}
                predictionConfidence={delayPred.prediction_confidence}
              />
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              <RiskForecastCard
                project={{
                  completion_percentage: Math.round((invPct + jobsPct) / 2),
                  investment_committed: invCommitted,
                  jobs_committed: jobsCommitted,
                }}
                contractorRisk={forecastContractorRisk != null ? { risk_score: forecastContractorRisk } : null}
                incidents={forecastIncidents}
                investigations={forecastInvestigations}
              />

              <EconomicImpactCard
                project={{
                  investment_committed: invCommitted,
                  jobs_committed: jobsCommitted,
                  completion_percentage: Math.round((invPct + jobsPct) / 2),
                }}
                projectLabel={project?.allocation?.project_name ?? undefined}
              />
            </div>
          </TabsContent>

          <TabsContent value="timeline" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Milestones</CardTitle>
                <CardDescription>Planned vs actual dates</CardDescription>
              </CardHeader>
              <CardContent>
                {milestones.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Calendar />
                      </EmptyMedia>
                      <EmptyTitle>No milestones</EmptyTitle>
                      <EmptyDescription>This project has no milestones yet.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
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
                      {milestones.map((m, idx) => (
                        <TableRow key={m.id ?? idx}>
                          <TableCell className="font-medium">{m.milestone_name ?? "Milestone"}</TableCell>
                          <TableCell className="text-muted-foreground">{m.planned_date ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{m.actual_date ?? "—"}</TableCell>
                          <TableCell>
                            <StatusChip status={(m.status ?? "pending") as any} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <ProjectTimeline projectId={id} project={project} />
          </TabsContent>

          <TabsContent value="submissions" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5" />
                  Progress submissions
                </CardTitle>
                <CardDescription>
                  Every update filed by the company or by authority staff — same source as the company portal Activity
                  tab. Newest first.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {submissions.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <ClipboardList />
                      </EmptyMedia>
                      <EmptyTitle>No submissions yet</EmptyTitle>
                      <EmptyDescription>When the company reports progress, entries appear here automatically.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Submitted by</TableHead>
                        <TableHead>Built %</TableHead>
                        <TableHead>Investment</TableHead>
                        <TableHead>Jobs</TableHead>
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map((u) => (
                        <TableRow key={String(u.id)}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {u.update_date
                              ? new Date(u.update_date).toLocaleString(undefined, {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })
                              : "—"}
                          </TableCell>
                          <TableCell className="font-medium">{u.submitted_by ?? "—"}</TableCell>
                          <TableCell>
                            {u.construction_progress_percent != null ? `${u.construction_progress_percent}%` : "—"}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {u.investment_spent != null
                              ? `₹${Number(u.investment_spent).toLocaleString("en-IN")}`
                              : "—"}
                          </TableCell>
                          <TableCell>{u.employees_hired != null ? u.employees_hired : "—"}</TableCell>
                          <TableCell className="max-w-[280px] text-sm text-muted-foreground">
                            {u.comments ?? "—"}
                            {Array.isArray(u.attachments) && u.attachments.length > 0 ? (
                              <span className="mt-1 flex flex-wrap gap-2">
                                {u.attachments.map((att: { id: string; file_url: string; file_name?: string }) => (
                                  <a
                                    key={att.id}
                                    href={att.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-primary underline"
                                  >
                                    <ExternalLink className="size-3" />
                                    {att.file_name || "Attachment"}
                                  </a>
                                ))}
                              </span>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Registered documents
                </CardTitle>
                <CardDescription>
                  Files linked to this project (company portal or authority). Open links in a new tab.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {projectDocs.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <FileText />
                      </EmptyMedia>
                      <EmptyTitle>No documents</EmptyTitle>
                      <EmptyDescription>No documents are registered for this project yet.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Uploaded</TableHead>
                        <TableHead className="text-right">Link</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projectDocs.map((doc: any) => (
                        <TableRow key={String(doc.id)}>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {String(doc.document_type ?? "document").replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate">{doc.file_name ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {doc.upload_date
                              ? new Date(doc.upload_date).toLocaleDateString(undefined, {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {doc.file_url ? (
                              <a
                                href={doc.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-primary underline"
                              >
                                Open <ExternalLink className="size-3.5" />
                              </a>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="risk" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Risk drivers & mitigation
                </CardTitle>
                <CardDescription>
                  {riskAnalysis ? `Confidence: ${(riskAnalysis.confidence * 100).toFixed(0)}%` : "No risk driver analysis yet"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {riskAnalysis ? (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(riskAnalysis.drivers ?? {}).map(([key, value]) => (
                        <Badge key={key} variant="outline">
                          {key.replace(/_/g, " ")}: {Math.round(value * 100)}%
                        </Badge>
                      ))}
                    </div>
                    {riskAnalysis.recommended_mitigation ? (
                      <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                        <span className="font-medium">Recommended:</span>{" "}
                        <span className="text-muted-foreground">{riskAnalysis.recommended_mitigation}</span>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Shield />
                      </EmptyMedia>
                      <EmptyTitle>No driver breakdown</EmptyTitle>
                      <EmptyDescription>Risk driver analysis is not available for this project yet.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </CardContent>
            </Card>

            {risk?.reasons && risk.reasons.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Risk reasons</CardTitle>
                  <CardDescription>Signals used by the model/service</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                    {risk.reasons.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="alerts" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Early warnings</CardTitle>
                <CardDescription>Alerts linked to this project</CardDescription>
              </CardHeader>
              <CardContent>
                {forecastIncidents.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Shield />
                      </EmptyMedia>
                      <EmptyTitle>No alerts</EmptyTitle>
                      <EmptyDescription>No early warnings are currently linked to this project.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Risk</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {forecastIncidents.slice(0, 10).map((a, idx) => (
                        <TableRow key={a.id ?? idx}>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {String(a.alert_type ?? "alert").replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono">{Number(a.risk_score ?? 0)}</TableCell>
                          <TableCell>
                            <StatusChip status={String(a.status ?? "open") as any} />
                          </TableCell>
                          <TableCell className="max-w-[520px] whitespace-normal">
                            <span className="text-sm text-muted-foreground line-clamp-2">{a.reason ?? "—"}</span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Investigations</CardTitle>
                <CardDescription>Cases created for this project</CardDescription>
              </CardHeader>
              <CardContent>
                {forecastInvestigations.length === 0 ? (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Shield />
                      </EmptyMedia>
                      <EmptyTitle>No investigations</EmptyTitle>
                      <EmptyDescription>No investigations are currently linked to this project.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Updated</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {forecastInvestigations.slice(0, 10).map((inv, idx) => (
                        <TableRow key={inv.id ?? idx}>
                          <TableCell className="font-mono">{String(inv.id ?? "").slice(0, 8).toUpperCase()}</TableCell>
                          <TableCell><StatusChip status={String(inv.status ?? "open") as any} /></TableCell>
                          <TableCell><Badge variant="outline">{String(inv.priority ?? "medium")}</Badge></TableCell>
                          <TableCell className="text-muted-foreground">{String(inv.updated_at ?? inv.created_at ?? "—")}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="details" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Allocation</CardTitle>
                  <CardDescription>Land and plot details</CardDescription>
                </CardHeader>
                <CardContent className="text-sm">
                  {project?.allocation ? (
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-muted-foreground">Plot</dt>
                        <dd className="font-medium">{project.allocation.plot_number ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Land area</dt>
                        <dd className="font-medium">{project.allocation.land_area ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Project name</dt>
                        <dd className="font-medium">{project.allocation.project_name ?? "—"}</dd>
                      </div>
                    </dl>
                  ) : (
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Shield />
                        </EmptyMedia>
                        <EmptyTitle>No allocation</EmptyTitle>
                        <EmptyDescription>This project has no allocation record.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Commitments</CardTitle>
                  <CardDescription>Investment and jobs commitments</CardDescription>
                </CardHeader>
                <CardContent className="text-sm">
                  {project?.commitment ? (
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-muted-foreground">Investment committed</dt>
                        <dd className="font-medium">₹{Number(project.commitment.investment_committed ?? 0).toLocaleString()}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Jobs committed</dt>
                        <dd className="font-medium">{Number(project.commitment.jobs_committed ?? 0).toLocaleString()}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Production start</dt>
                        <dd className="font-medium">{project.commitment.production_start_date ?? "—"}</dd>
                      </div>
                    </dl>
                  ) : (
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Shield />
                        </EmptyMedia>
                        <EmptyTitle>No commitments</EmptyTitle>
                        <EmptyDescription>This project has no commitments record.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
