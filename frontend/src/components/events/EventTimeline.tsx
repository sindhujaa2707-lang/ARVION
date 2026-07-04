"use client";

export type EventSeverity = "critical" | "warning" | "informational";

export interface TimelineEvent {
  id: string;
  time: string; // e.g. "21:53"
  eventType: string; // e.g. "contractor_delay"
  title: string; // short label, e.g. "Contractor delay detected"
  description: string; // e.g. "EV Manufacturing Park — Contractor TexBuild Ltd delayed milestone by 12 days"
  severity: EventSeverity;
}

const severityDotClass: Record<EventSeverity, string> = {
  critical: "bg-danger",
  warning: "bg-warning",
  informational: "bg-accent",
};

// Mock events for UI when no API data is available
const MOCK_EVENTS: TimelineEvent[] = [
  {
    id: "1",
    time: "21:53",
    eventType: "contractor_delay",
    title: "Contractor delay detected",
    description: "EV Manufacturing Park — Contractor TexBuild Ltd delayed milestone by 12 days",
    severity: "critical",
  },
  {
    id: "2",
    time: "21:48",
    eventType: "investment_delay",
    title: "Investment below threshold",
    description: "Pharma Park North — Project Alpha investment realization at 38% (target 40%)",
    severity: "warning",
  },
  {
    id: "3",
    time: "21:42",
    eventType: "milestone_missed",
    title: "Milestone missed",
    description: "Textiles Hub — Construction completion delayed by 45 days",
    severity: "warning",
  },
  {
    id: "4",
    time: "21:35",
    eventType: "investigation_opened",
    title: "Investigation opened",
    description: "Food Processing Zone — Project Beta flagged for compliance review",
    severity: "informational",
  },
  {
    id: "5",
    time: "21:28",
    eventType: "contractor_delay",
    title: "Contractor delay detected",
    description: "Electronics Park — MechPro delayed machinery installation by 8 days",
    severity: "warning",
  },
  {
    id: "6",
    time: "21:15",
    eventType: "milestone_missed",
    title: "Milestone missed",
    description: "EV Manufacturing Park — Trial production deadline missed",
    severity: "critical",
  },
  {
    id: "7",
    time: "21:02",
    eventType: "investment_delay",
    title: "Investment pace low",
    description: "Pharma Park North — Quarterly spend below committed schedule",
    severity: "informational",
  },
];

const REFRESH_LABEL = "Live · updating every 30s";
const MAX_EVENTS = 15;

interface EventTimelineProps {
  events?: TimelineEvent[] | null;
  loading?: boolean;
  useMockData?: boolean;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function EventTimeline({ events, loading, useMockData = true }: EventTimelineProps) {
  const source = (events && events.length > 0) ? events : (useMockData ? MOCK_EVENTS : []);
  const displayEvents = source.slice(0, MAX_EVENTS);

  if (loading) {
    return (
      <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between border-b border-borderSubtle pb-3">
          <h3 className="section-title">Event Timeline</h3>
          <span className="text-xs text-textMuted">{REFRESH_LABEL}</span>
        </div>
        <div className="mt-3 max-h-[420px] space-y-0 overflow-y-auto">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-start gap-3 border-b border-borderSubtle py-3">
              <div className="h-2 w-2 shrink-0 rounded-full bg-bgSurface" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="h-3 w-12 rounded bg-bgSurface/60" />
                <div className="h-4 w-32 rounded bg-bgSurface/40" />
                <div className="h-3 w-full rounded bg-bgSurface/30" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between border-b border-borderSubtle pb-3">
        <h3 className="section-title">Event Timeline</h3>
        <span className="text-xs text-textMuted">{REFRESH_LABEL}</span>
      </div>
      <div className="mt-3 max-h-[420px] overflow-y-auto">
        {displayEvents.length === 0 ? (
          <p className="body-muted py-8 text-center">No recent events detected</p>
        ) : (
          <div className="space-y-0">
            {displayEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 border-b border-borderSubtle py-3 transition hover:bg-bgSurface first:pt-0"
              >
                <div
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${severityDotClass[ev.severity]}`}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-textMuted">{ev.time}</p>
                  <p className="text-sm font-medium text-textPrimary">{ev.title}</p>
                  <p className="text-sm text-textSecondary">{ev.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
