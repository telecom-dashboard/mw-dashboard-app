import { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  CheckCircle2,
  Move,
  Network,
  Radio,
  RotateCcw,
  Server,
  Tag,
} from "lucide-react";

import ProtectionTopologyInspector from "./ProtectionTopologyInspector";
import { buildProtectionTopologyGraph } from "./protectionTopologyUtils";

function ProtectionTopoNode({ data, selected }) {
  const isPop = data.isPop;
  const isShared = data.routes.length > 1;
  const isMatched = data.isHighlighted;
  const hasIssue = data.hasIssue;

  return (
    <div
      className={`relative min-w-[148px] cursor-grab rounded-xl border-2 px-3 py-2 shadow-sm transition active:cursor-grabbing ${
        isMatched
          ? "border-amber-500 bg-amber-50 ring-4 ring-amber-200/70"
          : selected
            ? "border-sky-600 bg-sky-50 ring-2 ring-sky-200"
            : isPop
              ? "border-indigo-700 bg-indigo-950 text-white"
              : hasIssue
                ? "border-rose-400 bg-rose-50 text-slate-900"
                : "border-slate-300 bg-white text-slate-900"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-sky-500"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-sky-500"
      />

      {isShared && (
        <span
          className={`absolute -right-2 -top-2.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-xs ${
            isPop ? "bg-amber-400 text-slate-950" : "bg-indigo-600 text-white"
          }`}
        >
          {data.routes.length} routes
        </span>
      )}

      <div className="flex items-center gap-1.5">
        {isPop ? (
          <Server
            className={`h-3.5 w-3.5 shrink-0 ${
              isMatched || selected ? "text-indigo-700" : "text-indigo-300"
            }`}
          />
        ) : (
          <Radio
            className={`h-3.5 w-3.5 shrink-0 ${
              hasIssue ? "text-rose-600" : "text-sky-600"
            }`}
          />
        )}
        <span
          className={`truncate font-mono text-xs font-bold ${
            isPop && !isMatched && !selected ? "text-white" : "text-slate-900"
          }`}
        >
          {data.label}
        </span>
      </div>

      <div
        className={`mt-0.5 flex items-center justify-between gap-2 text-[10px] ${
          isPop && !isMatched && !selected
            ? "text-indigo-200"
            : "text-slate-500"
        }`}
      >
        <span>{isPop ? "POP Node" : "MW Site"}</span>
        <span>
          {data.linkCount} {data.linkCount === 1 ? "link" : "links"}
        </span>
      </div>
    </div>
  );
}

const nodeTypes = {
  protectionNode: ProtectionTopoNode,
};

export default function ProtectionTopologyView({
  topologyRecords = [],
  routesList = [],
  selectedSvlan = "",
  highlightQuery = "",
  basePath = "/client",
  onSelectSvlan,
  emptyMessage = "No protection topology routes found.",
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const [compactLabels, setCompactLabels] = useState(true);
  const [resetTick, setResetTick] = useState(0);

  const graph = useMemo(
    () =>
      buildProtectionTopologyGraph(
        topologyRecords,
        highlightQuery,
        compactLabels
      ),
    [topologyRecords, highlightQuery, compactLabels]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges);

  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
  }, [graph, resetTick, setNodes, setEdges]);

  if (!topologyRecords.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
        {emptyMessage}
      </div>
    );
  }

  const flowKey = `${highlightQuery}|${selectedSvlan}|${compactLabels ? "c" : "f"}|${resetTick}|${graph.nodes.length}`;

  return (
    <div className="space-y-4">
      {/* Topology Toolbar: Route Selector + Layout Controls + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Network className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            POP-to-POP Route:
          </span>
          <select
            value={selectedSvlan}
            onChange={(e) => {
              setSelectedItem(null);
              onSelectSvlan?.(e.target.value);
            }}
            className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Matched Routes ({routesList.length})</option>
            {routesList.map((r) => (
              <option key={r.route_key} value={r.svlan}>
                {r.svlan ? `SVLAN ${r.svlan}` : "No SVLAN"} —{" "}
                {r.pop_to_pop_paths || "Path"} ({r.hop_count} hops
                {r.issue_count > 0 ? `, ${r.issue_count} issue` : ""})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setCompactLabels((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              compactLabels
                ? "border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
            title="Toggle between compact capacity/route labels and full Link ID labels"
          >
            <Tag className="h-3.5 w-3.5" />
            {compactLabels ? "Compact Labels" : "Full Link Labels"}
          </button>

          <button
            type="button"
            onClick={() => setResetTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Reset any dragged nodes back to Smart Auto-Layout"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Layout
          </button>
        </div>

        {/* Compact Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-950" />
            POP Node
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-slate-400 bg-white" />
            MW Site
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-4 bg-emerald-500" />
            Working
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1 w-4 bg-sky-600" />
            Multi-Route Shared
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-rose-500" />
            MW Down / Issue
          </span>
        </div>
      </div>

      {/* Interactive ReactFlow Canvas + Click-to-Inspect Side Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          className={`relative h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 ${
            selectedItem ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          <ReactFlow
            key={flowKey}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            nodesDraggable
            fitView
            fitViewOptions={{ padding: 0.18 }}
            minZoom={0.2}
            maxZoom={1.6}
            onNodeClick={(_, node) =>
              setSelectedItem({ kind: "node", data: node.data })
            }
            onEdgeClick={(_, edge) =>
              setSelectedItem({ kind: "edge", data: edge.data })
            }
            onPaneClick={() => setSelectedItem(null)}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#94a3b8" gap={18} />
            <Controls />
            <MiniMap
              nodeColor={(n) =>
                n.data?.isPop
                  ? "#312e81"
                  : n.data?.hasIssue
                    ? "#f43f5e"
                    : "#0ea5e9"
              }
              maskColor="rgba(148, 163, 184, 0.25)"
            />
          </ReactFlow>

          {!selectedItem && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1 text-[11px] font-medium text-slate-600 shadow-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
              <Move className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Drag any node to rearrange • Click any Node or MW Link to inspect
              routes
            </div>
          )}
        </div>

        <ProtectionTopologyInspector
          selectedItem={selectedItem}
          basePath={basePath}
          onClose={() => setSelectedItem(null)}
          onSelectSvlan={onSelectSvlan}
        />
      </div>

      {/* Compact Linear POP-to-POP Route Summary Below Topology */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
          <span>
            POP-to-POP Routes in Current Topology ({graph.routeCount})
          </span>
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
            Click a route to isolate its POP-to-POP hops
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {routesList
            .filter((r) =>
              topologyRecords.some((rec) => rec.route_key === r.route_key)
            )
            .slice(0, 24)
            .map((r) => {
              const isActive = selectedSvlan && selectedSvlan === r.svlan;
              return (
                <button
                  key={r.route_key}
                  type="button"
                  onClick={() => onSelectSvlan?.(isActive ? "" : r.svlan)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    isActive
                      ? "border-sky-600 bg-sky-600 text-white"
                      : r.issue_count > 0
                        ? "border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                        : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500"
                  }`}
                >
                  {r.issue_count > 0 ? (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>
                    {r.svlan ? `SVLAN ${r.svlan}` : "Path"}:{" "}
                    {r.pop_to_pop_paths || "-"}
                  </span>
                  <span className="opacity-75">({r.hop_count})</span>
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
