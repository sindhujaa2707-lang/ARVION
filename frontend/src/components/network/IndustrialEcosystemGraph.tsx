"use client";

import { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  MarkerType,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

const PARK_COLOR = "#3b82f6";
const COMPANY_COLOR = "#22c55e";
const CONTRACTOR_COLOR = "#f59e0b";
const PROJECT_COLOR = "#ef4444";

interface ParkItem {
  park_id: string;
  park_name: string;
  health_score: number;
}

interface CompanyItem {
  company_id: string;
  company_name: string;
  projects_total: number;
  projects_delayed: number;
}

interface ContractorItem {
  contractor_id: string;
  contractor_name: string;
  contractor_risk_index: number;
}

interface ProjectItem {
  project_id: string;
  project_name?: string;
  risk_score: number;
}

interface IndustrialEcosystemGraphProps {
  parks: ParkItem[];
  companies: CompanyItem[];
  contractors: ContractorItem[];
  projects: ProjectItem[];
}

function buildEcosystemGraph(
  parks: ParkItem[],
  companies: CompanyItem[],
  contractors: ContractorItem[],
  projects: ProjectItem[]
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const maxPerLayer = 8;
  const pParks = parks.slice(0, 4);
  const pCompanies = companies.slice(0, maxPerLayer);
  const pContractors = contractors.slice(0, maxPerLayer);
  const pProjects = projects.slice(0, maxPerLayer);

  const gapX = 200;
  const gapY = 100;

  pParks.forEach((p, i) => {
    nodes.push({
      id: `park-${p.park_id}`,
      type: "default",
      position: { x: 80, y: 80 + i * gapY },
      data: {
        label: p.park_name,
        borderColor: PARK_COLOR,
        tooltip: `Park · Health: ${p.health_score.toFixed(0)}`,
      },
      style: {
        background: "#1e293b",
        border: `2px solid ${PARK_COLOR}`,
        color: "#f1f5f9",
        padding: 10,
        borderRadius: 8,
      },
    });
  });

  pCompanies.forEach((c, i) => {
    nodes.push({
      id: `company-${c.company_id}`,
      type: "default",
      position: { x: 80 + gapX, y: 60 + i * 70 },
      data: {
        label: c.company_name.length > 18 ? c.company_name.slice(0, 18) + "…" : c.company_name,
        borderColor: COMPANY_COLOR,
        tooltip: `Company · ${c.projects_total} projects · ${c.projects_delayed} delayed`,
      },
      style: {
        background: "#1e293b",
        border: `2px solid ${COMPANY_COLOR}`,
        color: "#f1f5f9",
        padding: 10,
        borderRadius: 8,
      },
    });
    if (pParks[i % pParks.length]) {
      edges.push({
        id: `e-park-${pParks[i % pParks.length].park_id}-company-${c.company_id}`,
        source: `park-${pParks[i % pParks.length].park_id}`,
        target: `company-${c.company_id}`,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#334155" },
      });
    }
  });

  pContractors.forEach((c, i) => {
    nodes.push({
      id: `contractor-${c.contractor_id}`,
      type: "default",
      position: { x: 80 + gapX * 2, y: 60 + i * 70 },
      data: {
        label: c.contractor_name.length > 16 ? c.contractor_name.slice(0, 16) + "…" : c.contractor_name,
        borderColor: CONTRACTOR_COLOR,
        tooltip: `Contractor · Risk index: ${c.contractor_risk_index.toFixed(0)}`,
      },
      style: {
        background: "#1e293b",
        border: `2px solid ${CONTRACTOR_COLOR}`,
        color: "#f1f5f9",
        padding: 10,
        borderRadius: 8,
      },
    });
    if (pCompanies[i % pCompanies.length]) {
      edges.push({
        id: `e-company-${pCompanies[i % pCompanies.length].company_id}-contractor-${c.contractor_id}`,
        source: `company-${pCompanies[i % pCompanies.length].company_id}`,
        target: `contractor-${c.contractor_id}`,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#334155" },
      });
    }
  });

  pProjects.forEach((p, i) => {
    nodes.push({
      id: `project-${p.project_id}`,
      type: "default",
      position: { x: 80 + gapX * 2, y: 500 + i * 60 },
      data: {
        label: (p.project_name || p.project_id.slice(0, 8)).slice(0, 16),
        borderColor: PROJECT_COLOR,
        tooltip: `Project · Risk: ${p.risk_score.toFixed(0)}`,
      },
      style: {
        background: "#1e293b",
        border: `2px solid ${PROJECT_COLOR}`,
        color: "#f1f5f9",
        padding: 8,
        borderRadius: 8,
      },
    });
    if (pCompanies[i % pCompanies.length]) {
      edges.push({
        id: `e-company-${pCompanies[i % pCompanies.length].company_id}-project-${p.project_id}`,
        source: `company-${pCompanies[i % pCompanies.length].company_id}`,
        target: `project-${p.project_id}`,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#334155" },
      });
    }
  });

  return { nodes, edges };
}

function IndustrialEcosystemGraph({
  parks,
  companies,
  contractors,
  projects,
}: IndustrialEcosystemGraphProps) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildEcosystemGraph(parks, companies, contractors, projects),
    [parks, companies, contractors, projects]
  );
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  const isEmpty = parks.length === 0 && companies.length === 0 && contractors.length === 0 && projects.length === 0;

  if (isEmpty) {
    return (
      <div className="flex h-[500px] items-center justify-center rounded-xl border border-border bg-card text-textSecondary">
        No ecosystem data available.
      </div>
    );
  }

  return (
    <div className="h-[600px] w-full rounded-xl border border-border bg-background/50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        attributionPosition="bottom-left"
        onNodeClick={(_, node) => {
          const tooltip = (node.data?.tooltip as string) || node.data?.label;
          if (typeof tooltip === "string") (window as unknown as { __tooltip?: string }).__tooltip = tooltip;
        }}
      >
        <Background color="#334155" gap={16} />
        <Controls className="!bg-card !border-border !text-textPrimary" />
        <MiniMap
          nodeColor={(n): string => (n.data?.borderColor as string) || "#94a3b8"}
          className="!bg-card !border-border"
        />
      </ReactFlow>
      <div className="mt-2 flex flex-wrap gap-3 border-t border-border bg-card px-3 py-2 text-xs text-textSecondary">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PARK_COLOR }} /> Park
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COMPANY_COLOR }} /> Company
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CONTRACTOR_COLOR }} /> Contractor
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PROJECT_COLOR }} /> Project
        </span>
      </div>
    </div>
  );
}

export default IndustrialEcosystemGraph;
