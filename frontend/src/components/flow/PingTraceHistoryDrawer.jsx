import { useState } from "react";
import {
  AlertTriangle,
  History,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";

function formatRelativeTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso.endsWith("Z") ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return d.toLocaleDateString();
}

function getStatusPill(status) {
  if (status === "all_reachable" || status === "reachable") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300";
  }
  if (status === "partial_loss" || status === "no_pingable_ips") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300";
  }
  return "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300";
}

export default function PingTraceHistoryDrawer({
  open,
  items = [],
  flappingTargets = [],
  loading = false,
  isAdmin = false,
  onClose,
  onRefresh,
  onClearHistory,
  onSelectSite,
}) {
  const [kindFilter, setKindFilter] = useState("all");

  if (!open) return null;

  const filtered =
    kindFilter === "all"
      ? items
      : items.filter((item) => item.kind === kindFilter);

  return (
    <div className="absolute bottom-3 left-3 top-3 z-30 flex w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/80">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Live Ping &amp; Trace History
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Shared team log (flapping window: 30m)
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh history"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          {isAdmin && items.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              title="Clear team history"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-800 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close history"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {flappingTargets.length > 0 && (
        <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            Flapping Detected ({flappingTargets.length})
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {flappingTargets.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSelectSite?.(t)}
                className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-950 hover:bg-amber-300 dark:bg-amber-900 dark:text-amber-100"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">
        {[
          { key: "all", label: `All (${items.length})` },
          { key: "path_trace", label: "Path Traces" },
          { key: "single_ping", label: "Single Pings" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setKindFilter(tab.key)}
            className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
              kindFilter === tab.key
                ? "bg-sky-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No ping or trace checks recorded yet.
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSite?.(item.target_label)}
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-left transition hover:border-sky-300 hover:bg-sky-50/40 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-sky-700 dark:hover:bg-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {item.target_label}
                  </span>
                  {item.is_flapping && (
                    <span className="shrink-0 rounded bg-amber-500 px-1 py-0.5 text-[9px] font-extrabold text-white">
                      FLAP
                    </span>
                  )}
                  {item.protection_impacted && (
                    <span
                      title={`Protection SVLAN: ${item.protection_svlans || "-"}`}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-100 px-1 py-0.5 text-[9px] font-bold text-sky-800 dark:bg-sky-900/70 dark:text-sky-200"
                    >
                      <ShieldAlert className="h-2.5 w-2.5" />
                      PROT
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {formatRelativeTime(item.created_at)}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2">
                <span
                  className={`truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${getStatusPill(
                    item.summary_status
                  )}`}
                >
                  {item.status_label || item.summary_status}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {item.avg_ms != null
                    ? `${item.avg_ms}ms`
                    : item.elapsed_ms != null
                      ? `${item.elapsed_ms}ms`
                      : "-"}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {item.kind === "path_trace"
                    ? `Path (${item.total_hops} hops)`
                    : `Ping (${item.target_ip || "-"})`}
                </span>
                <span>by {item.triggered_by || "user"}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
