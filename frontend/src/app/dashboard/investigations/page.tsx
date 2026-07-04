"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  getInvestigations,
  createInvestigation,
  updateInvestigation,
  getTopRiskProjects,
} from "@/lib/api";
import { ListPageSkeleton } from "@/components/ui/ListPageSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchCheck, Plus, Eye, CheckCircle } from "lucide-react";

type Investigation = Awaited<ReturnType<typeof getInvestigations>>[number];

export default function InvestigationsPage() {
  const [list, setList] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [newProjectId, setNewProjectId] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [topProjects, setTopProjects] = useState<Array<{ project_id: string; project_name?: string }>>([]);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const fetchList = useCallback(() => {
    getInvestigations(statusFilter ? { status: statusFilter } : undefined)
      .then(setList)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    getTopRiskProjects(20).then((r) => setTopProjects(r.items ?? []));
  }, []);

  const handleCreate = () => {
    if (!newProjectId.trim()) return;
    setCreating(true);
    createInvestigation(newProjectId.trim(), newPriority)
      .then(() => {
        setNewProjectId("");
        setNewPriority("medium");
        fetchList();
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Create failed"))
      .finally(() => setCreating(false));
  };

  const handleClose = (id: string) => {
    const notes = resolutionNotes[id] ?? "";
    setClosingId(id);
    updateInvestigation(id, { status: "closed", resolution_notes: notes })
      .then(fetchList)
      .catch((e) => setError(e instanceof Error ? e.message : "Update failed"))
      .finally(() => {
        setClosingId(null);
        setResolutionNotes((prev) => ({ ...prev, [id]: "" }));
      });
  };

  const handleStatusChange = (id: string, status: string) => {
    updateInvestigation(id, { status })
      .then(fetchList)
      .catch((e) => setError(e instanceof Error ? e.message : "Update failed"));
  };

  if (loading && list.length === 0) return <ListPageSkeleton />;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <SearchCheck className="h-7 w-7 text-accent" />
            Investigations
          </h1>
          <p className="body-muted mt-1">
            Flagged projects, assign officers, and close with resolution notes.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger bg-danger/10 px-4 py-3 text-danger">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="section-title">Filters</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-borderSubtle bg-bgSurface px-3 py-1.5 text-sm text-textPrimary"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In progress</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        <div className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-borderSubtle bg-bgSurface/50 p-4">
          <div>
            <label className="body-muted block text-xs font-medium">New investigation (project)</label>
            <select
              value={newProjectId}
              onChange={(e) => setNewProjectId(e.target.value)}
              className="mt-1 rounded-lg border border-borderSubtle bg-bgCard px-3 py-2 text-sm text-textPrimary"
            >
              <option value="">Select project</option>
              {topProjects.map((p) => (
                <option key={p.project_id} value={p.project_id}>
                  {p.project_name || p.project_id.slice(0, 8)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="body-muted block text-xs font-medium">Priority</label>
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value)}
              className="mt-1 rounded-lg border border-borderSubtle bg-bgCard px-3 py-2 text-sm text-textPrimary"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={creating || !newProjectId}
            className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create
          </button>
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={SearchCheck}
            title="No investigations yet"
            description="Create an investigation for a flagged project above."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-borderSubtle">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-textSecondary">Project</th>
                  <th className="px-4 py-3 text-left font-medium text-textSecondary">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-textSecondary">Priority</th>
                  <th className="px-4 py-3 text-left font-medium text-textSecondary">Assigned</th>
                  <th className="px-4 py-3 text-left font-medium text-textSecondary">Created</th>
                  <th className="px-4 py-3 text-right font-medium text-textSecondary">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((inv) => (
                  <tr key={inv.id} className="hover:bg-bgSurface/40">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/projects/${inv.project_id}`}
                        className="font-medium text-accent hover:underline"
                      >
                        View project
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          inv.status === "closed"
                            ? "bg-accent/20 text-accent"
                            : inv.status === "in_progress"
                            ? "bg-warning/20 text-warning"
                            : "bg-danger/20 text-danger"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-textPrimary">{inv.priority}</td>
                    <td className="px-4 py-3 text-textSecondary">
                      {inv.assigned_officer_name || "—"}
                    </td>
                    <td className="px-4 py-3 text-textSecondary">
                      {inv.created_at ? new Date(inv.created_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {inv.status !== "closed" && (
                        <>
                          <select
                            value={inv.status}
                            onChange={(e) => handleStatusChange(inv.id, e.target.value)}
                            className="mr-2 rounded border border-borderSubtle bg-bgSurface px-2 py-1 text-xs text-textPrimary"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In progress</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Resolution notes"
                            value={resolutionNotes[inv.id] ?? ""}
                            onChange={(e) =>
                              setResolutionNotes((prev) => ({ ...prev, [inv.id]: e.target.value }))
                            }
                            className="mr-2 max-w-[140px] rounded border border-borderSubtle bg-bgSurface px-2 py-1 text-xs text-textPrimary"
                          />
                          <button
                            type="button"
                            onClick={() => handleClose(inv.id)}
                            disabled={closingId === inv.id}
                            className="inline-flex items-center gap-1 rounded bg-accent/20 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/30 disabled:opacity-50"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Close
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
