import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  Upload,
  X,
} from "lucide-react";

import {
  fetchHighUtilizationRecords,
  fetchProtectionTrackerRecords,
  fetchRslTrackerRecords,
  fetchTrackerDatabaseStatus,
  fetchUtilizationCheck,
  previewTrackerExcelDiff,
  uploadTrackerExcel,
} from "../../api/siteIssueCheckApi";
import HighUtilizationTable from "../../components/siteIssue/HighUtilizationTable";
import ProtectionTrackerTable from "../../components/siteIssue/ProtectionTrackerTable";
import RslTrackerTable from "../../components/siteIssue/RslTrackerTable";
import WeeklyUtilizationTable from "../../components/siteIssue/WeeklyUtilizationTable";

const TRACKER_CARDS = [
  {
    key: "issue_tracker",
    number: "1",
    title: "MW Issue Tracker",
    sheet: "Issue Tracker",
    description: "Active & historical MW hardware, license, and access issues",
  },
  {
    key: "rsl_tracker",
    number: "2",
    title: "MW RSL Issue Tracker",
    sheet: "Details",
    description: "RSL degradation, planned vs actual RSL, WO, and field action status",
  },
  {
    key: "high_utilization",
    number: "3",
    title: "High Utilization Tracker",
    sheet: "High Utilized Link",
    description:
      "High utilized radio links, throughput, planning capacity, MW solutions, and WO No.",
  },
  {
    key: "weekly_utilization",
    number: "4",
    title: "MW Weekly Utilization Report",
    sheet: "MW Radio Link Utilization",
    description:
      "Full network weekly radio link utilization (all links: over >=70% & under <70%)",
  },
  {
    key: "protection_tracker",
    number: "5",
    title: "MW Protection Tracker",
    sheet: "MW Protection Link Status",
    description:
      "SVLAN, POP to POP paths, peering, MW link status, ISIS status, RCA, and remarks",
  },
];

const PREVIEW_TABS = [
  { key: "rsl_tracker", label: "RSL Tracker (19 Cols)" },
  { key: "high_utilization", label: "High Utilization (20 Cols)" },
  { key: "weekly_utilization", label: "Weekly Utilization (All Links)" },
  { key: "protection_tracker", label: "MW Protection (16 Cols)" },
];

function formatDateTime(iso) {
  if (!iso) return "Not imported yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

function formatDelta(delta) {
  if (delta > 0) return `+${delta.toLocaleString()}`;
  if (delta < 0) return delta.toLocaleString();
  return "0";
}

function TrackerDiffPreviewModal({
  open,
  trackerTitle,
  diff,
  importing,
  onConfirm,
  onCancel,
}) {
  if (!open || !diff) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !importing) onCancel();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/80">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Upload Diff Preview — {trackerTitle}
            </h3>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              File: {diff.filename} • Sheet: {diff.sheet_name}
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          {/* KPI Delta Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                Total Rows
              </div>
              <div className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                {diff.previous_total.toLocaleString()} →{" "}
                {diff.new_total.toLocaleString()}
              </div>
              <div
                className={`mt-0.5 font-semibold ${
                  diff.row_delta > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : diff.row_delta < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-500"
                }`}
              >
                Delta: {formatDelta(diff.row_delta)}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-800/70 dark:bg-emerald-950/40">
              <div className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                Added Keys
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                +{diff.added_count.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-800/70 dark:bg-rose-950/40">
              <div className="text-[10px] font-semibold uppercase text-rose-700 dark:text-rose-300">
                Removed Keys
              </div>
              <div className="mt-1 text-xl font-extrabold text-rose-700 dark:text-rose-300">
                -{diff.removed_count.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800/70 dark:bg-amber-950/40">
              <div className="text-[10px] font-semibold uppercase text-amber-800 dark:text-amber-300">
                Active / Over 70%
              </div>
              <div className="mt-1 text-base font-extrabold text-amber-900 dark:text-amber-200">
                {diff.previous_active.toLocaleString()} →{" "}
                {diff.new_active.toLocaleString()}
              </div>
              <div className="mt-0.5 font-semibold text-amber-700 dark:text-amber-400">
                Delta: {formatDelta(diff.active_delta)}
              </div>
            </div>
          </div>

          {/* Warnings */}
          {diff.warnings?.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Validation Warnings
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {diff.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Newly Added Critical Items */}
          {diff.new_critical_items?.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-800/70 dark:bg-rose-950/30">
              <div className="font-bold text-rose-800 dark:text-rose-300">
                Newly Added Critical Items ({diff.new_critical_count} total — showing{" "}
                {diff.new_critical_items.length})
              </div>
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1">
                {diff.new_critical_items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg border border-rose-200/80 bg-white px-2.5 py-1.5 dark:border-rose-900 dark:bg-slate-900"
                  >
                    <span className="truncate font-mono font-bold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </span>
                    <span className="shrink-0 font-semibold text-rose-700 dark:text-rose-400">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sample Added / Removed */}
          {(diff.sample_added?.length > 0 || diff.sample_removed?.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  Sample Added ({diff.added_count})
                </div>
                {diff.sample_added?.length > 0 ? (
                  <ul className="mt-1.5 space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {diff.sample_added.map((k, idx) => (
                      <li key={idx} className="truncate">
                        + {k}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">None</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="font-bold text-rose-700 dark:text-rose-400">
                  Sample Removed ({diff.removed_count})
                </div>
                {diff.sample_removed?.length > 0 ? (
                  <ul className="mt-1.5 space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {diff.sample_removed.map((k, idx) => (
                      <li key={idx} className="truncate">
                        - {k}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">None</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/80">
          <button
            type="button"
            disabled={importing}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-700 disabled:opacity-60"
          >
            {importing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Replacing Database...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm &amp; Import ({diff.new_total.toLocaleString()} rows)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminTrackerUploadPage() {
  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [uploadNotice, setUploadNotice] = useState(null);

  const [pendingPreview, setPendingPreview] = useState({
    open: false,
    trackerKey: "",
    trackerTitle: "",
    file: null,
    diff: null,
  });

  const [activeTab, setActiveTab] = useState("high_utilization");
  const [filterText, setFilterText] = useState("");
  const [tableRecords, setTableRecords] = useState([]);
  const [tableTotal, setTableTotal] = useState(0);
  const [loadingTable, setLoadingTable] = useState(false);

  const loadDbStatus = async (forceRefresh = false) => {
    try {
      setLoadingStatus(true);
      const data = await fetchTrackerDatabaseStatus({ forceRefresh });
      setDbStatus(data);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadPreviewTable = async (tabKey, query = "") => {
    try {
      setLoadingTable(true);
      let data;
      if (tabKey === "rsl_tracker") {
        data = await fetchRslTrackerRecords(query, 500);
        setTableRecords(data.records || []);
        setTableTotal(data.total || 0);
      } else if (tabKey === "weekly_utilization") {
        data = await fetchUtilizationCheck({
          q: query,
          usageFilter: "all",
          limit: 200,
          offset: 0,
        });
        setTableRecords(data.records || []);
        setTableTotal(data.summary?.filtered_total || 0);
      } else if (tabKey === "protection_tracker") {
        data = await fetchProtectionTrackerRecords(query, 500);
        setTableRecords(data.records || []);
        setTableTotal(data.total || 0);
      } else {
        data = await fetchHighUtilizationRecords(query, 500);
        setTableRecords(data.records || []);
        setTableTotal(data.total || 0);
      }
    } catch (err) {
      console.error("Failed to fetch tracker preview records:", err);
    } finally {
      setLoadingTable(false);
    }
  };

  useEffect(() => {
    loadDbStatus();
    loadPreviewTable("high_utilization", "");
  }, []);

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setFilterText("");
    loadPreviewTable(tabKey, "");
  };

  const handleFileSelect = async (card, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setUploadingKey(`preview:${card.key}`);
      setUploadNotice(null);
      const diff = await previewTrackerExcelDiff(card.key, file);
      setPendingPreview({
        open: true,
        trackerKey: card.key,
        trackerTitle: card.title,
        file,
        diff,
      });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setUploadNotice({
        type: "error",
        message: typeof detail === "string" ? detail : "Excel preview failed.",
      });
    } finally {
      setUploadingKey("");
    }
  };

  const handleConfirmImport = async () => {
    const { trackerKey, file } = pendingPreview;
    if (!trackerKey || !file) return;

    try {
      setUploadingKey(`import:${trackerKey}`);
      const res = await uploadTrackerExcel(trackerKey, file);
      const diff = res.diff_summary;
      const deltaNote = diff
        ? ` | +${diff.added_count} added, -${diff.removed_count} removed`
        : "";
      setUploadNotice({
        type: "success",
        message: `${res.message} (${res.active_rows} ${
          trackerKey === "weekly_utilization" ? "over >=70%" : "active"
        }${deltaNote}).`,
      });
      setPendingPreview({
        open: false,
        trackerKey: "",
        trackerTitle: "",
        file: null,
        diff: null,
      });
      await loadDbStatus(true);

      if (
        trackerKey === "rsl_tracker" ||
        trackerKey === "high_utilization" ||
        trackerKey === "weekly_utilization" ||
        trackerKey === "protection_tracker"
      ) {
        setActiveTab(trackerKey);
        setFilterText("");
        await loadPreviewTable(trackerKey, "");
      }
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setUploadNotice({
        type: "error",
        message: typeof detail === "string" ? detail : "Excel import failed.",
      });
    } finally {
      setUploadingKey("");
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadPreviewTable(activeTab, filterText);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-3 sm:p-6">
      <TrackerDiffPreviewModal
        open={pendingPreview.open}
        trackerTitle={pendingPreview.trackerTitle}
        diff={pendingPreview.diff}
        importing={uploadingKey.startsWith("import:")}
        onConfirm={handleConfirmImport}
        onCancel={() =>
          setPendingPreview({
            open: false,
            trackerKey: "",
            trackerTitle: "",
            file: null,
            diff: null,
          })
        }
      />

      {/* Header + 5 Upload Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              <Database className="h-6 w-6 text-sky-600 dark:text-sky-400" />
              MW Tracker Excel Upload
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Select an updated .xlsx tracker to preview row diffs &amp; newly added critical links before replacing PostgreSQL data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/site-issue-check"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-700"
            >
              <SearchCheck className="h-4 w-4" />
              Site Issue Search
            </Link>
            <Link
              to="/admin/utilization-check"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
            >
              <Activity className="h-4 w-4" />
              Utilization Check
            </Link>
            <button
              type="button"
              onClick={() => {
                loadDbStatus(true);
                loadPreviewTable(activeTab, filterText);
              }}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {uploadNotice && (
          <div
            className={`mt-4 rounded-xl border px-4 py-2.5 text-sm ${
              uploadNotice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            }`}
          >
            {uploadNotice.message}
          </div>
        )}

        {/* 5 Upload Cards */}
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {TRACKER_CARDS.map((card) => {
            const stat = dbStatus?.[card.key];
            const isWorking =
              uploadingKey === `preview:${card.key}` ||
              uploadingKey === `import:${card.key}`;

            return (
              <div
                key={card.key}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span>
                        {card.number}. {card.title}
                      </span>
                    </h2>
                  </div>
                  <div className="mt-1.5">
                    <span className="inline-block rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                      Sheet: {card.sheet}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {card.description}
                  </p>

                  <div className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">
                        Total Records:
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {stat?.total_rows?.toLocaleString() ?? 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">
                        {card.key === "high_utilization"
                          ? "Active High Util:"
                          : card.key === "weekly_utilization"
                            ? "Over >=70%:"
                            : card.key === "protection_tracker"
                              ? "Down / Partial:"
                              : "Active Issues:"}
                      </span>
                      <span className="font-semibold text-rose-700 dark:text-rose-400">
                        {stat?.active_rows?.toLocaleString() ?? 0}
                      </span>
                    </div>
                    {card.key === "high_utilization" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">
                          With Issue Type:
                        </span>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {stat?.reported_issue_rows?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    )}
                    {card.key === "weekly_utilization" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">
                          Under &lt;70%:
                        </span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {stat?.under_utilized_rows?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        Updated:
                      </span>
                      <span className="truncate text-right font-medium">
                        {formatDateTime(stat?.imported_at)}
                      </span>
                    </div>
                    {stat?.filename && (
                      <div
                        className="truncate text-[11px] text-slate-500 dark:text-slate-400"
                        title={stat.filename}
                      >
                        File: {stat.filename}
                      </div>
                    )}
                  </div>
                </div>

                <label className="mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800">
                  {isWorking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {uploadingKey.startsWith("preview:")
                        ? "Analyzing Diff..."
                        : "Importing..."}
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Preview &amp; Upload (.xlsx)
                    </>
                  )}
                  <input
                    type="file"
                    accept=".xlsx,.xlsm"
                    disabled={Boolean(uploadingKey)}
                    onChange={(e) => handleFileSelect(card, e)}
                    className="hidden"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabbed Uploaded Records Preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {PREVIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.key
                    ? "bg-sky-600 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              ({tableTotal.toLocaleString()} records)
            </span>
          </div>

          <form
            onSubmit={handleFilterSubmit}
            className="flex w-full items-center gap-2 sm:w-auto"
          >
            <div className="relative flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter Site ID, LinkID, SVLAN, Vendor..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white sm:w-64 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={loadingTable}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-sky-600 dark:hover:bg-sky-700"
            >
              {loadingTable ? "Loading..." : "Filter"}
            </button>
          </form>
        </div>

        <div className="mt-4">
          {activeTab === "rsl_tracker" ? (
            <RslTrackerTable
              records={tableRecords}
              emptyMessage="No RSL Tracker data uploaded yet. Upload MW RSL Tracker above."
            />
          ) : activeTab === "weekly_utilization" ? (
            <WeeklyUtilizationTable
              records={tableRecords}
              emptyMessage="No MW Weekly Utilization Report uploaded yet. Upload MW Utilization Weekly Report above."
            />
          ) : activeTab === "protection_tracker" ? (
            <ProtectionTrackerTable
              records={tableRecords}
              emptyMessage="No MW Protection Tracker data uploaded yet. Upload MW Protection Paths Status Tracker above."
            />
          ) : (
            <HighUtilizationTable
              records={tableRecords}
              emptyMessage="No High Utilization Tracker data uploaded yet. Upload High Utilization Tracker above."
            />
          )}
        </div>
      </section>
    </div>
  );
}
