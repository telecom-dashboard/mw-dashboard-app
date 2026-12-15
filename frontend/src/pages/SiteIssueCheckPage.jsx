import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
} from "lucide-react";

import {
  fetchTrackerDatabaseStatus,
  lookupSiteIssues,
  uploadTrackerExcel,
} from "../api/siteIssueCheckApi";
import { useAuth } from "../context/AuthContext";

const TRACKER_CARDS = [
  {
    key: "issue_tracker",
    title: "MW Issue Tracker",
    sheet: "Issue Tracker",
    description: "Active & historical MW hardware, license, and access issues",
  },
  {
    key: "rsl_tracker",
    title: "MW RSL Tracker",
    sheet: "Details",
    description: "RSL degradation, LOS block, and field action status",
  },
  {
    key: "utilization",
    title: "MW Utilization Report",
    sheet: "MW Radio Link Utilization",
    description: "Weekly peak utilization %, capacity, and reported link issues",
  },
];

function formatDateTime(iso) {
  if (!iso) return "Not imported yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

function getVerdictStyles(verdict) {
  switch (verdict) {
    case "ISSUE":
      return {
        box: "border-rose-300 bg-rose-50 text-rose-900",
        badge: "bg-rose-600 text-white",
        icon: ShieldAlert,
        title: "ACTIVE ISSUE FOUND",
        subtitle: "This site currently has one or more open issues across MW trackers.",
      };
    case "WARNING":
      return {
        box: "border-amber-300 bg-amber-50 text-amber-900",
        badge: "bg-amber-500 text-white",
        icon: AlertTriangle,
        title: "HIGH UTILIZATION WARNING",
        subtitle: "No open ticket found, but one or more radio links are above 70% utilization.",
      };
    case "OK":
      return {
        box: "border-emerald-300 bg-emerald-50 text-emerald-900",
        badge: "bg-emerald-600 text-white",
        icon: CheckCircle2,
        title: "NO ACTIVE ISSUE",
        subtitle: "Site found in database with no active tickets or high-utilization alerts.",
      };
    default:
      return {
        box: "border-slate-300 bg-slate-50 text-slate-800",
        badge: "bg-slate-600 text-white",
        icon: HelpCircle,
        title: "SITE NOT FOUND",
        subtitle: "No matching records found in any of the 3 imported MW trackers.",
      };
  }
}

export default function SiteIssueCheckPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";

  const [siteInput, setSiteInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [result, setResult] = useState(null);

  const [showClosedIssues, setShowClosedIssues] = useState(false);
  const [showClosedRsl, setShowClosedRsl] = useState(false);

  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [uploadNotice, setUploadNotice] = useState(null);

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

  useEffect(() => {
    loadDbStatus();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    const cleaned = siteInput.trim();
    if (cleaned.length < 2) {
      setSearchError("Please enter a valid Site ID (e.g. BAW5178, AYW5140, KNW6051).");
      return;
    }

    try {
      setSearching(true);
      setSearchError("");
      setShowClosedIssues(false);
      setShowClosedRsl(false);
      const data = await lookupSiteIssues(cleaned);
      setResult(data);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setSearchError(
        typeof detail === "string" ? detail : "Failed to look up Site ID."
      );
      setResult(null);
    } finally {
      setSearching(false);
    }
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
        message: `${res.message} (${res.active_rows} active/flagged).`,
      });
      await loadDbStatus();
      if (result?.site_id) {
        const refreshed = await lookupSiteIssues(result.site_id);
        setResult(refreshed);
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

  const verdictStyle = result ? getVerdictStyles(result.verdict) : null;
  const VerdictIcon = verdictStyle?.icon;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header + 1-Click Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
              <Radio className="h-6 w-6 text-sky-600" />
              MW Site Issue Checker
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Type a Site ID to check Issue Tracker, RSL Tracker, and Link Utilization in one click.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDbStatus}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
            Refresh DB Status
          </button>
        </div>

        <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={siteInput}
              onChange={(e) => setSiteInput(e.target.value)}
              placeholder="Enter Site ID (e.g., BAW5178, AYW5140, KNW6051)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-base font-medium uppercase tracking-wide text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Check Site
              </>
            )}
          </button>
        </form>

        {searchError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {searchError}
          </div>
        )}
      </div>

      {/* Verdict Banner + Breakdown */}
      {result && verdictStyle && (
        <div className="space-y-5">
          <div className={`rounded-2xl border-2 p-5 shadow-sm ${verdictStyle.box}`}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <VerdictIcon className="mt-0.5 h-8 w-8 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xl font-extrabold tracking-wide">
                      {result.site_id}
                    </span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold tracking-wider ${verdictStyle.badge}`}
                    >
                      {verdictStyle.title}
                    </span>
                  </div>
                  <p className="mt-1 text-sm opacity-90">{verdictStyle.subtitle}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center sm:min-w-[330px]">
                <div className="rounded-xl bg-white/80 p-2.5 shadow-xs">
                  <div className="text-lg font-bold text-slate-900">
                    {result.summary.issue_tracker_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Open Issues
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 shadow-xs">
                  <div className="text-lg font-bold text-slate-900">
                    {result.summary.rsl_tracker_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Open RSL
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 shadow-xs">
                  <div className="text-lg font-bold text-slate-900">
                    {result.summary.utilization_high}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    High Util (&gt;70%)
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1. MW Issue Tracker Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  1. MW Issue Tracker
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  {result.issue_tracker.active.length} Active
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {result.issue_tracker.closed.length} Closed
                </span>
              </div>
              {result.issue_tracker.closed.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClosedIssues((prev) => !prev)}
                  className="text-xs font-medium text-sky-700 hover:underline"
                >
                  {showClosedIssues ? "Hide Closed History" : "Show Closed History"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto p-4">
              {result.issue_tracker.active.length === 0 && !showClosedIssues ? (
                <p className="text-sm text-slate-500">
                  No active issues in MW Issue Tracker.
                </p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Issue Site / Link</th>
                      <th className="px-3 py-2 font-semibold">Vendor / Region</th>
                      <th className="px-3 py-2 font-semibold">Issue Type</th>
                      <th className="px-3 py-2 font-semibold">Alarm &amp; BO Suggestion</th>
                      <th className="px-3 py-2 font-semibold">Owner / Escalated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      ...result.issue_tracker.active,
                      ...(showClosedIssues ? result.issue_tracker.closed : []),
                    ].map((row) => (
                      <tr
                        key={row.id}
                        className={row.is_active_issue ? "bg-rose-50/40" : "bg-white"}
                      >
                        <td className="px-3 py-2.5 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                              row.is_active_issue
                                ? "bg-rose-100 text-rose-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {row.current_status || "Open"}
                          </span>
                          {row.aging_days && (
                            <div className="mt-1 text-[11px] text-slate-500">
                              Aging: {row.aging_days}d
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top font-medium text-slate-900">
                          <div>{row.issue_site_id || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.link_id || `${row.site_a || ""} - ${row.site_b || ""}`}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>{row.vendor || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.region || "-"} ({row.week || "-"})
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-800">
                          <div className="font-medium">{row.issue_type || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.configuration || ""}
                          </div>
                        </td>
                        <td className="max-w-sm px-3 py-2.5 align-top text-slate-700">
                          <div>{row.alarm_description || "-"}</div>
                          {row.mw_bo_suggestion && (
                            <div className="mt-1 text-[11px] text-sky-700">
                              BO: {row.mw_bo_suggestion}
                            </div>
                          )}
                          {row.plan_remarks && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Plan: {row.plan_remarks}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>{row.owner || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            Esc: {row.escalated_date || "-"}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* 2. MW RSL Tracker Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  2. MW RSL Tracker (Details)
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  {result.rsl_tracker.active.length} Active
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {result.rsl_tracker.closed.length} Closed
                </span>
              </div>
              {result.rsl_tracker.closed.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClosedRsl((prev) => !prev)}
                  className="text-xs font-medium text-sky-700 hover:underline"
                >
                  {showClosedRsl ? "Hide Closed History" : "Show Closed History"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto p-4">
              {result.rsl_tracker.active.length === 0 && !showClosedRsl ? (
                <p className="text-sm text-slate-500">
                  No active RSL issues in MW RSL Tracker.
                </p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Link ID</th>
                      <th className="px-3 py-2 font-semibold">Region / Vendor</th>
                      <th className="px-3 py-2 font-semibold">Planned vs Actual RSL</th>
                      <th className="px-3 py-2 font-semibold">RSL Diff / Priority</th>
                      <th className="px-3 py-2 font-semibold">BO / Field Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      ...result.rsl_tracker.active,
                      ...(showClosedRsl ? result.rsl_tracker.closed : []),
                    ].map((row) => (
                      <tr
                        key={row.id}
                        className={row.is_active_issue ? "bg-rose-50/40" : "bg-white"}
                      >
                        <td className="px-3 py-2.5 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                              row.is_active_issue
                                ? "bg-rose-100 text-rose-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {row.status || "Open"}
                          </span>
                          {row.aging_day && (
                            <div className="mt-1 text-[11px] text-slate-500">
                              Aging: {row.aging_day}d
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top font-medium text-slate-900">
                          <div>{row.link_id}</div>
                          <div className="text-[11px] text-slate-500">
                            Cap: {row.capacity || "-"} | {row.week || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>{row.region || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.vendor || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>Planned: {row.planned_rsl || "-"}</div>
                          <div>Actual: {row.max_actual_rsl || "-"}</div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div className="font-semibold">{row.rsl_difference || "-"} dB</div>
                          <div className="text-[11px] text-slate-500">
                            {row.priority || "-"} | Impact: {row.impact_site || "-"}
                          </div>
                        </td>
                        <td className="max-w-sm px-3 py-2.5 align-top text-slate-700">
                          {row.bo_remarks && <div>BO: {row.bo_remarks}</div>}
                          {row.field_remarks && (
                            <div className="text-[11px] text-slate-600">
                              Field: {row.field_remarks}
                            </div>
                          )}
                          {row.field_action_remarks && (
                            <div className="text-[11px] text-slate-500">
                              Action: {row.field_action_remarks}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* 3. MW Utilization Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  3. MW Radio Link Utilization
                </h2>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  {result.utilization.links.length} Links
                </span>
              </div>
            </div>

            <div className="overflow-x-auto p-4">
              {result.utilization.links.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No radio links found in MW Utilization report for this site.
                </p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Link (Site A - Site B)</th>
                      <th className="px-3 py-2 font-semibold">Vendor / Type</th>
                      <th className="px-3 py-2 font-semibold">Capacity (Mbps)</th>
                      <th className="px-3 py-2 font-semibold">Max of Week</th>
                      <th className="px-3 py-2 font-semibold">Max 4 Avg</th>
                      <th className="px-3 py-2 font-semibold">Issue Type / Actual Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.utilization.links.map((row) => (
                      <tr
                        key={row.id}
                        className={
                          row.has_reported_issue
                            ? "bg-rose-50/40"
                            : row.is_high_utilization
                            ? "bg-amber-50/50"
                            : "bg-white"
                        }
                      >
                        <td className="px-3 py-2.5 align-top font-medium text-slate-900">
                          <div>{row.link_name_ab || `${row.site_a} - ${row.site_b}`}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.state_province || ""} {row.township ? `/ ${row.township}` : ""}
                            {row.pba_site_id ? ` | PBA: ${row.pba_site_id}` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>{row.tx_vendor || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.link_type || "-"} | {row.status || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>Actual: {row.max_actual_capacity_mbps || "-"}</div>
                          <div className="text-[11px] text-slate-500">
                            Planned: {row.max_planned_capacity_mbps || "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                              row.is_high_utilization
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {row.max_week_pct != null ? `${row.max_week_pct}%` : "-"}
                          </span>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {row.max_week_category || ""}
                            {row.max_week_mbps != null ? ` (${row.max_week_mbps} Mbps)` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          <div>
                            {row.max4_avg_pct != null ? `${row.max4_avg_pct}%` : "-"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.max4_avg_category || ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700">
                          {row.issue_type || row.actual_status ? (
                            <>
                              <div className="font-semibold text-rose-700">
                                {row.issue_type || "Issue Reported"}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {row.actual_status || ""}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                          {row.report_remark && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {row.report_remark}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Database Status & Excel Upload Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Database className="h-5 w-5 text-sky-600" />
              Tracker Database Status {isAdmin ? "& Excel Import" : ""}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isAdmin
                ? "Upload updated .xlsx files to refresh PostgreSQL without opening Excel."
                : "Data is served directly from the central PostgreSQL database."}
            </p>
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

        <div className="mt-4 grid gap-4 md:grid-cols-3">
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
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <FileSpreadsheet className="h-4 w-4 text-sky-600" />
                      {card.title}
                    </h3>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                      Sheet: {card.sheet}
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
                        {card.key === "utilization"
                          ? "High Util (>=70%):"
                          : "Active Issues:"}
                      </span>
                      <span className="font-semibold text-rose-700">
                        {card.key === "utilization"
                          ? stat?.high_utilization_rows?.toLocaleString() ?? 0
                          : stat?.active_rows?.toLocaleString() ?? 0}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Last Updated:</span>
                      <span className="truncate text-right font-medium">
                        {formatDateTime(stat?.imported_at)}
                      </span>
                    </div>
                    {stat?.filename && (
                      <div className="truncate text-[11px] text-slate-500" title={stat.filename}>
                        File: {stat.filename}
                      </div>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <label className="mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-50">
                    {isUploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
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
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
