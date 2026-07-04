"use client";

import Link from "next/link";
import * as React from "react";
import { FileBarChart2, IndianRupee, Users, Wand2 } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Button } from "@/components/v0/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/v0/ui/table";
import { Badge } from "@/components/v0/ui/badge";
import { Input } from "@/components/v0/ui/input";
import { Progress } from "@/components/v0/ui/progress";
import { ScrollArea } from "@/components/v0/ui/scroll-area";
import {
  generateMonthlyReports,
  getAuthority,
  reportDelayedProjects,
  reportEmploymentGeneration,
  reportInvestmentRealization,
  reportMonthlyProgress,
} from "@/lib/api";

function formatInr(n: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}

function formatCr(n: number) {
  return `${(n / 1e7).toFixed(2)} Cr`;
}

type InvRow = { project_id: string; investment_committed: number; investment_realized: number; percentage: number };
type EmpRow = { project_id: string; jobs_committed: number; jobs_created: number; percentage: number };

function fillForPct(pct: number) {
  if (pct >= 80) return "hsl(var(--chart-2))";
  if (pct >= 50) return "hsl(var(--chart-1))";
  if (pct >= 25) return "hsl(var(--chart-4))";
  return "hsl(var(--chart-5))";
}

function InvestmentReportCard({
  loading,
  data,
}: {
  loading: boolean;
  data: { investment_realization?: InvRow[] } | null;
}) {
  const rows: InvRow[] = data?.investment_realization ?? [];
  const totalCommitted = rows.reduce((a, r) => a + (r.investment_committed || 0), 0);
  const totalRealized = rows.reduce((a, r) => a + (r.investment_realized || 0), 0);
  const portfolioPct =
    totalCommitted > 0 ? Math.min(100, Math.round((totalRealized / totalCommitted) * 1000) / 10) : 0;
  const chartData = rows.slice(0, 12).map((r) => ({
    name: String(r.project_id).slice(0, 8).toUpperCase(),
    pct: Math.min(100, Math.max(0, Number(r.percentage) || 0)),
  }));

  return (
    <Card className="flex min-h-[420px] flex-col overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <IndianRupee className="size-4" />
          </div>
          <div>
            <CardTitle className="text-base">Investment realization</CardTitle>
            <CardDescription>Committed vs realized per project (includes company-reported spend)</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No projects with commitments in scope.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3 text-center text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Committed</p>
                <p className="font-semibold tabular-nums">{formatCr(totalCommitted)}</p>
                <p className="text-[10px] text-muted-foreground">{formatInr(totalCommitted)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Realized</p>
                <p className="font-semibold tabular-nums">{formatCr(totalRealized)}</p>
                <p className="text-[10px] text-muted-foreground">{formatInr(totalRealized)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Portfolio</p>
                <p className="text-lg font-bold tabular-nums text-primary">{portfolioPct}%</p>
                <Progress value={portfolioPct} className="mt-1 h-1.5" />
              </div>
            </div>

            {chartData.length > 0 && (
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} width={32} />
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, "Realization"]}
                      contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                    />
                    <Bar dataKey="pct" radius={[4, 4, 0, 0]}>
                      {chartData.map((e, i) => (
                        <Cell key={i} fill={fillForPct(e.pct)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <ScrollArea className="h-[min(280px,40vh)] pr-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">Committed</TableHead>
                    <TableHead className="text-right">Realized</TableHead>
                    <TableHead className="w-[120px]">Progress</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 50).map((r) => (
                    <TableRow key={r.project_id}>
                      <TableCell className="font-mono text-xs">
                        <Link
                          href={`/dashboard/projects/${r.project_id}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {String(r.project_id).slice(0, 8).toUpperCase()}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">{formatCr(r.investment_committed)}</TableCell>
                      <TableCell className="text-right text-xs tabular-nums">{formatCr(r.investment_realized)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={Math.min(100, r.percentage)} className="h-2 flex-1" />
                          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                            {r.percentage}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function EmploymentReportCard({
  loading,
  data,
}: {
  loading: boolean;
  data: { employment_generation?: EmpRow[] } | null;
}) {
  const rows: EmpRow[] = data?.employment_generation ?? [];
  const totalPromised = rows.reduce((a, r) => a + (r.jobs_committed || 0), 0);
  const totalCreated = rows.reduce((a, r) => a + (r.jobs_created || 0), 0);
  const portfolioPct =
    totalPromised > 0 ? Math.min(100, Math.round((totalCreated / totalPromised) * 1000) / 10) : 0;
  const chartData = rows.slice(0, 12).map((r) => ({
    name: String(r.project_id).slice(0, 8).toUpperCase(),
    pct: Math.min(100, Math.max(0, Number(r.percentage) || 0)),
  }));

  return (
    <Card className="flex min-h-[420px] flex-col overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="size-4" />
          </div>
          <div>
            <CardTitle className="text-base">Employment generation</CardTitle>
            <CardDescription>Jobs promised vs created (from latest progress update per project)</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No projects with job commitments in scope.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3 text-center text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Promised</p>
                <p className="font-semibold tabular-nums">{formatInr(totalPromised)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Created</p>
                <p className="font-semibold tabular-nums">{formatInr(totalCreated)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Portfolio</p>
                <p className="text-lg font-bold tabular-nums text-primary">{portfolioPct}%</p>
                <Progress value={portfolioPct} className="mt-1 h-1.5" />
              </div>
            </div>

            {chartData.length > 0 && (
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} width={32} />
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, "Jobs realization"]}
                      contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                    />
                    <Bar dataKey="pct" radius={[4, 4, 0, 0]}>
                      {chartData.map((e, i) => (
                        <Cell key={i} fill={fillForPct(e.pct)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <ScrollArea className="h-[min(280px,40vh)] pr-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">Promised</TableHead>
                    <TableHead className="text-right">Created</TableHead>
                    <TableHead className="w-[120px]">Progress</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 50).map((r) => (
                    <TableRow key={r.project_id}>
                      <TableCell className="font-mono text-xs">
                        <Link
                          href={`/dashboard/projects/${r.project_id}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {String(r.project_id).slice(0, 8).toUpperCase()}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">{formatInr(r.jobs_committed)}</TableCell>
                      <TableCell className="text-right text-xs tabular-nums">{formatInr(r.jobs_created)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={Math.min(100, r.percentage)} className="h-2 flex-1" />
                          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                            {r.percentage}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function ReportsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [authorityId, setAuthorityId] = React.useState<string | null>(null);
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [month, setMonth] = React.useState<number>(new Date().getMonth() + 1);
  const [monthly, setMonthly] = React.useState<any | null>(null);
  const [delayed, setDelayed] = React.useState<any | null>(null);
  const [investment, setInvestment] = React.useState<any | null>(null);
  const [employment, setEmployment] = React.useState<any | null>(null);
  const [generating, setGenerating] = React.useState(false);

  const refresh = React.useCallback(async (aid: string, y: number, m: number) => {
    const [mRes, dRes, invRes, empRes] = await Promise.all([
      reportMonthlyProgress(aid, y, m),
      reportDelayedProjects(aid),
      reportInvestmentRealization(aid),
      reportEmploymentGeneration(aid),
    ]);
    setMonthly(mRes);
    setDelayed(dRes);
    setInvestment(invRes);
    setEmployment(empRes);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAuthority()
      .then(async (a) => {
        if (cancelled) return;
        setAuthorityId(a.id);
        await refresh(a.id, year, month);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load reports");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const onRun = async () => {
    if (!authorityId) return;
    setLoading(true);
    try {
      await refresh(authorityId, year, month);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to refresh");
    } finally {
      setLoading(false);
    }
  };

  const onGenerate = async () => {
    if (!authorityId) return;
    try {
      setGenerating(true);
      await generateMonthlyReports(authorityId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to queue report task");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Monthly progress + delayed projects + investment + employment</p>
        </div>
        <Button variant="outline" onClick={onGenerate} disabled={!authorityId || generating}>
          <Wand2 className="h-4 w-4 mr-2" />
          {generating ? "Generating…" : "Generate (Celery)"}
        </Button>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Report filters</CardTitle>
          <CardDescription>Select a month and fetch reports from backend</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="space-y-2">
            <div className="text-sm font-medium">Year</div>
            <Input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-32" />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">Month</div>
            <Input type="number" value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-32" />
          </div>
          <Button onClick={onRun} disabled={!authorityId || loading}>
            Refresh
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Monthly progress</CardTitle>
          <CardDescription>Updates recorded in the selected period</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (monthly?.projects ?? []).length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileBarChart2 />
                </EmptyMedia>
                <EmptyTitle>No updates in this month</EmptyTitle>
                <EmptyDescription>Try a different month or create project updates.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href="/dashboard/projects">Go to projects</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Updates</TableHead>
                  <TableHead>Latest progress</TableHead>
                  <TableHead>Investment spent</TableHead>
                  <TableHead>Employees hired</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(monthly?.projects ?? []).slice(0, 20).map((p: any) => (
                  <TableRow key={p.project_id}>
                    <TableCell className="font-mono">{String(p.project_id).slice(0, 8).toUpperCase()}</TableCell>
                    <TableCell><Badge variant="outline">{p.updates_count}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{p.latest_progress}%</TableCell>
                    <TableCell className="text-muted-foreground">{p.investment_spent}</TableCell>
                    <TableCell className="text-muted-foreground">{p.employees_hired}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Delayed projects</CardTitle>
            <CardDescription>First delayed milestone per project</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : (delayed?.delayed_projects ?? []).length === 0 ? (
              <div className="text-sm text-muted-foreground">No delayed projects reported.</div>
            ) : (
              <div className="space-y-2">
                {(delayed?.delayed_projects ?? []).slice(0, 8).map((d: any, idx: number) => (
                  <div key={d.project_id ?? idx} className="rounded-lg border p-3">
                    <div className="font-mono text-sm">{String(d.project_id).slice(0, 8).toUpperCase()}</div>
                    <div className="text-xs text-muted-foreground">{d.milestone_name}</div>
                    <div className="text-xs text-red-600">{d.days_delayed} days delayed</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <InvestmentReportCard loading={loading} data={investment} />
        <EmploymentReportCard loading={loading} data={employment} />
      </div>
    </div>
  );
}

