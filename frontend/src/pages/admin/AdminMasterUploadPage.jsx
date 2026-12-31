import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Database,
  Eye,
  FileSpreadsheet,
  GitBranch,
  Loader2,
  Network,
  RefreshCw,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import {
  applyMasterUpload,
  fetchMasterUploadStatus,
  previewMasterUpload,
} from "../../api/masterUploadApi";

const formatTimestamp = (iso) => {
  if (!iso) return "Not uploaded yet";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

const formatNumber = (val) => Number(val || 0).toLocaleString();

export default function AdminMasterUploadPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [mwLevelFile, setMwLevelFile] = useState(null);
  const [mwTotalLinkFile, setMwTotalLinkFile] = useState(null);

  const [previewing, setPreviewing] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  const [errorMessage, setErrorMessage] = useState("");

  const mwLevelInputRef = useRef(null);
  const mwTotalInputRef = useRef(null);

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const data = await fetchMasterUploadStatus();
      setStatus(data);
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.detail || "Failed to load current database status."
      );
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const hasSelectedFile = Boolean(mwLevelFile || mwTotalLinkFile);

  const handleSelectMwLevel = (file) => {
    if (!file) return;
    setMwLevelFile(file);
    setPreviewData(null);
    setSyncResult(null);
    setErrorMessage("");
  };

  const handleSelectMwTotal = (file) => {
    if (!file) return;
    setMwTotalLinkFile(file);
    setPreviewData(null);
    setSyncResult(null);
    setErrorMessage("");
  };

  const handlePreview = async () => {
    if (!hasSelectedFile) return;
    setPreviewing(true);
    setErrorMessage("");
    setSyncResult(null);
    try {
      const data = await previewMasterUpload({ mwLevelFile, mwTotalLinkFile });
      setPreviewData(data);
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.detail || "Preview failed. Please verify the Excel files."
      );
    } finally {
      setPreviewing(false);
    }
  };

  const handleOneClickSync = async () => {
    if (!hasSelectedFile) return;
    setSyncing(true);
    setErrorMessage("");
    try {
      const data = await applyMasterUpload({ mwLevelFile, mwTotalLinkFile });
      setSyncResult(data);
      queryClient.invalidateQueries();
      if (data?.status) {
        setStatus(data.status);
      } else {
        await loadStatus();
      }
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.detail || "One-click sync failed. No partial data was saved."
      );
    } finally {
      setSyncing(false);
    }
  };

  const clearFiles = () => {
    setMwLevelFile(null);
    setMwTotalLinkFile(null);
    setPreviewData(null);
    setSyncResult(null);
    setErrorMessage("");
    if (mwLevelInputRef.current) mwLevelInputRef.current.value = "";
    if (mwTotalInputRef.current) mwTotalInputRef.current.value = "";
  };

  const statusCards = [
    {
      key: "mw_link_summaries",
      title: "Link Summary (60 cols)",
      to: "/admin/link-summary",
      icon: Calculator,
      accent: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40",
      count: status?.mw_link_summaries?.count ?? 0,
      updated: status?.mw_link_summaries?.last_updated,
      sub: "Includes Active, Protection & Dismantled",
    },
    {
      key: "mw_total_links",
      title: "MW Total Link",
      to: "/admin/mw-total-links",
      icon: Activity,
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40",
      count: status?.mw_total_links?.count ?? 0,
      updated: status?.mw_total_links?.last_updated,
      sub: `HTTPS auto-derived: ${formatNumber(status?.mw_total_links?.https_count ?? 0)}`,
    },
    {
      key: "site_connectivity",
      title: "Site Connectivity",
      to: "/admin/site-connectivity",
      icon: Share2,
      accent: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40",
      count: status?.site_connectivity?.count ?? 0,
      updated: status?.site_connectivity?.last_updated,
      sub: `Section Fiber hops: ${formatNumber(status?.site_connectivity?.section_fiber_count ?? 0)}`,
    },
    {
      key: "site_dependencies",
      title: "Site Dependency",
      to: "/admin/site-dependencies",
      icon: GitBranch,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40",
      count: status?.site_dependencies?.count ?? 0,
      updated: status?.site_dependencies?.last_updated,
      sub: "Downstream child sites & protection flag",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <Sparkles className="h-4 w-4" />
            Automated Raw Excel Pipeline
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            One-Click Master Network Upload
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload raw <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">MW Level report</code> and/or{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">MW Total Link</code> Excel files directly — no manual unpivoting or column cleanup required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadStatus}
            disabled={loadingStatus}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${loadingStatus ? "animate-spin" : ""}`} />
            Refresh Status
          </button>
          <Link
            to="/admin/link-level"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            <Network className="h-4 w-4" />
            Open Link Level
          </Link>
        </div>
      </div>

      {/* Live DB Status Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statusCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.key}
              to={card.to}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:shadow dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {card.title}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
                    {loadingStatus ? "..." : formatNumber(card.count)}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${card.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{card.sub}</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Updated: {formatTimestamp(card.updated)}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="flex-1">{errorMessage}</div>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload Dropzone Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card 1: MW Level Report */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. MW Level Report (.xlsx)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  e.g. MW Level report_202612.xlsx
                </p>
              </div>
            </div>
            {mwLevelFile && (
              <button
                type="button"
                onClick={() => {
                  setMwLevelFile(null);
                  setPreviewData(null);
                  if (mwLevelInputRef.current) mwLevelInputRef.current.value = "";
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400">
            <li>• <strong>Link summary</strong> → Exact 60 columns (includes Dismantled)</li>
            <li>• <strong>Site connectivity</strong> → Auto-unpivots 1st..40th Site hops</li>
            <li>• <strong>Link Level</strong> → Extracts all Section Fiber (+ downstream) hops</li>
            <li>• <strong>Dependent site</strong> → Syncs child site &amp; protection path flags</li>
          </ul>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleSelectMwLevel(e.dataTransfer.files?.[0]);
            }}
            onClick={() => mwLevelInputRef.current?.click()}
            className={`mt-4 cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${
              mwLevelFile
                ? "border-sky-400 bg-sky-50/60 dark:border-sky-600 dark:bg-sky-950/30"
                : "border-slate-300 hover:border-sky-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-sky-500 dark:hover:bg-slate-800/50"
            }`}
          >
            <input
              ref={mwLevelInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => handleSelectMwLevel(e.target.files?.[0])}
            />
            <Upload className="mx-auto h-6 w-6 text-sky-600 dark:text-sky-400" />
            {mwLevelFile ? (
              <div className="mt-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {mwLevelFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {(mwLevelFile.size / (1024 * 1024)).toFixed(2)} MB — Click to change
                </p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Click or drag &amp; drop MW Level report Excel here
                </p>
                <p className="text-xs text-slate-400">Supports raw .xlsx / .xls directly</p>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: MW Total Link */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2. MW Total Link (.xlsx)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  e.g. MW Total Link 20261224.xlsx
                </p>
              </div>
            </div>
            {mwTotalLinkFile && (
              <button
                type="button"
                onClick={() => {
                  setMwTotalLinkFile(null);
                  setPreviewData(null);
                  if (mwTotalInputRef.current) mwTotalInputRef.current.value = "";
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400">
            <li>• <strong>Total Link</strong> → Imports all 15 master IP, Port &amp; Auto TT columns</li>
            <li>• <strong>Protocol</strong> → Auto-derives <code className="text-emerald-700 dark:text-emerald-400">https</code> vs <code className="text-slate-600 dark:text-slate-300">http</code> from SiteA Name</li>
            <li>• <strong>Link Level</strong> → Live-joins SiteA Link Availability PORT &amp; SiteA IP</li>
            <li>• <strong>Single POP</strong> → Surfaces standalone POP IDU IPs with no MW link</li>
          </ul>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleSelectMwTotal(e.dataTransfer.files?.[0]);
            }}
            onClick={() => mwTotalInputRef.current?.click()}
            className={`mt-4 cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${
              mwTotalLinkFile
                ? "border-emerald-400 bg-emerald-50/60 dark:border-emerald-600 dark:bg-emerald-950/30"
                : "border-slate-300 hover:border-emerald-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-emerald-500 dark:hover:bg-slate-800/50"
            }`}
          >
            <input
              ref={mwTotalInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => handleSelectMwTotal(e.target.files?.[0])}
            />
            <Upload className="mx-auto h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            {mwTotalLinkFile ? (
              <div className="mt-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {mwTotalLinkFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {(mwTotalLinkFile.size / (1024 * 1024)).toFixed(2)} MB — Click to change
                </p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Click or drag &amp; drop MW Total Link Excel here
                </p>
                <p className="text-xs text-slate-400">Supports raw .xlsx / .xls directly</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {hasSelectedFile ? (
            <span>
              Ready to process{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {[mwLevelFile && "MW Level Report", mwTotalLinkFile && "MW Total Link"]
                  .filter(Boolean)
                  .join(" + ")}
              </strong>
              . Full-replace runs atomically inside a single database transaction.
            </span>
          ) : (
            "Select either file (or both together) to preview changes or run One-Click Upload & Sync."
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasSelectedFile && (
            <button
              type="button"
              onClick={clearFiles}
              disabled={previewing || syncing}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={handlePreview}
            disabled={!hasSelectedFile || previewing || syncing}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
          >
            {previewing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            {previewing ? "Analyzing Excel..." : "Preview Diff"}
          </button>

          <button
            type="button"
            onClick={handleOneClickSync}
            disabled={!hasSelectedFile || previewing || syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:from-sky-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {syncing ? "Syncing Database..." : "One-Click Upload & Sync"}
          </button>
        </div>
      </div>

      {/* Preview Diff Panel */}
      {previewData && (
        <div className="space-y-4 rounded-2xl border border-sky-200 bg-white p-5 shadow-sm dark:border-sky-900/60 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Dry-Run Preview Diff
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Parsed in {previewData.elapsed_seconds}s — database has NOT been modified yet.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOneClickSync}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {syncing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Confirm &amp; Sync Now
            </button>
          </div>

          {previewData.warnings?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              {previewData.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                    Target Table
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                    Current Rows
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-500">
                    Incoming Rows
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-emerald-600">
                    New Keys
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-rose-600">
                    Removed Keys
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {Object.entries(previewData.tables || {}).map(([key, info]) => (
                  <tr key={key}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {info.label}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                      {formatNumber(info.current_count)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">
                      {formatNumber(info.incoming_count)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                      +{formatNumber(info.added_keys)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-rose-600 dark:text-rose-400">
                      -{formatNumber(info.removed_keys)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {key === "site_connectivity" && (
                        <span>
                          MW: {formatNumber(info.mw_connectivity_count)} · Section Fiber:{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {formatNumber(info.section_fiber_count)}
                          </strong>
                        </span>
                      )}
                      {key === "mw_total_links" && (
                        <span>
                          HTTPS:{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {formatNumber(info.https_count)}
                          </strong>{" "}
                          · HTTP: {formatNumber(info.http_count)}
                        </span>
                      )}
                      {key === "mw_link_summaries" && info.status_counts && (
                        <span>
                          {Object.entries(info.status_counts)
                            .slice(0, 3)
                            .map(([st, cnt]) => `${st}: ${cnt}`)
                            .join(" · ")}
                        </span>
                      )}
                      {key === "site_dependencies" && (
                        <span>Unchanged: {formatNumber(info.unchanged_keys)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {previewData.section_fiber_samples?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sample Section Fiber Hops Detected ({previewData.tables?.site_connectivity?.section_fiber_count ?? 0} total):
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {previewData.section_fiber_samples.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {s.parent}
                    <span className="text-slate-400">--{s.type}--&gt;</span>
                    {s.child}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sync Completion Banner */}
      {syncResult && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-base font-bold">
                One-Click Master Sync Completed in {syncResult.elapsed_seconds}s
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                All selected tables have been updated atomically and logged to Audit Logs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(syncResult.updated_tables || {}).map(([key, info]) => (
              <div
                key={key}
                className="rounded-xl border border-emerald-200/80 bg-white p-3 dark:border-emerald-900/40 dark:bg-slate-900"
              >
                <p className="text-xs font-semibold uppercase text-slate-500">{key}</p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  {formatNumber(info.inserted)} rows
                </p>
                {info.section_fiber_count !== undefined && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    MW: {formatNumber(info.mw_connectivity_count)} + Section Fiber:{" "}
                    {formatNumber(info.section_fiber_count)}
                  </p>
                )}
                {info.https_count !== undefined && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    HTTPS: {formatNumber(info.https_count)} · HTTP: {formatNumber(info.http_count)}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              to="/admin/link-level"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Inspect Link Level Topology
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/admin/link-summary"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              Link Summary
            </Link>
            <Link
              to="/admin/mw-total-links"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              MW Total Link
            </Link>
            <Link
              to="/admin/site-connectivity"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              Site Connectivity
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
