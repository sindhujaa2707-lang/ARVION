"use client";

import { useEffect, useMemo, useState } from "react";
import { getInsights } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/v0/ui/card";
import { Badge } from "@/components/v0/ui/badge";
import { Skeleton } from "@/components/v0/ui/skeleton";
import { Separator } from "@/components/v0/ui/separator";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/v0/ui/empty";
import { SeverityChip } from "@/components/v0/ui/severity-chip";
import { cn } from "@/lib/utils";
import { Building2, Factory, Globe2, Lightbulb, Sparkles } from "lucide-react";

type Insight = { text: string; category: string; severity?: string };

function categoryMeta(category: string) {
  const c = (category || "").toLowerCase();
  if (c.includes("company") || c === "company")
    return { label: "Company", Icon: Building2, accent: "text-blue-600 dark:text-blue-400" };
  if (c.includes("park") || c === "park")
    return { label: "Industrial park", Icon: Factory, accent: "text-violet-600 dark:text-violet-400" };
  if (c.includes("state") || c.includes("national") || c.includes("region"))
    return { label: "Regional", Icon: Globe2, accent: "text-emerald-600 dark:text-emerald-400" };
  return { label: category || "Insight", Icon: Lightbulb, accent: "text-amber-600 dark:text-amber-400" };
}

function severityToChip(sev?: string): "high" | "medium" | "low" | "none" {
  const s = (sev || "").toLowerCase();
  if (s === "high" || s === "critical") return "high";
  if (s === "medium") return "medium";
  if (s === "low") return "low";
  return "none";
}

function InsightCard({ insight, index }: { insight: Insight; index: number }) {
  const meta = categoryMeta(insight.category);
  const Icon = meta.Icon;
  const chipSev = insight.severity ? severityToChip(insight.severity) : "none";

  return (
    <Card
      className={cn(
        "group relative overflow-hidden border transition-shadow hover:shadow-md",
        insight.severity === "high" && "border-l-4 border-l-destructive",
        insight.severity === "medium" && "border-l-4 border-l-amber-500",
        insight.severity === "low" && "border-l-4 border-l-emerald-500",
        !insight.severity && "border-l-4 border-l-primary/40"
      )}
      style={{ animationDelay: `${Math.min(index * 40, 400)}ms` }}
    >
      <CardHeader className="space-y-3 pb-2">
        <div className="flex items-start justify-between gap-3">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted/80 ring-1 ring-border/60",
              meta.accent
            )}
          >
            <Icon className="size-5" />
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <SeverityChip severity={chipSev} label={!insight.severity ? "Insight" : undefined} />
            <Badge variant="secondary" className="text-[10px] font-normal uppercase tracking-wide">
              {meta.label}
            </Badge>
          </div>
        </div>
        <CardTitle className="text-base font-semibold leading-snug text-foreground line-clamp-none">
          {insight.text}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}

export default function AIInsightsPage() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getInsights()
      .then((d) => setInsights(d.insights ?? []))
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load insights");
        setInsights([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const m = new Map<string, Insight[]>();
    for (const ins of insights) {
      const key = categoryMeta(ins.category).label;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(ins);
    }
    return Array.from(m.entries());
  }, [insights]);

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-9 w-64" />
          <Skeleton className="mt-2 h-5 w-full max-w-xl" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-destructive">Could not load insights</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (insights.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI insights</h1>
          <p className="mt-1 text-muted-foreground">
            Recommendations and findings from the intelligence engine.
          </p>
        </div>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Sparkles className="size-6" />
            </EmptyMedia>
            <EmptyTitle>No insights yet</EmptyTitle>
            <EmptyDescription>
              Insights appear as projects, parks, and companies accumulate enough data to compare benchmarks.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-card via-card to-muted/40 p-6 md:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">AI insights</h1>
              <p className="mt-1 max-w-2xl text-muted-foreground">
                Automated signals across parks, companies, and delivery metrics. Prioritize high-severity items and
                cross-check with live project data.
              </p>
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 self-start md:self-center">
            {insights.length} active insight{insights.length === 1 ? "" : "s"}
          </Badge>
        </div>
      </div>

      {/* Grouped sections for scanability */}
      {grouped.length > 1 ? (
        <div className="space-y-10">
          {grouped.map(([groupName, items]) => (
            <section key={groupName} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{groupName}</h2>
                <Separator className="flex-1" />
                <span className="text-xs text-muted-foreground">{items.length}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((insight, i) => (
                  <InsightCard key={`${groupName}-${i}-${insight.text.slice(0, 24)}`} insight={insight} index={i} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {insights.map((insight, i) => (
            <InsightCard key={i} insight={insight} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
