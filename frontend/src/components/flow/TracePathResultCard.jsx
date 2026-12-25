import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ShieldCheck } from "lucide-react";

export default function TracePathResultCard({
  loading,
  error,
  summary,
  targetLabel,
  breakDownlinkInfo,
  basePath = "/admin",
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
  const protImpact = summary?.protection_impact;
  const isOnProtection = Boolean(protImpact?.is_on_protection);
  const protectionQuerySite =
    firstDown?.site_id || protImpact?.matched_sites?.[0] || targetLabel || "";

  const handleHeaderMouseDown = (e) => {
    if (e.target.closest("button") || e.target.closest("a")) return;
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
    ? "text-sky-700 dark:text-sky-400"
    : error || status === "break_detected" || status === "all_unreachable"
      ? "text-rose-700 dark:text-rose-400"
      : status === "all_reachable"
        ? "text-emerald-700 dark:text-emerald-400"
        : "text-amber-700 dark:text-amber-400";

  return (
    <div
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      className={`absolute bottom-3 right-3 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white/90 shadow-lg backdrop-blur-sm transition-opacity duration-150 dark:border-slate-700 dark:bg-slate-900/90 ${
        dragging
          ? "opacity-100 select-none"
          : "opacity-90 hover:bg-white hover:opacity-100 dark:hover:bg-slate-900"
      } ${minimized ? "w-auto max-w-[440px]" : "w-[340px] max-w-[calc(100vw-24px)] sm:max-w-[calc(100vw-280px)]"}`}
    >
      {minimized ? (
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex cursor-move items-center justify-between gap-2.5 bg-slate-50/90 px-3 py-1.5 dark:bg-slate-800/90"
          title="Drag to move"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-[10px] text-slate-400">⋮⋮</span>
            <span className={`truncate text-[11px] font-bold ${compactStatusColor}`}>
              {compactSummaryText}
            </span>
            {isOnProtection && (
              <Link
                to={`${basePath}/protection-links?q=${encodeURIComponent(
                  protectionQuerySite
                )}`}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white transition ${
                  status === "break_detected" ||
                  status === "all_unreachable" ||
                  protImpact?.has_protection_issue
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-sky-600 hover:bg-sky-700"
                }`}
                title={`On ${protImpact.total_routes} Protection Route(s): ${(protImpact.svlans || []).join(", ")}`}
              >
                {status === "break_detected" ||
                status === "all_unreachable" ||
                protImpact?.has_protection_issue ? (
                  <ShieldAlert className="h-3 w-3" />
                ) : (
                  <ShieldCheck className="h-3 w-3" />
                )}
                {protImpact.total_routes} Prot →
              </Link>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(false)}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            >
              Expand
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            onMouseDown={handleHeaderMouseDown}
            className="flex cursor-move items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/90"
            title="Drag header to move window"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[11px] text-slate-400">⋮⋮</span>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">
                  1-Click Path Trace
                </div>
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  Target: {targetLabel || "-"}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!loading && (
                <button
                  type="button"
                  onClick={onRetrace}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  title="Run fresh ping bypassing 30s cache"
                >
                  Re-Trace
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                title="Minimize window (keeps node status badges)"
              >
                Min
              </button>
              <button
                type="button"
                onClick={onClear}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="p-2.5 text-[11px]">
            {loading ? (
              <div className="flex items-center gap-2 py-2 text-slate-600 dark:text-slate-300">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" />
                <span>Pinging POP → {targetLabel} hops in parallel...</span>
              </div>
            ) : error ? (
              <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-2 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            ) : (
              <div className="space-y-2">
                {status === "break_detected" && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                    <div className="font-extrabold text-rose-800 dark:text-rose-300">
                      ✕ BREAK POINT DETECTED
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold">
                      Last UP: <span className="font-mono">{lastUp?.site_id}</span> ({" "}
                      {lastUp?.avg_ms != null ? `${lastUp.avg_ms}ms` : "OK"})
                    </div>
                    <div className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                      First DOWN: <span className="font-mono">{firstDown?.site_id}</span> ({" "}
                      {firstDown?.status_label || "Unreachable"})
                    </div>
                    {breakDownlinkInfo?.ip && (
                      <div className="mt-2 flex items-center gap-1.5 border-t border-rose-200/80 pt-2 dark:border-rose-800/60">
                        <button
                          type="button"
                          disabled={breakDownlinkInfo.isAlu}
                          onClick={() => {
                            if (breakDownlinkInfo.isAlu) return;
                            onLoginBreakDownlink?.(breakDownlinkInfo);
                          }}
                          className={`flex-1 truncate rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                            breakDownlinkInfo.isAlu
                              ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500"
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
                          className="shrink-0 rounded-md border border-sky-300 bg-white px-2 py-1 text-[10px] font-semibold text-sky-700 transition hover:bg-sky-50 dark:border-sky-700 dark:bg-slate-800 dark:text-sky-300"
                          title={`Ping ${breakDownlinkInfo.ip}`}
                        >
                          Ping
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {status === "all_reachable" && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-2 font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    ✓ All {summary.pingable_hops} pingable hop(s) are Reachable
                  </div>
                )}

                {status === "all_unreachable" && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                    <div className="font-extrabold text-rose-800 dark:text-rose-300">
                      ✕ FIRST HOP UNREACHABLE
                    </div>
                    <div className="mt-0.5 text-[10px]">
                      <span className="font-mono font-bold">{firstDown?.site_id}</span> ({" "}
                      {firstDown?.ip}) — {firstDown?.status_label}
                    </div>
                  </div>
                )}

                {status === "no_pingable_ips" && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    No management IPs found on this path.
                  </div>
                )}

                {/* Cross-Tracker Protection Path Impact Badge */}
                {isOnProtection && (
                  <div
                    className={`rounded-lg border px-2.5 py-2 ${
                      status === "break_detected" ||
                      status === "all_unreachable" ||
                      protImpact?.has_protection_issue
                        ? "border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-600/80 dark:bg-amber-950/50 dark:text-amber-100"
                        : "border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-700/80 dark:bg-sky-950/40 dark:text-sky-100"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-1.5">
                        {status === "break_detected" ||
                        status === "all_unreachable" ? (
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[10px] font-extrabold uppercase tracking-wide">
                            {status === "break_detected" ||
                            status === "all_unreachable"
                              ? "Protection Path Impacted"
                              : "On MW Protection Path"}
                          </div>
                          <div className="mt-0.5 text-[10px] opacity-90">
                            {protImpact.total_routes} SVLAN route(s):{" "}
                            <span className="font-mono font-bold">
                              {(protImpact.svlans || []).slice(0, 4).join(", ") || "-"}
                              {(protImpact.svlans || []).length > 4 ? " ..." : ""}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Link
                        to={`${basePath}/protection-links?q=${encodeURIComponent(
                          protectionQuerySite
                        )}`}
                        className="shrink-0 rounded-md bg-sky-600 px-2 py-1 text-[10px] font-bold text-white transition hover:bg-sky-700"
                      >
                        View →
                      </Link>
                    </div>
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
                            ? "border-rose-300 bg-rose-50 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60"
                            : "border-slate-200 bg-white/90 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/90 dark:hover:bg-slate-800"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`inline-flex shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${badge.cls}`}
                          >
                            {badge.txt}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-mono text-[10px] font-bold text-slate-900 dark:text-slate-100">
                              {hop.site_id}
                              {hop.is_pop ? " (POP)" : ""}
                            </div>
                            <div className="truncate text-[9px] text-slate-500 dark:text-slate-400">
                              {hop.ip || "No IP"}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[9px] font-semibold">
                          {hop.status_code === "no_ip" ? (
                            <span className="text-slate-400">No IP</span>
                          ) : hop.reachable ? (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {hop.avg_ms != null ? `${hop.avg_ms}ms` : "UP"}
                            </span>
                          ) : (
                            <span className="text-rose-700 dark:text-rose-400">
                              {hop.status_label || "DOWN"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-1 text-[9px] text-slate-400 dark:border-slate-800">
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
