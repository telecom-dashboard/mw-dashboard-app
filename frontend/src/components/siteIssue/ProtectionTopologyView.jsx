import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Maximize2,
  Move,
  Network,
  Radio,
  RotateCcw,
  Server,
  Tag,
} from "lucide-react";

import { useTheme } from "../../context/ThemeContext";
import ProtectionTopologyInspector from "./ProtectionTopologyInspector";
import { buildProtectionTopologyGraph } from "./protectionTopologyUtils";

/**
 * Picks the searched site (or top hub/POP node when no search query is active)
 * and gathers 3-4 immediate neighboring sites via BFS so the initial viewport
 * focuses cleanly on a readable neighborhood instead of zooming out to the entire map.
 */
function getFocusNeighborhoodNodeIds(nodes, edges, highlightQuery = "", maxNodes = 5) {
  if (!nodes.length) return [];

  const qUpper = (highlightQuery || "").trim().toUpperCase();
  let anchor = null;

  if (qUpper) {
    anchor =
      nodes.find((n) => n.id === qUpper) ||
      nodes.find((n) => n.data?.isHighlighted) ||
      null;
  }

  if (!anchor) {
    // Prefer a POP or highest-connectivity node so initial view is anchored on a real hub
    anchor =
      [...nodes].sort((a, b) => {
        const aPop = a.data?.isPop ? 1 : 0;
        const bPop = b.data?.isPop ? 1 : 0;
        if (aPop !== bPop) return bPop - aPop;
        return (b.data?.linkCount || 0) - (a.data?.linkCount || 0);
      })[0] || nodes[0];
  }

  const adj = new Map();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (adj.has(e.source)) adj.get(e.source).push(e.target);
    if (adj.has(e.target)) adj.get(e.target).push(e.source);
  }

  const visited = new Set([anchor.id]);
  const queue = [anchor.id];
  const result = [anchor.id];

  while (queue.length > 0 && result.length < maxNodes) {
    const curr = queue.shift();
    for (const nb of adj.get(curr) || []) {
      if (!visited.has(nb)) {
        visited.add(nb);
        result.push(nb);
        queue.push(nb);
        if (result.length >= maxNodes) break;
      }
    }
  }

  return result;
}

function ProtectionTopoNode({ data, selected }) {
  const isPop = data.isPop;
  const isShared = data.routes.length > 1;
  const isMatched = data.isHighlighted;
  const hasIssue = data.hasIssue;

  const baseSurface = isPop
    ? "border-indigo-700 bg-indigo-950 text-white"
    : hasIssue
      ? "border-rose-400 bg-rose-50 text-slate-900 dark:border-rose-500 dark:bg-rose-950/90 dark:text-rose-50"
      : "border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

  return (
    <div
      className={`relative min-w-[148px] cursor-grab rounded-xl border-2 px-3 py-2 shadow-sm transition active:cursor-grabbing ${baseSurface} ${
        isMatched
          ? "!border-violet-600 ring-4 ring-violet-400/60 shadow-md dark:!border-violet-400 dark:ring-violet-500/50"
          : selected
            ? "!border-sky-500 ring-2 ring-sky-300/70"
            : ""
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-sky-500 dark:!border-slate-900"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-white !bg-sky-500 dark:!border-slate-900"
      />

      {isMatched && (
        <span className="absolute -left-2 -top-2.5 rounded-full bg-violet-600 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-white shadow-xs dark:bg-violet-500">
          MATCH
        </span>
      )}

      {isShared && (
        <span
          className={`absolute -right-2 -top-2.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-xs ${
            isPop ? "bg-cyan-400 text-slate-950" : "bg-indigo-600 text-white"
          }`}
        >
          {data.routes.length} routes
        </span>
      )}

      <div className="flex items-center gap-1.5">
        {isPop ? (
          <Server className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
        ) : (
          <Radio
            className={`h-3.5 w-3.5 shrink-0 ${
              hasIssue
                ? "text-rose-600 dark:text-rose-400"
                : "text-sky-600 dark:text-sky-400"
            }`}
          />
        )}
        <span
          className={`truncate font-mono text-xs font-bold ${
            isPop ? "text-white" : "text-slate-900 dark:text-slate-100"
          }`}
        >
          {data.label}
        </span>
      </div>

      <div
        className={`mt-0.5 flex items-center justify-between gap-2 text-[10px] ${
          isPop ? "text-indigo-200" : "text-slate-500 dark:text-slate-400"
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
  const { isDark } = useTheme();
  const [selectedItem, setSelectedItem] = useState(null);
  const [compactLabels, setCompactLabels] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const rfInstanceRef = useRef(null);

  const graph = useMemo(
    () =>
      buildProtectionTopologyGraph(
        topologyRecords,
        highlightQuery,
        compactLabels,
        isDark
      ),
    [topologyRecords, highlightQuery, compactLabels, isDark]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges);

  const focusNeighborhood = useCallback(
    (instance, targetNodes, targetEdges, duration = 260) => {
      if (!instance || !targetNodes.length) return;
      const focusIds = getFocusNeighborhoodNodeIds(
        targetNodes,
        targetEdges,
        highlightQuery,
        5
      );
      if (!focusIds.length) return;
      window.requestAnimationFrame(() => {
        instance.fitView({
          nodes: focusIds.map((id) => ({ id })),
          padding: 0.36,
          minZoom: 0.72,
          maxZoom: 1.15,
          duration,
        });
      });
    },
    [highlightQuery]
  );

  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
  }, [graph, resetTick, setNodes, setEdges]);

  useEffect(() => {
    if (!rfInstanceRef.current || !graph.nodes.length) return;
    const timer = window.setTimeout(() => {
      focusNeighborhood(rfInstanceRef.current, graph.nodes, graph.edges, 260);
    }, 40);
    return () => window.clearTimeout(timer);
  }, [graph, resetTick, focusNeighborhood]);

  const handleFitAll = () => {
    rfInstanceRef.current?.fitView({ padding: 0.16, duration: 300 });
  };

  if (!topologyRecords.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
        {emptyMessage}
      </div>
    );
  }

  const flowKey = `${highlightQuery}|${selectedSvlan}|${compactLabels ? "c" : "f"}|${resetTick}|${graph.nodes.length}`;

  // Distinct MiniMap surface that contrasts clearly against the main canvas in both themes:
  // Light mode -> deep slate-navy MiniMap on light canvas
  // Dark mode  -> elevated cool slate-indigo MiniMap on deep obsidian canvas
  const miniMapStyle = isDark
    ? {
        backgroundColor: "#1e293b",
        border: "1px solid #475569",
        borderRadius: 12,
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.55)",
      }
    : {
        backgroundColor: "#0f172a",
        border: "1px solid #334155",
        borderRadius: 12,
        boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.35)",
      };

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
            title="Reset dragged nodes and re-focus searched site neighborhood"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Layout
          </button>

          <button
            type="button"
            onClick={handleFitAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Zoom out to view the full protection topology"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fit All
          </button>
        </div>

        {/* Compact Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-950" />
            POP Node
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-800" />
            MW Site
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-violet-600" />
            Searched Match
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
            onInit={(instance) => {
              rfInstanceRef.current = instance;
              focusNeighborhood(instance, graph.nodes, graph.edges, 0);
            }}
            nodeTypes={nodeTypes}
            nodesDraggable
            minZoom={0.2}
            maxZoom={1.8}
            onNodeClick={(_, node) =>
              setSelectedItem({ kind: "node", data: node.data })
            }
            onEdgeClick={(_, edge) =>
              setSelectedItem({ kind: "edge", data: edge.data })
            }
            onPaneClick={() => setSelectedItem(null)}
            proOptions={{ hideAttribution: true }}
          >
            <Background color={isDark ? "#334155" : "#cbd5e1"} gap={18} />
            <Controls />
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              style={miniMapStyle}
              nodeColor={(n) =>
                n.data?.isHighlighted
                  ? "#a855f7"
                  : n.data?.hasIssue
                    ? "#fb7185"
                    : n.data?.isPop
                      ? "#6366f1"
                      : "#38bdf8"
              }
              nodeStrokeColor={(n) =>
                n.data?.isHighlighted ? "#f5d0fe" : "transparent"
              }
              nodeStrokeWidth={2}
              maskColor={
                isDark
                  ? "rgba(2, 6, 23, 0.68)"
                  : "rgba(15, 23, 42, 0.58)"
              }
              maskStrokeColor="#38bdf8"
              maskStrokeWidth={2}
            />
          </ReactFlow>

          {!selectedItem && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1 text-[11px] font-medium text-slate-600 shadow-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
              <Move className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Scroll to zoom • Drag nodes • Click any Node or MW Link to inspect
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
