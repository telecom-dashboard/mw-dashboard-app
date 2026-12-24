import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Controls, ReactFlow } from "@xyflow/react";
import { Eye, EyeOff, GitBranch, Loader2, Search, ShieldAlert } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import "@xyflow/react/dist/style.css";

import {
  fetchLinkLevelFlow,
  getLinkLevelView,
  linkLevelQueryKeys,
  pingNodeIp,
  pingPathNodes,
} from "../../api/linkLevelApi";
import { buildLinkLevelFlow } from "../../utils/buildLinkLevelFlow";
import { useLinkLevelStore } from "../../stores/useLinkLevelStore";

import LinkLevelNode from "../../components/flow/LinkLevelNode";
import LinkLevelEdge from "../../components/flow/LinkLevelEdge";
import LinkLevelContextMenu from "../../components/flow/LinkLevelContextMenu";
import {
  fetchTrackerDatabaseStatus,
  lookupSiteIssues,
} from "../../api/siteIssueCheckApi";
import { useAuth } from "../../context/AuthContext";

import LinkLevelIpInfoModal from "../../components/flow/LinkLevelIpInfoModal";
import LinkLevelViewModal from "../../components/flow/LinkLevelViewModal";
import SiteIduPickerModal from "../../components/flow/SiteIduPickerModal";
import SiteIssueResultsPanel from "../../components/siteIssue/SiteIssueResultsPanel";

const nodeTypes = {
  linkLevelNode: LinkLevelNode,
};

const edgeTypes = {
  linkLevelEdge: LinkLevelEdge,
};

const linkLevelFlowDerivedCache = new WeakMap();

function getCachedBuiltFlow(rows) {
  if (!Array.isArray(rows)) {
    return buildLinkLevelFlow([]);
  }

  const cachedFlow = linkLevelFlowDerivedCache.get(rows);
  if (cachedFlow) {
    return cachedFlow;
  }

  const nextFlow = buildLinkLevelFlow(rows);
  linkLevelFlowDerivedCache.set(rows, nextFlow);
  return nextFlow;
}

function TopSearchBar({
  searchInput,
  setSearchInput,
  handleSearchSubmit,
  handleClear,
  findError,
  searching,
  activeTab,
  onChangeTab,
  issueSiteId,
  issueLoading,
  issueVerdict,
  issueCount,
  autoTraceOnSearch,
  onToggleAutoTrace,
  viewMode,
  onChangeViewMode,
  showLegendCard,
  onToggleLegend,
}) {
  const renderIssueTabBadge = () => {
    if (issueLoading) {
      return (
        <Loader2 className="h-3 w-3 animate-spin text-current opacity-80" />
      );
    }
    if (!issueSiteId || !issueVerdict) return null;

    if (issueVerdict === "ISSUE") {
      return (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
          {issueCount}
        </span>
      );
    }
    if (issueVerdict === "WARNING") {
      return (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
          {issueCount}
        </span>
      );
    }
    if (issueVerdict === "OK") {
      return (
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold leading-none text-white">
          ✓
        </span>
      );
    }
    return (
      <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-slate-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
        0
      </span>
    );
  };

  return (
    <div className="z-30 shrink-0 border-b border-slate-200 bg-white px-4 py-2.5 shadow-xs">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2">
        <form
          onSubmit={handleSearchSubmit}
          className="flex w-full flex-wrap items-center gap-2"
        >
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Site ID, POP, or Link ID (e.g. MAW2242, SAW0316)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                {activeTab === "topology" && autoTraceOnSearch
                  ? "Search & Trace"
                  : "Search"}
              </>
            )}
          </button>

          {searchInput && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 2-Tab Unified Workspace Switcher */}
          <div
            className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5"
            role="tablist"
            aria-label="Workspace View"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "topology"}
              onClick={() => onChangeTab("topology")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "topology"
                  ? "bg-white text-sky-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Topology &amp; Trace
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "issues"}
              onClick={() => onChangeTab("issues")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "issues"
                  ? "bg-white text-sky-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Site Issues
              {issueSiteId && (
                <span className="hidden font-mono text-[10px] font-bold text-slate-400 sm:inline">
                  ({issueSiteId})
                </span>
              )}
              {renderIssueTabBadge()}
            </button>
          </div>

          {/* Topology-specific Controls (only visible on Tab 1) */}
          {activeTab === "topology" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleAutoTrace}
                title="Automatically run 1-Click Path Trace when searching a site"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  autoTraceOnSearch
                    ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    autoTraceOnSearch ? "bg-sky-600" : "bg-slate-300"
                  }`}
                />
                Auto-Trace
              </button>

              <div
                className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                role="group"
                aria-label="Link Level View Mode"
              >
                <button
                  type="button"
                  onClick={() => onChangeViewMode("tx")}
                  title="Simple view for Shifting Engineers (Trace Path hero + Ping/Login/Detail)"
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    viewMode === "tx"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  TX Status
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode("rsl")}
                  title="RF / RSL view (Shows RSL, Capacity, TX Power, ATPC)"
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    viewMode === "rsl"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  RSL / RF
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleLegend}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  showLegendCard
                    ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
                title={showLegendCard ? "Hide Legend window" : "Show Legend window"}
              >
                {showLegendCard ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide Legend
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Legend
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {findError && activeTab === "topology" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
            {findError}
          </div>
        )}
      </div>
    </div>
  );
}

function LegendBox({ onHide }) {
  return (
    <div className="absolute right-3 top-3 z-20 w-[220px] rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-md backdrop-blur-sm">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-[11px] font-semibold text-slate-700">Legend</div>
        <button
          type="button"
          onClick={onHide}
          className="rounded border border-slate-300 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Hide
        </button>
      </div>

      <div className="space-y-2">
        <div>
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
            Site
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div className="border border-[#8BC34A] bg-[#C6E0B4] px-1.5 py-1 text-center text-[9px] text-slate-800">
              NEC
            </div>
            <div className="border border-[#8DB3E2] bg-[#D9E2F3] px-1.5 py-1 text-center text-[9px] text-slate-800">
              ZTE
            </div>
            <div className="border border-[#E8B200] bg-[#FFF200] px-1.5 py-1 text-center text-[9px] text-slate-800">
              ALU
            </div>
            <div className="border border-dashed border-[#FF4D4F] bg-white px-1.5 py-1 text-center text-[9px] text-slate-800">
              SIAE
            </div>
            <div className="col-span-2 border border-dotted border-[#2F5597] bg-white px-1.5 py-1 text-center text-[9px] text-slate-800">
              Planned
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
            Link
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700">
              <span className="inline-block h-[2px] w-6 bg-[#8BC34A]" />
              NEC
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700">
              <span className="inline-block h-[2px] w-6 bg-[#8DB3E2]" />
              ZTE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700">
              <span className="inline-block h-[2px] w-6 bg-[#E8B200]" />
              ALU
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, #FF4D4F 0, #FF4D4F 5px, transparent 5px, transparent 8px)",
                }}
              />
              SIAE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, #2F5597 0, #2F5597 2px, transparent 2px, transparent 5px)",
                }}
              />
              Planned
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-slate-50 px-2 py-1 text-[9px] text-slate-600">
          Highlighted path shows selected route to POP
        </div>
      </div>
    </div>
  );
}

function CenterLoadingOverlay({ show, text = "Processing..." }) {
  if (!show) return null;

  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center bg-white/35">
      <div className="flex flex-col items-center gap-3 border border-sky-100 bg-white px-5 py-4 shadow-lg">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-sky-200 border-t-blue-600" />
        <div className="text-sm font-medium text-slate-700">{text}</div>
      </div>
    </div>
  );
}

function PingStat({ label, value }) {
  return (
    <div className="border border-slate-200 bg-slate-50 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-xs font-semibold text-slate-800">{value ?? "-"}</div>
    </div>
  );
}

function PingResultModal({ open, ip, siteId, loading, result, error, onClose }) {
  if (!open) return null;

  const reachable = !!result?.reachable;
  const isPartialLoss =
    reachable &&
    (result?.status_code === "partial_loss" ||
      (result?.packet_loss != null && result.packet_loss > 0));
  const statusText =
    result?.status_label || (reachable ? "Reachable" : "Unreachable");
  const statusClass = !reachable
    ? "border-rose-200 bg-rose-50 text-rose-700"
    : isPartialLoss
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/30 p-4">
      <div className="w-full max-w-md overflow-hidden border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-800">Ping Status</h2>
            <p className="truncate text-[11px] text-slate-500">{ip || "-"}</p>
            <p className="truncate text-[11px] text-slate-500">
              Site: {siteId || "-"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="border border-slate-300 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        <div className="p-3">
          {loading ? (
            <div className="flex min-h-[120px] flex-col items-center justify-center gap-2">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-200 border-t-blue-600" />
              <div className="text-xs font-medium text-slate-600">Pinging...</div>
            </div>
          ) : error ? (
            <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          ) : result ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-wide text-slate-500">
                    Site Status
                  </div>
                  <div className="text-xs font-semibold text-slate-800">
                    Ping Result
                  </div>
                </div>

                <div
                  className={`shrink-0 border px-2 py-1 text-[11px] font-semibold ${statusClass}`}
                >
                  {statusText}
                </div>
              </div>

              {result?.error_message && (
                <div
                  className={`border px-3 py-2 text-xs font-medium ${
                    isPartialLoss
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  {result.error_message}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                <PingStat label="Sent" value={result?.sent} />
                <PingStat label="Recv" value={result?.received} />
                <PingStat
                  label="Loss"
                  value={result?.packet_loss != null ? `${result.packet_loss}%` : "-"}
                />
                <PingStat
                  label="Avg"
                  value={result?.avg_ms != null ? `${result.avg_ms}ms` : "-"}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <PingStat
                  label="Min"
                  value={result?.min_ms != null ? `${result.min_ms}ms` : "-"}
                />
                <PingStat
                  label="Avg"
                  value={result?.avg_ms != null ? `${result.avg_ms}ms` : "-"}
                />
                <PingStat
                  label="Max"
                  value={result?.max_ms != null ? `${result.max_ms}ms` : "-"}
                />
              </div>

              <div className="overflow-hidden border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-700">
                  Raw Output
                </div>
                <pre className="max-h-[180px] overflow-auto bg-slate-950 px-3 py-2 text-[10px] leading-relaxed text-slate-100">
                  {result?.raw_output || "No output returned."}
                </pre>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">No ping result.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function buildHighlightedPath(selectedNodeId, nodesById) {
  const highlightedNodeIds = new Set();
  const highlightedEdgeIds = new Set();

  if (!selectedNodeId || !nodesById.has(selectedNodeId)) {
    return { highlightedNodeIds, highlightedEdgeIds };
  }

  let currentId = selectedNodeId;
  let guard = 0;

  while (currentId && nodesById.has(currentId) && guard < 500) {
    const currentNode = nodesById.get(currentId);
    highlightedNodeIds.add(currentId);

    const parentNodeId = currentNode?.data?.parentNodeId;
    if (!parentNodeId) break;

    highlightedNodeIds.add(parentNodeId);
    highlightedEdgeIds.add(`edge-${parentNodeId}-${currentId}`);

    currentId = parentNodeId;
    guard += 1;
  }

  return { highlightedNodeIds, highlightedEdgeIds };
}

function buildOrderedPathNodes(targetNodeId, nodesById) {
  const reversed = [];
  let currentId = targetNodeId;
  let guard = 0;

  while (currentId && nodesById.has(currentId) && guard < 100) {
    const node = nodesById.get(currentId);
    reversed.push(node);
    const parentNodeId = node?.data?.parentNodeId;
    if (!parentNodeId) break;
    currentId = parentNodeId;
    guard += 1;
  }

  return reversed.reverse();
}

function TracePathResultCard({
  loading,
  error,
  summary,
  targetLabel,
  breakDownlinkInfo,
  onLoginBreakDownlink,
  onPingBreakDownlink,
  onSelectHop,
  onRetrace,
  onClear,
}) {
  const [minimized, setMinimized] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef(null);

  const visible = Boolean(loading || error || summary);

  useEffect(() => {
    if (!visible) {
      setOffset({ x: 0, y: 0 });
      setMinimized(false);
      setDragging(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!dragging) return;

    const handleMouseMove = (e) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      setOffset({
        x: dragStartRef.current.origX + dx,
        y: dragStartRef.current.origY + dy,
      });
    };

    const handleMouseUp = () => {
      setDragging(false);
      dragStartRef.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging]);

  if (!visible) return null;

  const results = summary?.results || [];
  const status = summary?.summary_status;
  const lastUp = summary?.last_reachable;
  const firstDown = summary?.first_unreachable;

  const handleHeaderMouseDown = (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    setDragging(true);
  };

  const compactSummaryText = loading
    ? `Tracing ${targetLabel || "..."}`
    : error
      ? `Trace Error (${targetLabel || "-"})`
      : status === "break_detected"
        ? `✕ BREAK: ${lastUp?.site_id || "?"} → ${firstDown?.site_id || "?"}`
        : status === "all_reachable"
          ? `✓ ${targetLabel || "Path"}: All ${summary?.pingable_hops || 0} UP`
          : status === "all_unreachable"
            ? `✕ ${firstDown?.site_id || targetLabel}: Unreachable`
            : `${targetLabel || "Path"}: No Pingable IP`;

  const compactStatusColor = loading
    ? "text-sky-700"
    : error || status === "break_detected" || status === "all_unreachable"
      ? "text-rose-700"
      : status === "all_reachable"
        ? "text-emerald-700"
        : "text-amber-700";

  return (
    <div
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      className={`absolute bottom-3 right-3 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white/80 shadow-lg backdrop-blur-sm transition-opacity duration-150 ${
        dragging ? "opacity-100 select-none" : "opacity-85 hover:bg-white/95 hover:opacity-100"
      } ${minimized ? "w-auto max-w-[440px]" : "w-[330px] max-w-[calc(100vw-280px)]"}`}
    >
      {minimized ? (
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex cursor-move items-center justify-between gap-2.5 bg-slate-50/90 px-3 py-1.5"
          title="Drag to move"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-[10px] text-slate-400">⋮⋮</span>
            <span className={`truncate text-[11px] font-bold ${compactStatusColor}`}>
              {compactSummaryText}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(false)}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              Expand
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            onMouseDown={handleHeaderMouseDown}
            className="flex cursor-move items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-2"
            title="Drag header to move window"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[11px] text-slate-400">⋮⋮</span>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
                  1-Click Path Trace
                </div>
                <div className="truncate text-xs font-bold text-slate-900">
                  Target: {targetLabel || "-"}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!loading && (
                <button
                  type="button"
                  onClick={onRetrace}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                  title="Run fresh ping bypassing 30s cache"
                >
                  Re-Trace
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                title="Minimize window (keeps node status badges)"
              >
                Min
              </button>
              <button
                type="button"
                onClick={onClear}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="p-2.5 text-[11px]">
            {loading ? (
              <div className="flex items-center gap-2 py-2 text-slate-600">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" />
                <span>Pinging POP → {targetLabel} hops in parallel...</span>
              </div>
            ) : error ? (
              <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-2 text-rose-700">
                {error}
              </div>
            ) : (
              <div className="space-y-2">
                {status === "break_detected" && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-rose-900">
                    <div className="font-extrabold text-rose-800">
                      ✕ BREAK POINT DETECTED
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold">
                      Last UP: <span className="font-mono">{lastUp?.site_id}</span> ({" "}
                      {lastUp?.avg_ms != null ? `${lastUp.avg_ms}ms` : "OK"})
                    </div>
                    <div className="text-[10px] font-semibold text-rose-700">
                      First DOWN: <span className="font-mono">{firstDown?.site_id}</span> ({" "}
                      {firstDown?.status_label || "Unreachable"})
                    </div>
                    {breakDownlinkInfo?.ip && (
                      <div className="mt-2 flex items-center gap-1.5 border-t border-rose-200/80 pt-2">
                        <button
                          type="button"
                          disabled={breakDownlinkInfo.isAlu}
                          onClick={() => {
                            if (breakDownlinkInfo.isAlu) return;
                            onLoginBreakDownlink?.(breakDownlinkInfo);
                          }}
                          className={`flex-1 truncate rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                            breakDownlinkInfo.isAlu
                              ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                              : "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                          }`}
                          title={
                            breakDownlinkInfo.isAlu
                              ? `ALU (${breakDownlinkInfo.ip}) uses Java app — web browser login not supported`
                              : `Open ${breakDownlinkInfo.siteId} ${breakDownlinkInfo.isDownlinkMatch ? "Downlink" : "IDU"} (${breakDownlinkInfo.ip})`
                          }
                        >
                          {breakDownlinkInfo.isAlu ? "ALU " : "Login "}
                          {breakDownlinkInfo.siteId}{" "}
                          {breakDownlinkInfo.isDownlinkMatch ? "Downlink " : ""}
                          ({breakDownlinkInfo.ip})
                        </button>
                        <button
                          type="button"
                          onClick={() => onPingBreakDownlink?.(breakDownlinkInfo)}
                          className="shrink-0 rounded-md border border-sky-300 bg-white px-2 py-1 text-[10px] font-semibold text-sky-700 transition hover:bg-sky-50"
                          title={`Ping ${breakDownlinkInfo.ip}`}
                        >
                          Ping
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {status === "all_reachable" && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-2 font-semibold text-emerald-800">
                    ✓ All {summary.pingable_hops} pingable hop(s) are Reachable
                  </div>
                )}

                {status === "all_unreachable" && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-rose-900">
                    <div className="font-extrabold text-rose-800">
                      ✕ FIRST HOP UNREACHABLE
                    </div>
                    <div className="mt-0.5 text-[10px]">
                      <span className="font-mono font-bold">{firstDown?.site_id}</span> ({" "}
                      {firstDown?.ip}) — {firstDown?.status_label}
                    </div>
                  </div>
                )}

                {status === "no_pingable_ips" && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-800">
                    No management IPs found on this path.
                  </div>
                )}

                <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
                  {results.map((hop) => {
                    const badge =
                      hop.status_code === "no_ip"
                        ? { cls: "bg-slate-400 text-white", txt: "?" }
                        : hop.is_break_point
                          ? { cls: "bg-rose-600 text-white", txt: "✕ BREAK" }
                          : hop.reachable
                            ? hop.status_code === "partial_loss"
                              ? { cls: "bg-amber-500 text-white", txt: "!" }
                              : { cls: "bg-emerald-600 text-white", txt: "✓" }
                            : { cls: "bg-rose-600 text-white", txt: "✕" };

                    return (
                      <button
                        key={hop.node_id}
                        type="button"
                        onClick={() => onSelectHop?.(hop.node_id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1 text-left transition ${
                          hop.is_break_point
                            ? "border-rose-300 bg-rose-50 hover:bg-rose-100"
                            : "border-slate-200 bg-white/90 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`inline-flex shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${badge.cls}`}
                          >
                            {badge.txt}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-mono text-[10px] font-bold text-slate-900">
                              {hop.site_id}
                              {hop.is_pop ? " (POP)" : ""}
                            </div>
                            <div className="truncate text-[9px] text-slate-500">
                              {hop.ip || "No IP"}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[9px] font-semibold">
                          {hop.status_code === "no_ip" ? (
                            <span className="text-slate-400">No IP</span>
                          ) : hop.reachable ? (
                            <span className="text-emerald-700">
                              {hop.avg_ms != null ? `${hop.avg_ms}ms` : "UP"}
                            </span>
                          ) : (
                            <span className="text-rose-700">
                              {hop.status_label || "DOWN"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-1 text-[9px] text-slate-400">
                  <span>
                    {summary?.total_hops || 0} hops • {summary?.elapsed_ms || 0}ms
                  </span>
                  {summary?.cached && <span>Cached (30s)</span>}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function extractHostFromUrl(url) {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    return parsed.hostname || "";
  } catch {
    return "";
  }
}

function resolveLoginUrl(raw) {
  const loginUrl = String(raw?.loginUrl || raw?.login_url || "").trim();
  if (!loginUrl) {
    return "";
  }

  if (/^https?:\/\//i.test(loginUrl)) {
    return loginUrl;
  }

  const protocolValue = String(
    raw?.webProtocol || raw?.web_protocol || raw?.protocol || ""
  )
    .trim()
    .toLowerCase();

  const protocolPrefix = protocolValue === "http" ? "http://" : "https://";

  if (loginUrl.startsWith("//")) {
    return `${protocolPrefix}${loginUrl.slice(2)}`;
  }

  return `${protocolPrefix}${loginUrl}`;
}

function resolveLoginUrlForIp(raw, ipValue) {
  const ip = String(ipValue || "").trim();
  if (!ip) {
    return "";
  }

  const protocolValue = String(
    raw?.webProtocol || raw?.web_protocol || raw?.protocol || ""
  )
    .trim()
    .toLowerCase();

  const protocolPrefix = protocolValue === "https" ? "https://" : "http://";
  return `${protocolPrefix}${ip}`;
}

function getPingIpFromNode(raw) {
  return (
    raw?.pingIp ||
    raw?.ping_ip ||
    raw?.managementIp ||
    raw?.management_ip ||
    raw?.siteNameS1Ip ||
    raw?.site_name_s1_ip ||
    raw?.siteNameS2Ip ||
    raw?.site_name_s2_ip ||
    extractHostFromUrl(raw?.loginUrl || raw?.login_url) ||
    ""
  );
}

export default function AdminLinkLevelPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const [searchParams, setSearchParams] = useSearchParams();
  const handledUrlSiteRef = useRef("");
  const flowRef = useRef(null);
  const didRestoreRef = useRef(false);
  const suppressViewportPersistRef = useRef(false);
  const restoreTimerRef = useRef(null);
  const snapshotTimerRef = useRef(null);
  const queryClient = useQueryClient();
  const {
    searchInput,
    selectedNodeId,
    focusedNodeId,
    storedViewport,
    menu,
    viewData,
    setSearchInput,
    focusNode,
    setViewport,
    openMenu,
    closeMenu,
    setViewData,
    clearViewData,
  } = useLinkLevelStore(
    useShallow((state) => ({
      searchInput: state.searchInput,
      selectedNodeId: state.selectedNodeId,
      focusedNodeId: state.focusedNodeId,
      storedViewport: state.viewport,
      menu: state.menu,
      viewData: state.viewData,
      setSearchInput: state.setSearchInput,
      focusNode: state.focusNode,
      setViewport: state.setViewport,
      openMenu: state.openMenu,
      closeMenu: state.closeMenu,
      setViewData: state.setViewData,
      clearViewData: state.clearViewData,
    }))
  );

  const restoredViewportRef = useRef(storedViewport || null);

  const [flowReady, setFlowReady] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pingModalOpen, setPingModalOpen] = useState(false);
  const [pingLoading, setPingLoading] = useState(false);
  const [pingResult, setPingResult] = useState(null);
  const [pingError, setPingError] = useState("");
  const [pingIp, setPingIp] = useState("");
  const [pingSiteId, setPingSiteId] = useState("");
  const [findError, setFindError] = useState("");
  const [ipInfoModalOpen, setIpInfoModalOpen] = useState(false);
  const [ipInfoLoading, setIpInfoLoading] = useState(false);
  const [ipInfoError, setIpInfoError] = useState("");
  const [ipInfoData, setIpInfoData] = useState(null);
  const [iduPickerState, setIduPickerState] = useState({
    open: false,
    siteId: "",
    idus: [],
    breakTargetSiteId: "",
  });
  const [activeTab, setActiveTab] = useState("topology");
  const [issueSiteId, setIssueSiteId] = useState("");
  const [viewMode, setViewMode] = useState("tx");
  const [autoTraceOnSearch, setAutoTraceOnSearch] = useState(true);
  const [showLegendCard, setShowLegendCard] = useState(false);
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceError, setTraceError] = useState("");
  const [traceSummary, setTraceSummary] = useState(null);
  const [traceTargetNodeId, setTraceTargetNodeId] = useState(null);
  const [traceTargetLabel, setTraceTargetLabel] = useState("");
  const [traceStateByNodeId, setTraceStateByNodeId] = useState({});
  const { data: rows = [], isLoading: loading } = useQuery({
    queryKey: linkLevelQueryKeys.flow,
    queryFn: fetchLinkLevelFlow,
  });

  const {
    data: trackerDbStatus,
    isFetching: trackerDbStatusFetching,
    refetch: refetchTrackerDbStatus,
  } = useQuery({
    queryKey: ["site-issue-check", "status"],
    queryFn: fetchTrackerDatabaseStatus,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const {
    data: siteIssueResult,
    isFetching: siteIssueLoading,
    error: siteIssueQueryError,
  } = useQuery({
    queryKey: ["site-issue-check", "lookup", issueSiteId],
    queryFn: () => lookupSiteIssues(issueSiteId),
    enabled: Boolean(issueSiteId && issueSiteId.trim().length >= 2),
    staleTime: 60 * 1000,
    retry: false,
  });

  const siteIssueErrorText = useMemo(() => {
    if (!siteIssueQueryError) return "";
    const detail = siteIssueQueryError?.response?.data?.detail;
    return typeof detail === "string"
      ? detail
      : siteIssueQueryError?.message || "Failed to look up Site ID.";
  }, [siteIssueQueryError]);

  const totalIssueCount = useMemo(() => {
    const s = siteIssueResult?.summary;
    if (!s) return 0;
    return (
      Number(s.issue_tracker_active || 0) +
      Number(s.rsl_tracker_active || 0) +
      Number(s.high_utilization_active || 0) +
      Number(s.weekly_utilization_over_70 || 0) +
      Number(s.protection_tracker_active || 0)
    );
  }, [siteIssueResult]);

  const hasStoredViewport = useMemo(() => {
    return Boolean(
      storedViewport &&
        Number.isFinite(storedViewport.x) &&
        Number.isFinite(storedViewport.y) &&
        Number.isFinite(storedViewport.zoom)
    );
  }, [storedViewport]);

  const initialViewport = useMemo(() => {
    if (hasStoredViewport) {
      return storedViewport;
    }

    return undefined;
  }, [hasStoredViewport, storedViewport]);

  useEffect(() => {
    restoredViewportRef.current = storedViewport || null;
  }, [storedViewport]);

  const captureViewportState = useCallback(() => {
    const viewport = flowRef.current?.getViewport?.();

    if (
      viewport &&
      Number.isFinite(viewport.x) &&
      Number.isFinite(viewport.y) &&
      Number.isFinite(viewport.zoom)
    ) {
      restoredViewportRef.current = viewport;
      setViewport(viewport);
    }
  }, [setViewport]);

  const scheduleViewportSnapshot = useCallback((delay = 0) => {
    if (snapshotTimerRef.current) {
      window.clearTimeout(snapshotTimerRef.current);
    }

    snapshotTimerRef.current = window.setTimeout(() => {
      captureViewportState();
      suppressViewportPersistRef.current = false;
      snapshotTimerRef.current = null;
    }, delay);
  }, [captureViewportState]);

  useEffect(() => {
    return () => {
      if (restoreTimerRef.current) {
        window.clearTimeout(restoreTimerRef.current);
      }

      if (snapshotTimerRef.current) {
        window.clearTimeout(snapshotTimerRef.current);
      }

      const viewport = flowRef.current?.getViewport?.() || restoredViewportRef.current;
      restoredViewportRef.current = viewport;
      if (
        viewport &&
        Number.isFinite(viewport.x) &&
        Number.isFinite(viewport.y) &&
        Number.isFinite(viewport.zoom)
      ) {
        setViewport(viewport);
      }
    };
  }, [setViewport]);

  const flow = useMemo(() => getCachedBuiltFlow(rows), [rows]);

  const nodesById = useMemo(() => {
    return new Map(flow.nodes.map((node) => [node.id, node]));
  }, [flow.nodes]);

  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    return buildHighlightedPath(selectedNodeId, nodesById);
  }, [selectedNodeId, nodesById]);

  const searchableNodes = useMemo(() => {
    return flow.nodes.map((node) => {
      const siteId = String(node.data?.siteId || node.data?.label || "").trim().toLowerCase();
      const popSite = String(node.data?.popSite || "").trim().toLowerCase();
      const linkId = String(node.data?.linkId || "").trim().toLowerCase();

      return {
        node,
        siteId,
        popSite,
        linkId,
      };
    });
  }, [flow.nodes]);

  const searchableEdges = useMemo(() => {
    return flow.edges.map((edge) => {
      const linkId = String(edge.data?.linkId || "").trim().toLowerCase();

      return {
        edge,
        linkId,
        focusNodeId:
          (edge.target && nodesById.has(edge.target) && edge.target) ||
          (edge.source && nodesById.has(edge.source) && edge.source) ||
          null,
      };
    });
  }, [flow.edges, nodesById]);

  const handlePing = useCallback(async (nodeDataOrNode) => {
    const raw = nodeDataOrNode?.data ? nodeDataOrNode.data : nodeDataOrNode;

    if (raw?.isPop && Number(raw?.uniqueIduIpCount || 0) > 1 && Array.isArray(raw?.siteIdus)) {
      setIduPickerState({
        open: true,
        siteId: raw?.siteId || raw?.label || "",
        idus: raw.siteIdus,
        breakTargetSiteId: "",
      });
      return;
    }

    const ip = getPingIpFromNode(raw);
    const relatedSiteId =
      raw?.relatedSite ||
      raw?.relatedSiteId ||
      raw?.siteId ||
      raw?.label ||
      raw?.site_name_s1 ||
      raw?.site_name_s2 ||
      raw?.sitea_id ||
      raw?.siteb_id ||
      "";

    setPingModalOpen(true);
    setPingIp(ip);
    setPingSiteId(relatedSiteId);
    setPingResult(null);
    setPingError("");

    if (!ip) {
      setPingLoading(false);
      setPingError("This node does not have a ping IP.");
      return;
    }

    setPingLoading(true);

    try {
      const result = await pingNodeIp(ip);
      setPingResult(result);
    } catch (error) {
      setPingError(
        error?.response?.data?.detail ||
          error?.response?.data?.message ||
          error?.message ||
          "Ping request failed."
      );
    } finally {
      setPingLoading(false);
    }
  }, []);

  const handleClearTrace = useCallback(() => {
    setTraceLoading(false);
    setTraceError("");
    setTraceSummary(null);
    setTraceTargetNodeId(null);
    setTraceTargetLabel("");
    setTraceStateByNodeId({});
  }, []);

  const handleTracePath = useCallback(
    async (nodeDataOrNode, { forceRefresh = false } = {}) => {
      let targetNode = null;
      if (nodeDataOrNode?.id && nodesById.has(nodeDataOrNode.id)) {
        targetNode = nodesById.get(nodeDataOrNode.id);
      } else if (nodeDataOrNode) {
        const raw = nodeDataOrNode?.data ? nodeDataOrNode.data : nodeDataOrNode;
        targetNode = flow.nodes.find(
          (n) =>
            (raw?.linkId && n.data?.linkId === raw.linkId) ||
            (raw?.siteId && n.data?.siteId === raw.siteId)
        );
      }

      if (!targetNode) return;

      const tracedSiteId = String(
        targetNode.data?.siteId || targetNode.data?.label || ""
      )
        .trim()
        .toUpperCase();
      if (tracedSiteId.length >= 2) {
        setIssueSiteId(tracedSiteId);
      }

      focusNode(targetNode.id);
      const orderedNodes = buildOrderedPathNodes(targetNode.id, nodesById);
      if (!orderedNodes.length) return;

      const checkingMap = {};
      orderedNodes.forEach((n) => {
        checkingMap[n.id] = { status: "checking" };
      });

      setTraceTargetNodeId(targetNode.id);
      setTraceTargetLabel(targetNode.data?.label || targetNode.data?.siteId || "");
      setTraceLoading(true);
      setTraceError("");
      setTraceSummary(null);
      setTraceStateByNodeId(checkingMap);

      let payloadNodes = [];

      if (targetNode.data?.isPop) {
        const popIdus = Array.isArray(targetNode.data?.siteIdus)
          ? targetNode.data.siteIdus
          : [];
        const groupedByIp = new Map();
        popIdus.forEach((idu) => {
          const cleanIp = String(idu?.ip || "").trim();
          if (!cleanIp) return;
          if (!groupedByIp.has(cleanIp)) {
            groupedByIp.set(cleanIp, { ip: cleanIp, peers: [] });
          }
          const peer = String(idu?.peerSite || "").trim();
          if (peer && !groupedByIp.get(cleanIp).peers.includes(peer)) {
            groupedByIp.get(cleanIp).peers.push(peer);
          }
        });

        const popSiteLabel = targetNode.data?.siteId || targetNode.data?.label || targetNode.id;
        if (groupedByIp.size > 0) {
          payloadNodes = Array.from(groupedByIp.values()).map((entry) => ({
            node_id: `${targetNode.id}::${entry.ip}`,
            site_id:
              entry.peers.length > 0
                ? `${popSiteLabel} → ${entry.peers.join(", ")}`
                : popSiteLabel,
            ip: entry.ip,
            is_pop: true,
          }));
        } else {
          payloadNodes = [
            {
              node_id: targetNode.id,
              site_id: popSiteLabel,
              ip: getPingIpFromNode(targetNode.data) || null,
              is_pop: true,
            },
          ];
        }
      } else {
        payloadNodes = orderedNodes.map((n, idx) => {
          let resolvedIp = getPingIpFromNode(n.data) || null;
          if (n.data?.isPop && idx + 1 < orderedNodes.length) {
            const nextSiteId = String(
              orderedNodes[idx + 1]?.data?.siteId ||
                orderedNodes[idx + 1]?.data?.label ||
                ""
            )
              .trim()
              .toUpperCase();
            const popIdus = Array.isArray(n.data?.siteIdus) ? n.data.siteIdus : [];
            const facingFirstHop = popIdus.find(
              (idu) =>
                idu.direction === "downlink" &&
                String(idu.peerSite || "").trim().toUpperCase() === nextSiteId &&
                String(idu.ip || "").trim()
            );
            if (facingFirstHop?.ip) {
              resolvedIp = facingFirstHop.ip;
            }
          }
          return {
            node_id: n.id,
            site_id: n.data?.siteId || n.data?.label || n.id,
            ip: resolvedIp,
            is_pop: Boolean(n.data?.isPop),
          };
        });
      }

      try {
        const res = await pingPathNodes(payloadNodes, { forceRefresh });
        const nextState = {};
        if (targetNode.data?.isPop) {
          const results = res?.results || [];
          const pingable = results.filter((h) => h.status_code !== "no_ip");
          if (pingable.length === 0) {
            nextState[targetNode.id] = { status: "no_ip", avgMs: null, statusLabel: "No IP" };
          } else {
            const anyDown = pingable.some((h) => !h.reachable);
            const anyPartial = pingable.some((h) => h.status_code === "partial_loss");
            const reachableMs = pingable
              .map((h) => h.avg_ms)
              .filter((v) => v != null);
            const bestMs = reachableMs.length ? Math.min(...reachableMs) : null;
            nextState[targetNode.id] = {
              status: anyDown
                ? "down"
                : anyPartial
                  ? "partial_loss"
                  : "reachable",
              avgMs: bestMs,
              statusLabel: anyDown
                ? `${pingable.filter((h) => !h.reachable).length}/${pingable.length} IDU Unreachable`
                : `All ${pingable.length} IDU Reachable`,
            };
          }
        } else {
          for (const hop of res?.results || []) {
            let status = "down";
            if (hop.status_code === "no_ip") {
              status = "no_ip";
            } else if (hop.is_break_point) {
              status = "break_point";
            } else if (hop.reachable) {
              status =
                hop.status_code === "partial_loss" ? "partial_loss" : "reachable";
            }
            nextState[hop.node_id] = {
              status,
              avgMs: hop.avg_ms,
              statusLabel: hop.status_label,
            };
          }
        }
        setTraceStateByNodeId(nextState);
        setTraceSummary(res);
      } catch (err) {
        setTraceError(
          err?.response?.data?.detail ||
            err?.message ||
            "Failed to trace path."
        );
        setTraceStateByNodeId({});
      } finally {
        setTraceLoading(false);
      }
    },
    [flow.nodes, nodesById, focusNode]
  );

  const activeBreakDownlinkInfo = useMemo(() => {
    if (traceSummary?.summary_status !== "break_detected") return null;
    const lastUp = traceSummary?.last_reachable;
    const firstDown = traceSummary?.first_unreachable;
    if (!lastUp?.node_id) return null;

    const lastUpNode = nodesById.get(lastUp.node_id);
    const idus = Array.isArray(lastUpNode?.data?.siteIdus)
      ? lastUpNode.data.siteIdus
      : [];
    const targetPeer = String(firstDown?.site_id || "").trim().toUpperCase();

    const exactDownlink = idus.find(
      (idu) =>
        idu.direction === "downlink" &&
        String(idu.peerSite || "").trim().toUpperCase() === targetPeer &&
        String(idu.ip || "").trim()
    );
    const chosen =
      exactDownlink ||
      idus.find(
        (idu) => idu.direction === "downlink" && String(idu.ip || "").trim()
      ) ||
      null;

    if (chosen) {
      const chosenIsAlu =
        String(chosen.vendorKey || "").trim().toUpperCase() === "ALU" ||
        String(chosen.vendor || "").trim().toUpperCase().includes("ALU");
      return {
        siteId: lastUp.site_id,
        peerSite: firstDown?.site_id || "",
        ip: chosen.ip,
        port: chosen.port || "",
        vendor: chosen.vendor || "",
        isAlu: chosenIsAlu,
        loginUrl:
          chosen.loginUrl ||
          resolveLoginUrlForIp({ protocol: chosen.protocol }, chosen.ip),
        isDownlinkMatch: Boolean(exactDownlink),
      };
    }

    const fallbackIp = String(lastUp.ip || "").trim();
    if (!fallbackIp) return null;
    const fallbackIsAlu =
      String(lastUpNode?.data?.vendorKey || "").trim().toUpperCase() === "ALU" ||
      String(lastUpNode?.data?.vendor || "").trim().toUpperCase().includes("ALU");

    return {
      siteId: lastUp.site_id,
      peerSite: firstDown?.site_id || "",
      ip: fallbackIp,
      port: "",
      vendor: lastUpNode?.data?.vendor || "",
      isAlu: fallbackIsAlu,
      loginUrl: resolveLoginUrlForIp(lastUpNode?.data, fallbackIp),
      isDownlinkMatch: false,
    };
  }, [traceSummary, nodesById]);

  const openDirectLogin = useCallback((url) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  const handleLogin = useCallback(
    (nodeOrData) => {
      const raw = nodeOrData?.data ? nodeOrData.data : nodeOrData;
      const siteIdus = Array.isArray(raw?.siteIdus) ? raw.siteIdus : [];
      const uniqueIps = [
        ...new Set(
          siteIdus.map((item) => String(item?.ip || "").trim()).filter(Boolean)
        ),
      ];

      if (uniqueIps.length > 1) {
        const currentSiteKey = String(raw?.siteId || raw?.label || "")
          .trim()
          .toUpperCase();
        const breakParentKey = String(
          traceSummary?.summary_status === "break_detected"
            ? traceSummary?.last_reachable?.site_id || ""
            : ""
        )
          .trim()
          .toUpperCase();

        setIduPickerState({
          open: true,
          siteId: raw?.siteId || raw?.label || "",
          idus: siteIdus,
          breakTargetSiteId:
            currentSiteKey && currentSiteKey === breakParentKey
              ? traceSummary?.first_unreachable?.site_id || ""
              : "",
        });
        return;
      }

      const isAluSingle =
        String(raw?.vendorKey || "").trim().toUpperCase() === "ALU" ||
        String(raw?.vendor || "").trim().toUpperCase().includes("ALU");
      if (isAluSingle) {
        return;
      }

      if (siteIdus.length > 0) {
        const single = siteIdus[0];
        const singleIsAlu =
          String(single?.vendorKey || "").trim().toUpperCase() === "ALU" ||
          String(single?.vendor || "").trim().toUpperCase().includes("ALU");
        if (singleIsAlu) {
          return;
        }
        const singleUrl =
          single.loginUrl ||
          resolveLoginUrlForIp({ protocol: single.protocol }, single.ip);
        if (singleUrl) {
          openDirectLogin(singleUrl);
          return;
        }
      }

      const loginUrl = resolveLoginUrl(raw);
      openDirectLogin(loginUrl);
    },
    [traceSummary, openDirectLogin]
  );

  const handleView = useCallback(async (nodeOrData) => {
    const raw = nodeOrData?.data ? nodeOrData.data : nodeOrData;
    const linkId = raw?.linkId;

    if (!linkId) {
      return;
    }

    try {
      const detail = await queryClient.fetchQuery({
        queryKey: linkLevelQueryKeys.view(linkId),
        queryFn: () => getLinkLevelView(linkId),
      });
      setViewData(detail);
    } catch (error) {
      console.error("Failed to load view detail", error);
    }
  }, [queryClient, setViewData]);

  const nodes = useMemo(() => {
    return flow.nodes.map((node) => {
      const traceInfo = traceStateByNodeId[node.id];
      return {
        ...node,
        selected: node.id === selectedNodeId,
        data: {
          ...node.data,
          viewMode,
          isSelected: node.id === selectedNodeId,
          isPathHighlighted: highlightedNodeIds.has(node.id),
          traceStatus: traceInfo?.status || null,
          traceAvgMs: traceInfo?.avgMs ?? null,
          traceLabel: traceInfo?.statusLabel || null,
          onPing: handlePing,
          onTracePath: handleTracePath,
          onLogin: handleLogin,
          onView: handleView,
        },
      };
    });
  }, [
    flow.nodes,
    selectedNodeId,
    highlightedNodeIds,
    traceStateByNodeId,
    viewMode,
    handlePing,
    handleTracePath,
    handleLogin,
    handleView,
  ]);

  const edges = useMemo(() => {
    const showRslLabel = viewMode === "rsl";
    return flow.edges.map((edge) => ({
      ...edge,
      selected: highlightedEdgeIds.has(edge.id),
      data: {
        ...edge.data,
        showRslLabel,
        isPathHighlighted: highlightedEdgeIds.has(edge.id),
      },
    }));
  }, [flow.edges, highlightedEdgeIds, viewMode]);

  const centerTopologyInView = useCallback((duration = 0) => {
    const instance = flowRef.current;

    if (!instance || flow.nodes.length === 0) {
      return false;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    flow.nodes.forEach((node) => {
      const nodeX = node.position.x + 70;
      const nodeY = node.position.y + 18;

      minX = Math.min(minX, nodeX);
      maxX = Math.max(maxX, nodeX);
      minY = Math.min(minY, nodeY);
      maxY = Math.max(maxY, nodeY);
    });

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      return false;
    }

    suppressViewportPersistRef.current = true;
    instance.setCenter((minX + maxX) / 2, (minY + maxY) / 2, {
      zoom: 0.78,
      duration,
    });
    scheduleViewportSnapshot(duration + 40);
    return true;
  }, [flow.nodes, scheduleViewportSnapshot]);

  const centerNodeInView = useCallback((nodeId, duration = 0) => {
    const instance = flowRef.current;
    const node = nodesById.get(nodeId);

    if (!instance || !node) {
      return false;
    }

    suppressViewportPersistRef.current = true;
    instance.setCenter(node.position.x + 70, node.position.y + 18, {
      zoom: 0.95,
      duration,
    });
    scheduleViewportSnapshot(duration + 40);
    return true;
  }, [nodesById, scheduleViewportSnapshot]);

  useEffect(() => {
    if (!flowReady || loading || !flowRef.current || nodes.length === 0 || didRestoreRef.current) {
      return;
    }

    if (restoreTimerRef.current) {
      window.clearTimeout(restoreTimerRef.current);
    }

    suppressViewportPersistRef.current = true;
    restoreTimerRef.current = window.setTimeout(() => {
      const savedViewport = restoredViewportRef.current;
      const restoreNodeId = focusedNodeId || selectedNodeId;
      const shouldRestoreFocusedNode = Boolean(restoreNodeId) && nodesById.has(restoreNodeId);

      if (shouldRestoreFocusedNode && centerNodeInView(restoreNodeId, 0)) {
        // Restore the last focused node first so the user returns to the same topology context.
      } else if (
        savedViewport &&
        Number.isFinite(savedViewport.x) &&
        Number.isFinite(savedViewport.y) &&
        Number.isFinite(savedViewport.zoom)
      ) {
        flowRef.current?.setViewport(savedViewport, { duration: 0 });
        scheduleViewportSnapshot(40);
      } else {
        centerTopologyInView(0);
      }

      restoreTimerRef.current = null;
    }, 0);

    didRestoreRef.current = true;
  }, [
    flowReady,
    loading,
    nodes.length,
    focusedNodeId,
    selectedNodeId,
    nodesById,
    centerTopologyInView,
    centerNodeInView,
    scheduleViewportSnapshot,
  ]);

  const focusNodeBySearch = useCallback(async () => {
    const query = searchInput.trim().toLowerCase();
    setFindError("");

    if (!query) return;

    setSearching(true);

    try {
      const exactNodeMatch = searchableNodes.find(
        ({ siteId, popSite, linkId }) =>
          siteId === query || popSite === query || linkId === query
      );
      const exactEdgeMatch = searchableEdges.find(({ linkId }) => linkId === query);

      const partialNodeMatch =
        exactNodeMatch ||
        searchableNodes.find(
          ({ siteId, popSite, linkId }) =>
            siteId.includes(query) ||
            popSite.includes(query) ||
            linkId.includes(query)
        );
      const partialEdgeMatch =
        exactEdgeMatch ||
        searchableEdges.find(({ linkId }) => linkId.includes(query));

      const foundNode =
        partialNodeMatch?.node ||
        (partialEdgeMatch?.focusNodeId
          ? nodesById.get(partialEdgeMatch.focusNodeId)
          : null);

      const rawCleanedSite = searchInput.trim().toUpperCase();

      if (!foundNode) {
        if (rawCleanedSite.length >= 2) {
          setIssueSiteId(rawCleanedSite);
        }
        setFindError(
          "Site ID or link connection not found on current topology. You can still check the Site Issues tab."
        );
        return;
      }

      const resolvedSiteId = String(
        foundNode.data?.siteId || foundNode.data?.label || rawCleanedSite
      )
        .trim()
        .toUpperCase();
      if (resolvedSiteId.length >= 2) {
        setIssueSiteId(resolvedSiteId);
      }

      focusNode(foundNode.id);
      centerNodeInView(foundNode.id, 180);

      if (autoTraceOnSearch) {
        handleTracePath(foundNode);
      }
    } finally {
      setSearching(false);
    }
  }, [
    searchInput,
    searchableNodes,
    searchableEdges,
    nodesById,
    focusNode,
    centerNodeInView,
    autoTraceOnSearch,
    handleTracePath,
  ]);

  useEffect(() => {
    const urlSite = String(searchParams.get("site") || "").trim();
    const shouldTrace = searchParams.get("trace") !== "0";
    if (!urlSite || loading || !flowReady || flow.nodes.length === 0) return;

    const urlKey = `${urlSite.toUpperCase()}|${shouldTrace ? "1" : "0"}`;
    if (handledUrlSiteRef.current === urlKey) return;
    handledUrlSiteRef.current = urlKey;

    const query = urlSite.toLowerCase();
    const upperSite = urlSite.toUpperCase();
    setSearchInput(upperSite);
    setFindError("");
    setIssueSiteId(upperSite);

    const exactNodeMatch = searchableNodes.find(
      ({ siteId, popSite, linkId }) =>
        siteId === query || popSite === query || linkId === query
    );
    const exactEdgeMatch = searchableEdges.find(({ linkId }) => linkId === query);
    const partialNodeMatch =
      exactNodeMatch ||
      searchableNodes.find(
        ({ siteId, popSite, linkId }) =>
          siteId.includes(query) ||
          popSite.includes(query) ||
          linkId.includes(query)
      );
    const partialEdgeMatch =
      exactEdgeMatch ||
      searchableEdges.find(({ linkId }) => linkId.includes(query));

    const foundNode =
      partialNodeMatch?.node ||
      (partialEdgeMatch?.focusNodeId
        ? nodesById.get(partialEdgeMatch.focusNodeId)
        : null);

    if (foundNode) {
      const resolvedSiteId = String(
        foundNode.data?.siteId || foundNode.data?.label || upperSite
      )
        .trim()
        .toUpperCase();
      setIssueSiteId(resolvedSiteId);
      focusNode(foundNode.id);
      centerNodeInView(foundNode.id, 180);
      if (shouldTrace) {
        handleTracePath(foundNode);
      }
    } else {
      setFindError(
        "Site ID or link connection not found on current topology. You can still check the Site Issues tab."
      );
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("site");
    nextParams.delete("trace");
    setSearchParams(nextParams, { replace: true });
  }, [
    searchParams,
    setSearchParams,
    loading,
    flowReady,
    flow.nodes.length,
    searchableNodes,
    searchableEdges,
    nodesById,
    setSearchInput,
    focusNode,
    centerNodeInView,
    handleTracePath,
  ]);

  const handleSearchSubmit = useCallback(
    (e) => {
      e.preventDefault();
      focusNodeBySearch();
    },
    [focusNodeBySearch]
  );

  const handleClear = useCallback(() => {
    setFindError("");
    setSearchInput("");
    setIssueSiteId("");
  }, [setSearchInput]);

  const handleNodeClick = useCallback(
    (event, node) => {
      closeMenu();
      setFindError("");
      const clickedSiteId = String(node?.data?.siteId || node?.data?.label || "")
        .trim()
        .toUpperCase();
      if (clickedSiteId.length >= 2) {
        setIssueSiteId(clickedSiteId);
      }
      focusNode(node.id);
      centerNodeInView(node.id, 160);
    },
    [closeMenu, focusNode, centerNodeInView]
  );

  const handleNodeDoubleClick = useCallback(
    (event, node) => {
      handleLogin(node);
    },
    [handleLogin]
  );

  const handleNodeContextMenu = useCallback((event, node) => {
    event.preventDefault();
    openMenu(event.clientX, event.clientY, node);
  }, [openMenu]);


  const handleLoadIpInfo = useCallback(async (node) => {
    const linkId = node?.data?.linkId;

    if (!linkId) {
      throw new Error("This node does not have link detail.");
    }

    return queryClient.fetchQuery({
      queryKey: linkLevelQueryKeys.view(linkId),
      queryFn: () => getLinkLevelView(linkId),
    });
  }, [queryClient]);

  const handleOpenIpInfo = useCallback(async (node) => {
    setIpInfoModalOpen(true);
    setIpInfoLoading(true);
    setIpInfoError("");
    setIpInfoData(null);

    try {
      const detail = await handleLoadIpInfo(node);
      setIpInfoData(detail);
    } catch (error) {
      setIpInfoError(
        error?.response?.data?.detail ||
          error?.message ||
          "Failed to load NE/FE IP information."
      );
    } finally {
      setIpInfoLoading(false);
    }
  }, [handleLoadIpInfo]);


  const handleViewportChange = useCallback((viewport) => {
    if (suppressViewportPersistRef.current) {
      return;
    }

    restoredViewportRef.current = viewport;
    setViewport(viewport);
  }, [setViewport]);

  return (
    <div className="flex h-[calc(100vh-64px)] w-full flex-col overflow-hidden bg-slate-50">
      <TopSearchBar
        searchInput={searchInput}
        setSearchInput={(value) => {
          setSearchInput(value);
          if (findError) setFindError("");
        }}
        handleSearchSubmit={handleSearchSubmit}
        handleClear={handleClear}
        findError={findError}
        searching={searching}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        issueSiteId={issueSiteId}
        issueLoading={siteIssueLoading}
        issueVerdict={siteIssueResult?.verdict || ""}
        issueCount={totalIssueCount}
        autoTraceOnSearch={autoTraceOnSearch}
        onToggleAutoTrace={() => setAutoTraceOnSearch((prev) => !prev)}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        showLegendCard={showLegendCard}
        onToggleLegend={() => setShowLegendCard((prev) => !prev)}
      />

      {activeTab === "issues" && (
        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50">
          <SiteIssueResultsPanel
            siteQuery={issueSiteId}
            result={siteIssueResult || null}
            loading={siteIssueLoading}
            error={siteIssueErrorText}
            dbStatus={trackerDbStatus || null}
            loadingStatus={trackerDbStatusFetching}
            onRefreshStatus={() => refetchTrackerDbStatus()}
            onBackToTopology={() => setActiveTab("topology")}
            basePath={basePath}
            isAdmin={isAdmin}
          />
        </div>
      )}

      <div
        className={
          activeTab === "topology"
            ? "relative min-h-0 flex-1 w-full"
            : "hidden"
        }
      >
        <TracePathResultCard
          loading={traceLoading}
          error={traceError}
          summary={traceSummary}
          targetLabel={traceTargetLabel}
          breakDownlinkInfo={activeBreakDownlinkInfo}
          onLoginBreakDownlink={(info) => {
            openDirectLogin(info?.loginUrl);
          }}
          onPingBreakDownlink={(info) => {
            handlePing({
              pingIp: info?.ip || "",
              relatedSite: info?.siteId
                ? `${info.siteId}${info.peerSite ? ` → ${info.peerSite}` : ""}`
                : "",
            });
          }}
          onSelectHop={(nodeId) => {
            const realNodeId = String(nodeId || "").split("::")[0];
            focusNode(realNodeId);
            centerNodeInView(realNodeId, 180);
          }}
          onRetrace={() => {
            if (traceTargetNodeId && nodesById.has(traceTargetNodeId)) {
              handleTracePath(nodesById.get(traceTargetNodeId), {
                forceRefresh: true,
              });
            }
          }}
          onClear={handleClearTrace}
        />

        {showLegendCard && <LegendBox onHide={() => setShowLegendCard(false)} />}

        {loading ? (
          <div className="h-full w-full" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            {...(initialViewport ? { defaultViewport: initialViewport } : {})}
            onlyRenderVisibleElements
            defaultEdgeOptions={{
              type: "linkLevelEdge",
              zIndex: 1,
            }}
            onInit={(instance) => {
              flowRef.current = instance;
              setFlowReady(true);
            }}
            onMoveEnd={(_, viewport) => handleViewportChange(viewport)}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeContextMenu={handleNodeContextMenu}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            elevateEdgesOnSelect
            selectNodesOnDrag={false}
            panOnDrag
            panOnScroll
            selectionOnDrag={false}
            minZoom={0.2}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Controls />
          </ReactFlow>
        )}

        <CenterLoadingOverlay show={loading} text="Loading topology..." />

        {menu.visible && (
          <LinkLevelContextMenu
            x={menu.x}
            y={menu.y}
            node={menu.node}
            onView={handleView}
            onPing={handlePing}
            onTracePath={handleTracePath}
            onOpenIpInfo={handleOpenIpInfo}
            onLogin={handleLogin}
            onClose={closeMenu}
          />
        )}

        <LinkLevelIpInfoModal
          open={ipInfoModalOpen}
          loading={ipInfoLoading}
          error={ipInfoError}
          data={ipInfoData}
          onClose={() => {
            setIpInfoModalOpen(false);
            setIpInfoLoading(false);
            setIpInfoError("");
            setIpInfoData(null);
          }}
          onPingNe={() =>
            handlePing({
              pingIp: ipInfoData?.site_name_s1_ip || "",
              relatedSite:
                ipInfoData?.site_name_s1 || ipInfoData?.sitea_id || "",
            })
          }
          onPingFe={() =>
            handlePing({
              pingIp: ipInfoData?.site_name_s2_ip || "",
              relatedSite:
                ipInfoData?.site_name_s2 || ipInfoData?.siteb_id || "",
            })
          }
          onLoginNe={() => {
            const loginUrl = resolveLoginUrlForIp(
              ipInfoData,
              ipInfoData?.site_name_s1_ip
            );
            if (!loginUrl) return;
            window.open(loginUrl, "_blank", "noopener,noreferrer");
          }}
          onLoginFe={() => {
            const loginUrl = resolveLoginUrlForIp(
              ipInfoData,
              ipInfoData?.site_name_s2_ip
            );
            if (!loginUrl) return;
            window.open(loginUrl, "_blank", "noopener,noreferrer");
          }}
        />

        <LinkLevelViewModal
          open={!!viewData}
          data={viewData}
          onClose={clearViewData}
        />

        <SiteIduPickerModal
          open={iduPickerState.open}
          siteId={iduPickerState.siteId}
          idus={iduPickerState.idus}
          breakTargetSiteId={iduPickerState.breakTargetSiteId}
          onClose={() =>
            setIduPickerState({
              open: false,
              siteId: "",
              idus: [],
              breakTargetSiteId: "",
            })
          }
          onPingIdu={(idu) =>
            handlePing({
              pingIp: idu?.ip || "",
              relatedSite: `${iduPickerState.siteId} (${
                idu?.direction === "downlink"
                  ? `Downlink → ${idu?.peerSite || ""}`
                  : `Uplink ← ${idu?.peerSite || ""}`
              })`,
            })
          }
          onLoginIdu={(idu) => {
            const url =
              idu?.loginUrl ||
              resolveLoginUrlForIp({ protocol: idu?.protocol }, idu?.ip);
            openDirectLogin(url);
          }}
        />

        <PingResultModal
          open={pingModalOpen}
          ip={pingIp}
          loading={pingLoading}
          result={pingResult}
          error={pingError}
          siteId={pingSiteId}
          onClose={() => {
            setPingModalOpen(false);
            setPingResult(null);
            setPingError("");
            setPingIp("");
            setPingSiteId("");
          }}
        />
      </div>
    </div>
  );
}
