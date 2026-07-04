"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, FolderKanban, Building2, Users, MapPin } from "lucide-react";
import { getAuthority, getProjects, getTopRiskCompanies, getContractorRiskPropagation, getStateRiskHeatmap } from "@/lib/api";

export type SearchEntity =
  | { type: "project"; id: string; name: string }
  | { type: "company"; id: string; name: string }
  | { type: "contractor"; id: string; name: string }
  | { type: "park"; id: string; name: string };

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

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [index, setIndex] = useState<SearchEntity[]>([]);
  const [indexLoaded, setIndexLoaded] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || indexLoaded) return;
    getAuthority()
      .then((auth) =>
        Promise.all([
          getProjects(auth.id),
          getTopRiskCompanies(100),
          getContractorRiskPropagation(),
          getStateRiskHeatmap(),
        ])
      )
      .then(([projects, companiesRes, contractorsRes, parksRes]) => {
        const out: SearchEntity[] = [];
        (projects || []).forEach((p: { id: string; allocation?: { project_name?: string } }) =>
          out.push({ type: "project", id: p.id, name: p.allocation?.project_name || p.id })
        );
        (companiesRes?.items || []).forEach((c: { company_id: string; company_name: string }) =>
          out.push({ type: "company", id: c.company_id, name: c.company_name })
        );
        (contractorsRes?.contractors || []).forEach((c: { contractor_id: string; contractor_name: string }) =>
          out.push({ type: "contractor", id: c.contractor_id, name: c.contractor_name })
        );
        (parksRes?.parks || []).forEach((p: { park_id: string; park_name: string }) =>
          out.push({ type: "park", id: p.park_id, name: p.park_name })
        );
        setIndex(out);
        setIndexLoaded(true);
      })
      .catch(() => setIndexLoaded(true));
  }, [open, indexLoaded]);

  const entities = index;

  const filtered = useCallback(() => {
    const q = query.trim();
    if (!q) return entities.slice(0, 10);
    return entities.filter((e) => fuzzyMatch(q, e.name)).slice(0, 10);
  }, [query, entities]);

  const results = filtered();

  const navigate = useCallback(
    (e: SearchEntity) => {
      if (e.type === "project") router.push(`/dashboard/projects/${e.id}`);
      if (e.type === "contractor") router.push("/dashboard/contractors");
      if (e.type === "company" || e.type === "park") router.push("/dashboard/analytics");
      setQuery("");
      setOpen(false);
    },
    [router]
  );

  useEffect(() => {
    setHighlight(0);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlight((h) => (h < results.length - 1 ? h + 1 : 0));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight((h) => (h > 0 ? h - 1 : results.length - 1));
        return;
      }
      if (e.key === "Enter" && results[highlight]) {
        e.preventDefault();
        navigate(results[highlight]);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, results, highlight, navigate]);

  const icon = (e: SearchEntity) => {
    switch (e.type) {
      case "project":
        return <FolderKanban className="h-4 w-4" />;
      case "company":
        return <Building2 className="h-4 w-4" />;
      case "contractor":
        return <Users className="h-4 w-4" />;
      case "park":
        return <MapPin className="h-4 w-4" />;
    }
  };

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-borderSubtle dark:bg-bgCard">
        <Search className="ml-3 h-4 w-4 text-slate-400" />
        <input
          type="search"
          placeholder="Search projects, companies, contractors, parks…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="w-full border-0 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:ring-0 dark:text-textPrimary"
        />
      </div>
      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-borderSubtle dark:bg-bgCard">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">No results</div>
          ) : (
            results.map((e, i) => (
              <button
                key={`${e.type}-${e.id}`}
                type="button"
                onClick={() => navigate(e)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${
                  i === highlight
                    ? "bg-blue-50 text-blue-900 dark:bg-accent/20 dark:text-textPrimary"
                    : "text-slate-700 hover:bg-slate-50 dark:text-textSecondary dark:hover:bg-bgSurface/60"
                }`}
              >
                {icon(e)}
                <span className="truncate font-medium">{e.name}</span>
                <span className="ml-auto text-xs text-slate-400 capitalize">{e.type}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
