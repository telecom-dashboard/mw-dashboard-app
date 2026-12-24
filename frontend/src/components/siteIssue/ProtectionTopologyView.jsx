import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitFork,
  Layers,
  Network,
  Radio,
  SearchCheck,
  Server,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";

import { parseLinkEndpoints } from "./ProtectionVisualViews";

function parsePopEndpoints(popToPopStr) {
  const raw = (popToPopStr || "").trim();
  if (!raw) return new Set();
  const cleaned = raw.replace(/\s*(?:<->|<=>|->|=>|to)\s*/gi, "-");
  const tokens = cleaned
    .split(/[-_/,]+/)
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  return new Set(tokens);
}

function getEdgeStyle(status, routeCount) {
  const s = (status || "").trim().toLowerCase();
  const isShared = routeCount > 1;
  const strokeWidth = isShared ? 3.2 : 2;

  if (s === "working" || !s) {
    return {
      stroke: isShared ? "#0284c7" : "#10b981",
      strokeWidth,
      animated: false,
      labelBg: isShared ? "#e0f2fe" : "#ecfdf5",
      labelColor: isShared ? "#075985" : "#065f46",
      borderColor: isShared ? "#7dd3fc" : "#a7f3d0",
    };
  }
  if (s.includes("partial")) {
    return {
      stroke: "#d97706",
      strokeWidth: strokeWidth + 0.5,
      strokeDasharray: "6 4",
      animated: true,
      labelBg: "#fef3c7",
      labelColor: "#92400e",
      borderColor: "#fcd34d",
    };
  }
  return {
    stroke: "#e11d48",
    strokeWidth: strokeWidth + 0.5,
    strokeDasharray: "6 4",
    animated: true,
    labelBg: "#ffe4e6",
    labelColor: "#9f1239",
    borderColor: "#fda4af",
  };
}

function ProtectionTopoNode({ data, selected }) {
  const isPop = data.isPop;
  const isShared = data.routes.length > 1;
  const isMatched = data.isHighlighted;
  const hasIssue = data.hasIssue;

  return (
    <div
      className={`relative min-w-[148px] rounded-xl border-2 px-3 py-2 shadow-sm transition ${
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
            isPop
              ? "bg-amber-400 text-slate-950"
              : "bg-indigo-600 text-white"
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

function buildProtectionTopologyGraph(records, highlightQuery = "") {
  const qLower = (highlightQuery || "").trim().toLowerCase();

  // Group records by route (SVLAN + POP to POP Paths) to derive hop order and POP endpoints
  const routesByKey = new Map();
  for (const rec of records) {
    const rKey = rec.route_key || `${rec.svlan || ""}::${rec.pop_to_pop_paths || ""}`;
    if (!routesByKey.has(rKey)) {
      routesByKey.set(rKey, {
        routeKey: rKey,
        svlan: (rec.svlan || "").trim(),
        popToPop: (rec.pop_to_pop_paths || "").trim(),
        popTokens: parsePopEndpoints(rec.pop_to_pop_paths),
        hops: [],
      });
    }
    routesByKey.get(rKey).hops.push(rec);
  }

  // Merge shared nodes and shared MW links across all routes
  const nodeMap = new Map();
  const edgeMap = new Map();

  const ensureNode = (siteId) => {
    const key = siteId.trim().toUpperCase();
    if (!nodeMap.has(key)) {
      nodeMap.set(key, {
        id: key,
        label: siteId.trim(),
        isPop: false,
        hasIssue: false,
        routesMap: new Map(),
        links: [],
        colSum: 0,
        colCount: 0,
        minCol: Infinity,
      });
    }
    return nodeMap.get(key);
  };

  for (const route of routesByKey.values()) {
    const hopTotal = route.hops.length;
    route.hops.forEach((rec, idx) => {
      const { siteA, siteB, linkId } = parseLinkEndpoints(rec);
      const aLabel = siteA || `NodeA-${rec.id}`;
      const bLabel = siteB || `NodeB-${rec.id}`;
      if (!aLabel || !bLabel || aLabel.toUpperCase() === bLabel.toUpperCase()) {
        return;
      }

      const nodeA = ensureNode(aLabel);
      const nodeB = ensureNode(bLabel);

      // Mark POP nodes if present in POP-to-POP header or endpoints of the chain
      if (route.popTokens.has(nodeA.id) || idx === 0) {
        if (route.popTokens.size === 0 || route.popTokens.has(nodeA.id) || idx === 0) {
          if (route.popTokens.has(nodeA.id) || (route.popTokens.size === 0 && idx === 0)) {
            nodeA.isPop = true;
          }
        }
      }
      if (route.popTokens.has(nodeB.id) || (route.popTokens.size === 0 && idx === hopTotal - 1)) {
        nodeB.isPop = true;
      }

      // Assign horizontal layer positions along the hop chain
      const colA = idx;
      const colB = idx + 1;
      nodeA.colSum += colA;
      nodeA.colCount += 1;
      nodeA.minCol = Math.min(nodeA.minCol, colA);

      nodeB.colSum += colB;
      nodeB.colCount += 1;
      nodeB.minCol = Math.min(nodeB.minCol, colB);

      const routeInfo = {
        routeKey: route.routeKey,
        svlan: route.svlan,
        popToPop: route.popToPop,
      };
      nodeA.routesMap.set(route.routeKey, routeInfo);
      nodeB.routesMap.set(route.routeKey, routeInfo);

      const isIssue = Boolean(rec.is_mw_issue);
      if (isIssue) {
        nodeA.hasIssue = true;
        nodeB.hasIssue = true;
      }

      // Undirected canonical edge key so shared MW links merge cleanly into one edge
      const pairKey = [nodeA.id, nodeB.id].sort().join("::");
      if (!edgeMap.has(pairKey)) {
        edgeMap.set(pairKey, {
          id: `edge-${pairKey}`,
          source: nodeA.id,
          target: nodeB.id,
          linkId,
          uniqueLinkId: rec.unique_link_id || "",
          vendor: rec.mw_vendor || "",
          config: rec.config || "",
          planCapacity: rec.plan_capacity || "",
          reportCapacity: rec.report_capacity || "",
          mwLinkStatus: rec.mw_link_status || "Working",
          owner: rec.owner || "",
          rca: rec.rca || "",
          mwRemark: rec.mw_remark || "",
          ipMwRemark: rec.ip_mw_remark || "",
          isIssue,
          routesMap: new Map(),
          records: [],
        });
      }

      const edgeEntry = edgeMap.get(pairKey);
      edgeEntry.routesMap.set(route.routeKey, routeInfo);
      edgeEntry.records.push(rec);
      if (isIssue) {
        edgeEntry.isIssue = true;
        edgeEntry.mwLinkStatus = rec.mw_link_status || edgeEntry.mwLinkStatus;
      }
      if (!edgeEntry.rca && rec.rca) edgeEntry.rca = rec.rca;
      if (!edgeEntry.mwRemark && rec.mw_remark) edgeEntry.mwRemark = rec.mw_remark;

      nodeA.links.push(linkId);
      nodeB.links.push(linkId);
    });
  }

  // Group nodes into columns for a clean left-to-right POP-to-POP layout
  const columns = new Map();
  for (const node of nodeMap.values()) {
    const col = node.colCount > 0 ? Math.round(node.colSum / node.colCount) : 0;
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(node);
  }

  const sortedCols = Array.from(columns.keys()).sort((a, b) => a - b);
  const X_GAP = 270;
  const Y_GAP = 110;

  const rfNodes = [];
  sortedCols.forEach((col, colIdx) => {
    const colNodes = columns.get(col);
    // Put multi-route shared nodes and POP nodes near the center/top consistently
    colNodes.sort(
      (a, b) =>
        b.routesMap.size - a.routesMap.size ||
        (b.isPop ? 1 : 0) - (a.isPop ? 1 : 0) ||
        a.label.localeCompare(b.label)
    );
    const totalHeight = (colNodes.length - 1) * Y_GAP;
    const startY = -totalHeight / 2;

    colNodes.forEach((node, rowIdx) => {
      const routes = Array.from(node.routesMap.values());
      const uniqueLinks = Array.from(new Set(node.links));
      const isHighlighted =
        Boolean(qLower) && node.label.toLowerCase().includes(qLower);

      rfNodes.push({
        id: node.id,
        type: "protectionNode",
        position: {
          x: colIdx * X_GAP,
          y: startY + rowIdx * Y_GAP,
        },
        data: {
          label: node.label,
          isPop: node.isPop,
          hasIssue: node.hasIssue,
          isHighlighted,
          routes,
          links: uniqueLinks,
          linkCount: uniqueLinks.length,
        },
      });
    });
  });

  const rfEdges = [];
  for (const edge of edgeMap.values()) {
    const routes = Array.from(edge.routesMap.values());
    const styleMeta = getEdgeStyle(edge.mwLinkStatus, routes.length);
    const isHighlighted =
      Boolean(qLower) &&
      (edge.linkId.toLowerCase().includes(qLower) ||
        edge.uniqueLinkId.toLowerCase().includes(qLower));

    const capText = edge.reportCapacity || edge.planCapacity || "";
    const routeTag = routes.length > 1 ? ` • ×${routes.length} routes` : "";
    const labelText = `${edge.linkId}${capText ? ` (${capText})` : ""}${routeTag}`;

    rfEdges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: "smoothstep",
      animated: styleMeta.animated || isHighlighted,
      label: labelText,
      labelStyle: {
        fill: isHighlighted ? "#92400e" : styleMeta.labelColor,
        fontSize: 10,
        fontWeight: 700,
      },
      labelBgStyle: {
        fill: isHighlighted ? "#fef3c7" : styleMeta.labelBg,
        stroke: isHighlighted ? "#f59e0b" : styleMeta.borderColor,
        strokeWidth: 1,
      },
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 6,
      style: {
        stroke: isHighlighted ? "#f59e0b" : styleMeta.stroke,
        strokeWidth: isHighlighted ? 4 : styleMeta.strokeWidth,
        strokeDasharray: styleMeta.strokeDasharray,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isHighlighted ? "#f59e0b" : styleMeta.stroke,
        width: 14,
        height: 14,
      },
      data: {
        ...edge,
        routes,
      },
    });
  }

  return {
    nodes: rfNodes,
    edges: rfEdges,
    routeCount: routesByKey.size,
  };
}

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

  const graph = useMemo(
    () => buildProtectionTopologyGraph(topologyRecords, highlightQuery),
    [topologyRecords, highlightQuery]
  );

  if (!topologyRecords.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Topology Toolbar: Route Selector + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Network className="h-4 w-4 text-sky-600" />
            POP-to-POP Route:
          </span>
          <select
            value={selectedSvlan}
            onChange={(e) => {
              setSelectedItem(null);
              onSelectSvlan?.(e.target.value);
            }}
            className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
          >
            <option value="">
              All Matched Routes ({routesList.length})
            </option>
            {routesList.map((r) => (
              <option key={r.route_key} value={r.svlan}>
                {r.svlan ? `SVLAN ${r.svlan}` : "No SVLAN"} —{" "}
                {r.pop_to_pop_paths || "Path"} ({r.hop_count} hops
                {r.issue_count > 0 ? `, ${r.issue_count} issue` : ""})
              </option>
            ))}
          </select>
        </div>

        {/* Compact Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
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
          className={`relative h-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 ${
            selectedItem ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.2 }}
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
            <Background color="#cbd5e1" gap={18} />
            <Controls />
            <MiniMap
              nodeColor={(n) =>
                n.data?.isPop
                  ? "#312e81"
                  : n.data?.hasIssue
                    ? "#f43f5e"
                    : "#0ea5e9"
              }
              maskColor="rgba(241, 245, 249, 0.7)"
            />
          </ReactFlow>

          {!selectedItem && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-xs">
              Click any Node or MW Link to inspect all POP-to-POP routes carried by it
            </div>
          )}
        </div>

        {/* Impact & Multi-Route Inspector Panel */}
        {selectedItem && (
          <aside className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
                  {selectedItem.kind === "node"
                    ? selectedItem.data.isPop
                      ? "POP Node Inspector"
                      : "MW Site Inspector"
                    : "MW Link Inspector"}
                </div>
                <h3 className="mt-0.5 truncate font-mono text-sm font-bold text-slate-900">
                  {selectedItem.kind === "node"
                    ? selectedItem.data.label
                    : selectedItem.data.linkId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {selectedItem.kind === "edge" && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600">
                      MW Link Status
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        selectedItem.data.isIssue
                          ? "bg-rose-100 text-rose-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {selectedItem.data.isIssue ? (
                        <ShieldAlert className="h-3 w-3" />
                      ) : (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      {selectedItem.data.mwLinkStatus || "Working"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div>
                      <span className="text-slate-400">Vendor / Config</span>
                      <div className="font-semibold text-slate-800">
                        {[selectedItem.data.vendor, selectedItem.data.config]
                          .filter(Boolean)
                          .join(" • ") || "-"}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Report / Plan Cap</span>
                      <div className="font-semibold text-slate-800">
                        {selectedItem.data.reportCapacity || "-"} /{" "}
                        {selectedItem.data.planCapacity || "-"}
                      </div>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400">Owner</span>
                      <div className="font-semibold text-slate-800">
                        {selectedItem.data.owner || "-"}
                      </div>
                    </div>
                  </div>
                  {(selectedItem.data.rca || selectedItem.data.mwRemark) && (
                    <div className="mt-1 space-y-1 border-t border-slate-200 pt-2 text-[11px] text-rose-800">
                      {selectedItem.data.rca && (
                        <div>
                          <strong>RCA:</strong> {selectedItem.data.rca}
                        </div>
                      )}
                      {selectedItem.data.mwRemark && (
                        <div>
                          <strong>MW Remark:</strong>{" "}
                          {selectedItem.data.mwRemark}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Multi-Route Impact List */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    POP-to-POP Routes Carried (
                    {selectedItem.data.routes?.length || 0})
                  </h4>
                  {(selectedItem.data.routes?.length || 0) > 1 && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                      Multi-Route
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-2">
                  {(selectedItem.data.routes || []).map((route) => (
                    <button
                      key={route.routeKey}
                      type="button"
                      onClick={() => {
                        if (route.svlan) {
                          onSelectSvlan?.(route.svlan);
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-sky-300 hover:bg-sky-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {route.svlan && (
                            <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              SVLAN {route.svlan}
                            </span>
                          )}
                          <span className="truncate font-semibold text-slate-900">
                            {route.popToPop || "Protection Path"}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>

              {selectedItem.kind === "node" && (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <GitFork className="h-3.5 w-3.5 text-sky-600" />
                    Connected MW Links ({selectedItem.data.links?.length || 0})
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(selectedItem.data.links || []).map((lk) => (
                      <span
                        key={lk}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700"
                      >
                        {lk}
                      </span>
                    ))}
                  </div>

                  <Link
                    to={`${basePath}/site-issue-check?site_id=${encodeURIComponent(
                      selectedItem.data.label
                    )}`}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    <SearchCheck className="h-3.5 w-3.5" />
                    Check {selectedItem.data.label} in Site Issue Check
                  </Link>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Compact Linear POP-to-POP Route Summary Below Topology */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
          <span>POP-to-POP Routes in Current Topology ({graph.routeCount})</span>
          <span className="text-[11px] font-normal text-slate-500">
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
                        ? "border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400"
                        : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                  }`}
                >
                  {r.issue_count > 0 ? (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" />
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
