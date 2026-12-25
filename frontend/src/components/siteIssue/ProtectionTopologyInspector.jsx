import { Link } from "react-router-dom";
import {
  ArrowRight,
  GitFork,
  Layers,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";

export default function ProtectionTopologyInspector({
  selectedItem,
  basePath = "/client",
  onClose,
  onSelectSvlan,
}) {
  if (!selectedItem) return null;

  return (
    <aside className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:col-span-4">
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/80">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">
            {selectedItem.kind === "node"
              ? selectedItem.data.isPop
                ? "POP Node Inspector"
                : "MW Site Inspector"
              : "MW Link Inspector"}
          </div>
          <h3 className="mt-0.5 truncate font-mono text-sm font-bold text-slate-900 dark:text-white">
            {selectedItem.kind === "node"
              ? selectedItem.data.label
              : selectedItem.data.linkId}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {selectedItem.kind === "edge" && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                MW Link Status
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  selectedItem.data.isIssue
                    ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                    : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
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
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {[selectedItem.data.vendor, selectedItem.data.config]
                    .filter(Boolean)
                    .join(" • ") || "-"}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Report / Plan Cap</span>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {selectedItem.data.reportCapacity || "-"} /{" "}
                  {selectedItem.data.planCapacity || "-"}
                </div>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400">Owner</span>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {selectedItem.data.owner || "-"}
                </div>
              </div>
            </div>
            {(selectedItem.data.rca || selectedItem.data.mwRemark) && (
              <div className="mt-1 space-y-1 border-t border-slate-200 pt-2 text-[11px] text-rose-800 dark:border-slate-700 dark:text-rose-300">
                {selectedItem.data.rca && (
                  <div>
                    <strong>RCA:</strong> {selectedItem.data.rca}
                  </div>
                )}
                {selectedItem.data.mwRemark && (
                  <div>
                    <strong>MW Remark:</strong> {selectedItem.data.mwRemark}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Multi-Route Impact List */}
        <div>
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              POP-to-POP Routes Carried ({selectedItem.data.routes?.length || 0})
            </h4>
            {(selectedItem.data.routes?.length || 0) > 1 && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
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
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-sky-500 dark:hover:bg-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {route.svlan && (
                      <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        SVLAN {route.svlan}
                      </span>
                    )}
                    <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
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
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <GitFork className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Connected MW Links ({selectedItem.data.links?.length || 0})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(selectedItem.data.links || []).map((lk) => (
                <span
                  key={lk}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
  );
}
