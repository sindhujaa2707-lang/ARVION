"use client";

import { useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  MarkerType,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

export type ContractorNode = {
  contractor_id: string;
  contractor_name: string;
  projects_per_contractor: number;
  delayed_projects: number;
  average_risk_score: number;
  contractor_risk_index: number;
};

function contractorColor(riskIndex: number) {
  if (riskIndex >= 70) return "#ef4444";
  if (riskIndex >= 40) return "#eab308";
  return "#22c55e";
}

function buildFlowData(contractors: ContractorNode[]): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  contractors.forEach((c, i) => {
    const color = contractorColor(c.contractor_risk_index);
    nodes.push({
      id: `contractor-${c.contractor_id}`,
      type: "default",
      position: { x: 100 + (i % 4) * 220, y: 80 + Math.floor(i / 4) * 120 },
      data: {
        label: `${c.contractor_name} (Risk: ${c.contractor_risk_index.toFixed(0)})`,
      },
      style: { borderLeftWidth: 4, borderLeftColor: color, background: "#fff", padding: 12, borderRadius: 8 },
    });
    if (i > 0 && i % 3 === 0) {
      edges.push({
        id: `e-${i}-${i - 1}`,
        source: `contractor-${contractors[i].contractor_id}`,
        target: `contractor-${contractors[i - 1].contractor_id}`,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#94a3b8" },
      });
    }
  });
  return { nodes, edges };
}

interface ContractorRiskFlowProps {
  contractors: ContractorNode[];
}

export function ContractorRiskFlow({ contractors }: ContractorRiskFlowProps) {
  const { nodes: initialNodes, edges: initialEdges } = buildFlowData(contractors);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  if (contractors.length === 0) return null;

  return (
    <div className="h-[600px] w-full rounded-lg border border-slate-200 bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
        attributionPosition="bottom-left"
      >
        <Background color="#e2e8f0" gap={12} />
        <Controls />
        <MiniMap nodeColor={(n): string => (n.data?.borderColor as string) || "#94a3b8"} />
      </ReactFlow>
    </div>
  );
}
