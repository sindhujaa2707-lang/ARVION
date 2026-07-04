"use client";

import * as React from "react";
import Link from "next/link";
import {
  getAuthority,
  getExecutiveSummary,
  getTopRiskProjects,
  getContractorRiskPropagation,
  getEarlyWarnings,
  listInspections,
} from "@/lib/api";
import {
  FolderKanban,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  IndianRupee,
  Users,
  Eye,
  ClipboardCheck,
  ChevronRight,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Badge } from "@/components/v0/ui/badge";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { KPICard, KPICardSkeleton } from "@/components/v0/ui/kpi-card";
import { SeverityChip } from "@/components/v0/ui/severity-chip";
import { StatusChip } from "@/components/v0/ui/status-chip";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/v0/ui/empty";

import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function DashboardPage() {
  const [summary, setSummary] = React.useState<{
    total_projects: number;
    active_projects: number;
    delayed_projects: number;
    total_investment_committed: number;
    total_investment_realized: number;
    jobs_committed: number;
    jobs_created: number;
    high_risk_projects: number;
    high_risk_companies: number;
  } | null>(null);
  const [topProjects, setTopProjects] = React.useState<
    Array<{ project_id: string; project_name?: string; risk_score: number; status: string }>
  >([]);
  const [warnings, setWarnings] = React.useState<
    Array<{
      id: string;
      project_id: string | null;
      alert_type: string;
      risk_score: number;
      reason: string | null;
      recommended_action: string | null;
      status: string;
      created_at?: string;
    }>
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [upcomingInspections, setUpcomingInspections] = React.useState<
    Array<{ id: string; project_id: string; inspection_date: string | null; inspection_status: string }>
  >([]);

  React.useEffect(() => {
    Promise.all([
      getAuthority().then((a) => Promise.all([getExecutiveSummary(), listInspections(a.id)])),
      getTopRiskProjects(10),
      getEarlyWarnings(),
    ])
      .then(([sumAndInspections, tp, ew]) => {
        const [sum, inspections] = sumAndInspections as any;
        setSummary(sum);
        setTopProjects(tp.items ?? []);
        setWarnings((ew.alerts ?? []) as any);
        const upcoming = (inspections ?? [])
          .filter((i: any) => String(i.inspection_status ?? "scheduled") === "scheduled")
          .slice()
          .sort((a: any, b: any) => String(a.inspection_date ?? "").localeCompare(String(b.inspection_date ?? "")))
          .slice(0, 5)
          .map((i: any) => ({
            id: String(i.id),
            project_id: String(i.project_id),
            inspection_date: i.inspection_date ?? null,
            inspection_status: String(i.inspection_status ?? "scheduled"),
          }));
        setUpcomingInspections(upcoming);
        setError(null);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load dashboard");
        setSummary(null);
        setTopProjects([]);
        setWarnings([]);
        setUpcomingInspections([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const safeSummary = summary ?? {
    total_projects: 0,
    active_projects: 0,
    delayed_projects: 0,
    total_investment_committed: 0,
    total_investment_realized: 0,
    jobs_committed: 0,
    jobs_created: 0,
    high_risk_projects: 0,
    high_risk_companies: 0,
  };

  const onTrack = React.useMemo(
    () => Math.max(0, safeSummary.active_projects - safeSummary.delayed_projects),
    [safeSummary.active_projects, safeSummary.delayed_projects]
  );

  const invPct = React.useMemo(() => {
    const committed = safeSummary.total_investment_committed;
    if (!committed) return 0;
    return Math.round((safeSummary.total_investment_realized / committed) * 100);
  }, [safeSummary.total_investment_committed, safeSummary.total_investment_realized]);

  const jobsPct = React.useMemo(() => {
    const committed = safeSummary.jobs_committed;
    if (!committed) return 0;
    return Math.round((safeSummary.jobs_created / committed) * 100);
  }, [safeSummary.jobs_committed, safeSummary.jobs_created]);

  const riskDistribution = React.useMemo(
    () => [
      { name: "On Track", value: onTrack },
      { name: "Delayed", value: safeSummary.delayed_projects },
      { name: "High Risk", value: safeSummary.high_risk_projects },
    ],
    [onTrack, safeSummary.delayed_projects, safeSummary.high_risk_projects]
  );

  const riskTrend = React.useMemo(
    () => [
      { week: "W1", score: 52 },
      { week: "W2", score: 48 },
      { week: "W3", score: 55 },
      { week: "W4", score: 51 },
      { week: "W5", score: 58 },
      { week: "W6", score: 54 },
      { week: "W7", score: 62 },
      { week: "W8", score: 59 },
      { week: "W9", score: 56 },
      { week: "W10", score: 61 },
      { week: "W11", score: 58 },
      { week: "W12", score: 55 },
    ],
    []
  );

  const projectsByIndustry = React.useMemo(
    () => [
      { industry: "Manufacturing", count: 6 },
      { industry: "Energy", count: 3 },
      { industry: "Automotive", count: 4 },
      { industry: "Pharma", count: 2 },
    ],
    []
  );

  const topRiskProjects = React.useMemo(
    () => (topProjects ?? []).slice(0, 5),
    [topProjects]
  );

  const openAlerts = React.useMemo(() => (warnings ?? []).slice(0, 5), [warnings]);

  const COLORS = ["hsl(var(--chart-2))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <KPICardSkeleton key={i} />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-xl border border-destructive bg-destructive/10 p-8 text-center text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Executive Dashboard</h1>
        <p className="text-muted-foreground">Overview of industrial project monitoring and risk intelligence</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard title="Total Projects" value={safeSummary.total_projects} subtitle="Active monitoring" icon={FolderKanban} />
        <KPICard title="On Track" value={onTrack} subtitle={`${safeSummary.active_projects} active`} icon={CheckCircle} trend={{ value: 5, isPositive: true }} />
        <KPICard title="Delayed" value={safeSummary.delayed_projects} subtitle="Requires attention" icon={AlertTriangle} trend={{ value: 2, isPositive: false }} />
        <KPICard title="High Risk" value={safeSummary.high_risk_projects} subtitle="Immediate action needed" icon={TrendingUp} />
        <KPICard title="Investment Committed" value={`₹${(safeSummary.total_investment_committed / 1e7).toFixed(1)} Cr`} subtitle="Total committed amount" icon={IndianRupee} />
        <KPICard title="Investment Realized" value={`₹${(safeSummary.total_investment_realized / 1e7).toFixed(1)} Cr`} subtitle={`${invPct}% realized`} icon={IndianRupee} />
        <KPICard title="Jobs Promised" value={safeSummary.jobs_committed.toLocaleString()} subtitle="Employment commitment" icon={Users} />
        <KPICard title="Jobs Created" value={safeSummary.jobs_created.toLocaleString()} subtitle={`${jobsPct}% achieved`} icon={Users} trend={{ value: 12, isPositive: true }} />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Risk Distribution</CardTitle>
            <CardDescription>Projects by risk level</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {riskDistribution.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Risk Score Trend</CardTitle>
            <CardDescription>Average risk score over 12 weeks</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={riskTrend}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="week" className="text-xs" />
                  <YAxis domain={[40, 70]} className="text-xs" />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="hsl(var(--chart-1))" strokeWidth={2} dot={{ fill: "hsl(var(--chart-1))" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Projects by Industry</CardTitle>
            <CardDescription>Distribution across sectors</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectsByIndustry} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" className="text-xs" />
                  <YAxis dataKey="industry" type="category" width={100} className="text-xs" />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Top At-Risk Projects</CardTitle>
              <CardDescription>Projects requiring immediate attention</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/projects">
                View All
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {topRiskProjects.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckCircle />
                  </EmptyMedia>
                  <EmptyTitle>No high-risk projects</EmptyTitle>
                  <EmptyDescription>All projects are on track</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="space-y-4">
                {topRiskProjects.map((project) => (
                  <div key={project.project_id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="space-y-1">
                      <Link href={`/dashboard/projects/${project.project_id}`} className="font-medium hover:underline">
                        {project.project_name ?? project.project_id.slice(0, 8)}
                      </Link>
                      <div className="text-sm text-muted-foreground">Status: <StatusChip status={(project.status as any) ?? "active"} /></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-semibold">{project.risk_score}</div>
                        <div className="text-xs text-muted-foreground">Risk Score</div>
                      </div>
                      <SeverityChip severity={project.risk_score >= 70 ? "high" : project.risk_score >= 40 ? "medium" : "low"} />
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/dashboard/projects/${project.project_id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Latest Alerts</CardTitle>
              <CardDescription>Recent notifications requiring action</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/alerts">
                View All
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {openAlerts.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckCircle />
                  </EmptyMedia>
                  <EmptyTitle>No open alerts</EmptyTitle>
                  <EmptyDescription>All alerts have been addressed</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="space-y-4">
                {openAlerts.map((alert) => (
                  <div key={alert.id} className="flex items-start gap-3 p-3 rounded-lg border">
                    <SeverityChip severity={alert.risk_score >= 70 ? "critical" : alert.risk_score >= 40 ? "high" : "medium"} />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {alert.alert_type?.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-sm font-medium">
                          {alert.project_id ? `Project ${alert.project_id.slice(0, 8)}` : "System"}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{alert.reason ?? "—"}</p>
                      <p className="text-xs text-primary">Recommended: {alert.recommended_action ?? "Review"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Upcoming Inspections</CardTitle>
            <CardDescription>Scheduled site inspections</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard/inspections">
              View
              <ChevronRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {upcomingInspections.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardCheck />
                </EmptyMedia>
                <EmptyTitle>No upcoming inspections</EmptyTitle>
                <EmptyDescription>Schedule an inspection to see it here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="space-y-3">
              {upcomingInspections.map((i) => (
                <div key={i.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      Project {i.project_id.slice(0, 8).toUpperCase()}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Date: {i.inspection_date ?? "—"}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/dashboard/projects/${i.project_id}`}>Open project</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
