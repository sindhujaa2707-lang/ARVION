"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getAuthority,
  getProjects,
  getParkHealthRanking,
  getContractorRiskPropagation,
  getInvestigations,
  getEarlyWarnings,
} from "@/lib/api";
import {
  FolderKanban,
  MapPin,
  Users,
  SearchCheck,
  Activity,
  Search,
  ArrowRight,
} from "lucide-react";

export type CommandItem =
  | { type: "project"; id: string; label: string; subtitle?: string }
  | { type: "park"; id: string; label: string; subtitle?: string }
  | { type: "contractor"; id: string; label: string; subtitle?: string }
  | { type: "investigation"; id: string; label: string; subtitle?: string }
  | { type: "event"; id: string; label: string; subtitle?: string; projectId?: string };

const LIMIT_PER_TYPE = 5;

function fuzzyMatch(query: string, text: string): boolean {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return true;
  let j = 0;
  for (let i = 0; i < t.length && j < q.length; i++) {
    if (t[i] === q[j]) j++;
  }
  return j === q.length;
}

function filterItems<T extends CommandItem>(items: T[], query: string): T[] {
  const q = query.trim();
  if (!q) return items;
  return items.filter((item) => fuzzyMatch(q, item.label) || (item.subtitle && fuzzyMatch(q, item.subtitle)));
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [projects, setProjects] = useState<CommandItem[]>([]);
  const [parks, setParks] = useState<CommandItem[]>([]);
  const [contractors, setContractors] = useState<CommandItem[]>([]);
  const [investigations, setInvestigations] = useState<CommandItem[]>([]);
  const [events, setEvents] = useState<CommandItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!open) {
      setLoaded(false);
      return;
    }
    setQuery("");
    setHighlightIndex(0);
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || loaded) return;
    setLoading(true);
    getAuthority()
      .then((auth) =>
        Promise.all([
          getProjects(auth.id).then((list) =>
            (list || []).slice(0, LIMIT_PER_TYPE).map((p: { id: string; allocation?: { project_name?: string } }) => ({
              type: "project" as const,
              id: p.id,
              label: p.allocation?.project_name || p.id?.slice(0, 8) || "Project",
              subtitle: undefined,
            }))
          ),
          getParkHealthRanking().then((r) =>
            (r.parks || []).slice(0, LIMIT_PER_TYPE).map((p: { park_id: string; park_name: string }) => ({
              type: "park" as const,
              id: p.park_id,
              label: p.park_name,
              subtitle: undefined,
            }))
          ),
          getContractorRiskPropagation().then((r) =>
            (r.contractors || []).slice(0, LIMIT_PER_TYPE).map((c: { contractor_id: string; contractor_name: string }) => ({
              type: "contractor" as const,
              id: c.contractor_id,
              label: c.contractor_name,
              subtitle: undefined,
            }))
          ),
          getInvestigations().then((list) =>
            (list || []).slice(0, LIMIT_PER_TYPE).map((inv) => ({
              type: "investigation" as const,
              id: inv.id,
              label: `Investigation ${inv.status}`,
              subtitle: inv.project_id ? `Project ${inv.project_id.slice(0, 8)}` : undefined,
            }))
          ),
          getEarlyWarnings().then((r) =>
            (r.alerts || []).slice(0, LIMIT_PER_TYPE).map((a: { id: string; reason: string | null; project_id: string | null }) => ({
              type: "event" as const,
              id: a.id,
              label: a.reason || "Alert",
              subtitle: a.project_id ? `Project` : undefined,
              projectId: a.project_id ?? undefined,
            }))
          ),
        ])
      )
      .then(([p, pk, c, i, e]) => {
        setProjects(p);
        setParks(pk);
        setContractors(c);
        setInvestigations(i);
        setEvents(e);
        setLoaded(true);
      })
      .catch(() => setLoaded(true))
      .finally(() => setLoading(false));
  }, [open, loaded]);

  const grouped = useMemo(() => {
    const fp = filterItems(projects, query);
    const fpk = filterItems(parks, query);
    const fc = filterItems(contractors, query);
    const fi = filterItems(investigations, query);
    const fe = filterItems(events, query);
    const groups: { title: string; items: CommandItem[] }[] = [];
    if (fp.length) groups.push({ title: "Projects", items: fp });
    if (fpk.length) groups.push({ title: "Parks", items: fpk });
    if (fc.length) groups.push({ title: "Contractors", items: fc });
    if (fi.length) groups.push({ title: "Investigations", items: fi });
    if (fe.length) groups.push({ title: "Events", items: fe });
    return groups;
  }, [projects, parks, contractors, investigations, events, query]);

  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);
  const totalCount = flatItems.length;

  const navigate = useCallback(
    (item: CommandItem) => {
      switch (item.type) {
        case "project":
          router.push(`/dashboard/projects/${item.id}`);
          break;
        case "park":
          router.push(`/dashboard/parks?park_id=${encodeURIComponent(item.id)}`);
          break;
        case "contractor":
          router.push("/dashboard/contractors");
          break;
        case "investigation":
          router.push("/dashboard/investigations");
          break;
        case "event":
          if (item.projectId) router.push(`/dashboard/projects/${item.projectId}`);
          else router.push("/dashboard/command-center");
          break;
      }
      onClose();
    },
    [router, onClose]
  );

  useEffect(() => {
    setHighlightIndex((i) => (totalCount ? Math.min(i, totalCount - 1) : 0));
  }, [totalCount, query]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || highlightIndex >= totalCount) return;
    let idx = 0;
    const row = el.querySelector(`[data-index="${highlightIndex}"]`);
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlightIndex, totalCount]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIndex((i) => (i < totalCount - 1 ? i + 1 : 0));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIndex((i) => (i > 0 ? i - 1 : totalCount - 1));
        return;
      }
      if (e.key === "Enter" && flatItems[highlightIndex]) {
        e.preventDefault();
        navigate(flatItems[highlightIndex]);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, totalCount, highlightIndex, flatItems, navigate, onClose]);

  if (!open) return null;

  let cursor = 0;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-32 bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-[640px] rounded-xl border border-borderSubtle bg-bgCard shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-borderSubtle">
          <div className="flex items-center gap-3 px-4 py-3">
            <Search className="h-5 w-5 shrink-0 text-textMuted" />
            <input
              ref={inputRef}
              type="search"
              placeholder="Search projects, parks, contractors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full flex-1 bg-transparent text-textPrimary outline-none placeholder:text-textMuted"
              autoComplete="off"
            />
          </div>
        </div>
        <div ref={listRef} className="max-h-[min(60vh,400px)] overflow-y-auto">
          {loading && !loaded ? (
            <div className="px-4 py-6 text-center text-sm text-textMuted">Loading...</div>
          ) : grouped.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-textMuted">No results</div>
          ) : (
            grouped.map((group) => (
              <div key={group.title} className="py-2">
                <p className="px-4 py-1.5 text-xs font-medium uppercase tracking-wide text-textMuted">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const index = cursor++;
                  const isHighlight = index === highlightIndex;
                  return (
                    <button
                      key={`${item.type}-${item.id}`}
                      type="button"
                      data-index={index}
                      onClick={() => navigate(item)}
                      className={`flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition ${
                        isHighlight ? "bg-bgSurface" : "hover:bg-bgSurface/70"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {item.type === "project" && <FolderKanban className="h-4 w-4 shrink-0 text-textMuted" />}
                        {item.type === "park" && <MapPin className="h-4 w-4 shrink-0 text-textMuted" />}
                        {item.type === "contractor" && <Users className="h-4 w-4 shrink-0 text-textMuted" />}
                        {item.type === "investigation" && <SearchCheck className="h-4 w-4 shrink-0 text-textMuted" />}
                        {item.type === "event" && <Activity className="h-4 w-4 shrink-0 text-textMuted" />}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-textPrimary">{item.label}</p>
                          {item.subtitle && (
                            <p className="truncate text-xs text-textSecondary">{item.subtitle}</p>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-textMuted" />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
