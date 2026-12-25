function PingStat({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800">
      <div className="text-[9px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
        {value ?? "-"}
      </div>
    </div>
  );
}

export default function PingResultModal({
  open,
  ip,
  siteId,
  loading,
  result,
  error,
  onClose,
}) {
  if (!open) return null;

  const reachable = !!result?.reachable;
  const isPartialLoss =
    reachable &&
    (result?.status_code === "partial_loss" ||
      (result?.packet_loss != null && result.packet_loss > 0));
  const statusText =
    result?.status_label || (reachable ? "Reachable" : "Unreachable");
  const statusClass = !reachable
    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
    : isPartialLoss
      ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
      : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
              Ping Status
            </h2>
            <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {ip || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Site: {siteId || "-"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <div className="p-3.5">
          {loading ? (
            <div className="flex min-h-[120px] flex-col items-center justify-center gap-2">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-200 border-t-sky-600 dark:border-slate-700 dark:border-t-sky-400" />
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Pinging...
              </div>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          ) : result ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Site Status
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Ping Result
                  </div>
                </div>

                <div
                  className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-semibold ${statusClass}`}
                >
                  {statusText}
                </div>
              </div>

              {result?.error_message && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    isPartialLoss
                      ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                      : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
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

              <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Raw Output
                </div>
                <pre className="max-h-[180px] overflow-auto bg-slate-950 px-3 py-2 text-[10px] leading-relaxed text-slate-100">
                  {result?.raw_output || "No output returned."}
                </pre>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              No ping result.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
