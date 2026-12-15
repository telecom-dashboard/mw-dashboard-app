import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Database,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  Upload,
} from "lucide-react";

import {
  fetchHighUtilizationRecords,
  fetchTrackerDatabaseStatus,
  uploadTrackerExcel,
} from "../../api/siteIssueCheckApi";
import HighUtilizationTable from "../../components/siteIssue/HighUtilizationTable";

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
    title: "MW RSL Tracker",
    sheet: "Details",
    description: "RSL degradation, LOS block, and field action status",
  },
  {
    key: "high_utilization",
    number: "3",
    title: "High Utilization Tracker",
    sheet: "High Utilized Link",
    description:
      "High utilized radio links, throughput, planning capacity, MW solutions, issue type, and WO No.",
  },
];

function formatDateTime(iso) {
  if (!iso) return "Not imported yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function AdminTrackerUploadPage() {
  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [uploadNotice, setUploadNotice] = useState(null);

  const [huFilter, setHuFilter] = useState("");
  const [huRecords, setHuRecords] = useState([]);
  const [huTotal, setHuTotal] = useState(0);
  const [loadingHu, setLoadingHu] = useState(false);

  const loadDbStatus = async () => {
    try {
      setLoadingStatus(true);
      const data = await fetchTrackerDatabaseStatus();
      setDbStatus(data);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadHighUtilTable = async (query = "") => {
    try {
      setLoadingHu(true);
      const data = await fetchHighUtilizationRecords(query, 500);
      setHuRecords(data.records || []);
      setHuTotal(data.total || 0);
    } catch (err) {
      console.error("Failed to fetch high utilization records:", err);
    } finally {
      setLoadingHu(false);
    }
  };

  useEffect(() => {
    loadDbStatus();
    loadHighUtilTable("");
  }, []);

  const handleFileUpload = async (trackerKey, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setUploadingKey(trackerKey);
      setUploadNotice(null);
      const res = await uploadTrackerExcel(trackerKey, file);
      setUploadNotice({
        type: "success",
        message: `${res.message} (${res.active_rows} active).`,
      });
      await loadDbStatus();
      if (trackerKey === "high_utilization") {
        await loadHighUtilTable(huFilter);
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

  const handleHuFilterSubmit = (e) => {
    e.preventDefault();
    loadHighUtilTable(huFilter);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
              <Database className="h-6 w-6 text-sky-600" />
              MW Tracker Excel Upload
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload updated .xlsx trackers to refresh the central PostgreSQL database for the 1-Click Site Issue Checker.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/site-issue-check"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-700"
            >
              <SearchCheck className="h-4 w-4" />
              Go to Site Issue Search
            </Link>
            <button
              type="button"
              onClick={() => {
                loadDbStatus();
                loadHighUtilTable(huFilter);
              }}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {uploadNotice && (
          <div
            className={`mt-4 rounded-xl border px-4 py-2.5 text-sm ${
              uploadNotice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {uploadNotice.message}
          </div>
        )}

        {/* 3 Upload Cards */}
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {TRACKER_CARDS.map((card) => {
            const stat = dbStatus?.[card.key];
            const isUploading = uploadingKey === card.key;

            return (
              <div
                key={card.key}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <FileSpreadsheet className="h-4 w-4 text-sky-600" />
                      {card.number}. {card.title}
                    </h2>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                      {card.sheet}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{card.description}</p>

                  <div className="mt-3 space-y-1 text-xs text-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Records:</span>
                      <span className="font-semibold">
                        {stat?.total_rows?.toLocaleString() ?? 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {card.key === "high_utilization"
                          ? "Active High Util:"
                          : "Active Issues:"}
                      </span>
                      <span className="font-semibold text-rose-700">
                        {stat?.active_rows?.toLocaleString() ?? 0}
                      </span>
                    </div>
                    {card.key === "high_utilization" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">With Issue Type:</span>
                        <span className="font-semibold text-amber-700">
                          {stat?.reported_issue_rows?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Last Updated:</span>
                      <span className="truncate text-right font-medium">
                        {formatDateTime(stat?.imported_at)}
                      </span>
                    </div>
                    {stat?.filename && (
                      <div
                        className="truncate text-[11px] text-slate-500"
                        title={stat.filename}
                      >
                        File: {stat.filename}
                      </div>
                    )}
                  </div>
                </div>

                <label className="mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50">
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Upload Excel (.xlsx)
                    </>
                  )}
                  <input
                    type="file"
                    accept=".xlsx,.xlsm"
                    disabled={Boolean(uploadingKey)}
                    onChange={(e) => handleFileUpload(card.key, e)}
                    className="hidden"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* High Utilization Uploaded Table Preview (All 20 Required Columns) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              3. High Utilization Tracker — Uploaded Records ({huTotal.toLocaleString()})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Showing all 20 required columns from the &ldquo;High Utilized Link&rdquo; sheet.
            </p>
          </div>

          <form onSubmit={handleHuFilterSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={huFilter}
                onChange={(e) => setHuFilter(e.target.value)}
                placeholder="Filter LinkID, Zone, Vendor, WO..."
                className="w-60 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={loadingHu}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              {loadingHu ? "Loading..." : "Filter"}
            </button>
          </form>
        </div>

        <div className="mt-4">
          <HighUtilizationTable
            records={huRecords}
            emptyMessage="No High Utilization Tracker data uploaded yet. Upload High Utilization Tracker-WK49.xlsx above."
          />
        </div>
      </section>
    </div>
  );
}
