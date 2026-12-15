import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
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
  fetchProtectionTrackerRecords,
  fetchRslTrackerRecords,
  fetchTrackerDatabaseStatus,
  fetchUtilizationCheck,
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

export default function AdminTrackerUploadPage() {
  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [uploadNotice, setUploadNotice] = useState(null);

  const [activeTab, setActiveTab] = useState("high_utilization");
  const [filterText, setFilterText] = useState("");
  const [tableRecords, setTableRecords] = useState([]);
  const [tableTotal, setTableTotal] = useState(0);
  const [loadingTable, setLoadingTable] = useState(false);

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
        message: `${res.message} (${res.active_rows} ${
          trackerKey === "weekly_utilization" ? "over >=70%" : "active"
        }).`,
      });
      await loadDbStatus();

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
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header + 5 Upload Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
              <Database className="h-6 w-6 text-sky-600" />
              MW Tracker Excel Upload
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload updated .xlsx trackers to refresh the central PostgreSQL database for Site Issue Check &amp; Utilization Check.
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Activity className="h-4 w-4" />
              Utilization Check
            </Link>
            <button
              type="button"
              onClick={() => {
                loadDbStatus();
                loadPreviewTable(activeTab, filterText);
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

        {/* 5 Upload Cards */}
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {TRACKER_CARDS.map((card) => {
            const stat = dbStatus?.[card.key];
            const isUploading = uploadingKey === card.key;

            return (
              <div
                key={card.key}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-sky-600" />
                      <span>
                        {card.number}. {card.title}
                      </span>
                    </h2>
                  </div>
                  <div className="mt-1.5">
                    <span className="inline-block rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                      Sheet: {card.sheet}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{card.description}</p>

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
                          : card.key === "weekly_utilization"
                          ? "Over >=70%:"
                          : card.key === "protection_tracker"
                          ? "Down / Partial:"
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
                    {card.key === "weekly_utilization" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Under &lt;70%:</span>
                        <span className="font-semibold text-emerald-700">
                          {stat?.under_utilized_rows?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Updated:</span>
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

      {/* Tabbed Uploaded Records Preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className="ml-1 text-xs font-medium text-slate-500">
              ({tableTotal.toLocaleString()} records)
            </span>
          </div>

          <form onSubmit={handleFilterSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter Site ID, LinkID, SVLAN, Vendor..."
                className="w-64 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={loadingTable}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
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
