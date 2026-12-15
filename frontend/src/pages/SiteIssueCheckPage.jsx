import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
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
} from "../api/siteIssueCheckApi";
import HighUtilizationTable from "../components/siteIssue/HighUtilizationTable";
import ProtectionTrackerTable from "../components/siteIssue/ProtectionTrackerTable";
import RslTrackerTable from "../components/siteIssue/RslTrackerTable";
import WeeklyUtilizationTable from "../components/siteIssue/WeeklyUtilizationTable";
import { useAuth } from "../context/AuthContext";

function formatShortDateTime(iso) {
  if (!iso) return "Not imported";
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
        subtitle:
          "No open ticket found, but this site has over-utilized (>=70%) MW radio links.",
      };
    case "OK":
      return {
        box: "border-emerald-300 bg-emerald-50 text-emerald-900",
        badge: "bg-emerald-600 text-white",
        icon: CheckCircle2,
        title: "NO ACTIVE ISSUE",
        subtitle:
          "Site found in database with no active tickets, protection faults, or >=70% utilization alerts.",
      };
    default:
      return {
        box: "border-slate-300 bg-slate-50 text-slate-800",
        badge: "bg-slate-600 text-white",
        icon: HelpCircle,
        title: "SITE NOT FOUND",
        subtitle: "No matching records found in any of the 5 imported MW trackers.",
      };
  }
}

export default function SiteIssueCheckPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const [siteInput, setSiteInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [result, setResult] = useState(null);

  const [showClosedIssues, setShowClosedIssues] = useState(false);
  const [showClosedRsl, setShowClosedRsl] = useState(false);
  const [showWorkingProt, setShowWorkingProt] = useState(false);

  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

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
      setSearchError("Please enter a valid Site ID (e.g. BAW5178, AYW5140, MWW3147).");
      return;
    }

    try {
      setSearching(true);
      setSearchError("");
      setShowClosedIssues(false);
      setShowClosedRsl(false);
      setShowWorkingProt(false);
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

  const verdictStyle = result ? getVerdictStyles(result.verdict) : null;
  const VerdictIcon = verdictStyle?.icon;

  const weeklyUtilIssues = result?.weekly_utilization?.issues ?? [];
  const weeklyUtilTotalForSite = result?.weekly_utilization?.total_links_for_site ?? 0;
  const underUtilizedCountForSite = Math.max(
    0,
    weeklyUtilTotalForSite - weeklyUtilIssues.length
  );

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
              Type a Site ID to check Issue Tracker, RSL Tracker, High Utilization, Weekly Utilization (&gt;=70% only), and MW Protection Tracker in one click.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`${basePath}/utilization-check`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Activity className="h-3.5 w-3.5 text-sky-600" />
              Utilization Check (All Links)
            </Link>
            {isAdmin && (
              <Link
                to="/admin/site-issue-upload"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Excel Trackers
              </Link>
            )}
            <button
              type="button"
              onClick={loadDbStatus}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
              Refresh Status
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={siteInput}
              onChange={(e) => setSiteInput(e.target.value)}
              placeholder="Enter Site ID (e.g., BAW5178, AYW5140, MWW3147)..."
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

        {/* Compact Read-Only Database Freshness Summary */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <Database className="h-3.5 w-3.5 text-sky-600" />
            Database:
          </span>
          <span>
            Issue:{" "}
            <strong className="text-slate-900">
              {dbStatus?.issue_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            ({formatShortDateTime(dbStatus?.issue_tracker?.imported_at)})
          </span>
          <span>
            RSL:{" "}
            <strong className="text-slate-900">
              {dbStatus?.rsl_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            ({formatShortDateTime(dbStatus?.rsl_tracker?.imported_at)})
          </span>
          <span>
            High Util:{" "}
            <strong className="text-slate-900">
              {dbStatus?.high_utilization?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            ({formatShortDateTime(dbStatus?.high_utilization?.imported_at)})
          </span>
          <span>
            Weekly Util:{" "}
            <strong className="text-slate-900">
              {dbStatus?.weekly_utilization?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            ({formatShortDateTime(dbStatus?.weekly_utilization?.imported_at)})
          </span>
          <span>
            Protection:{" "}
            <strong className="text-slate-900">
              {dbStatus?.protection_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            ({formatShortDateTime(dbStatus?.protection_tracker?.imported_at)})
          </span>
        </div>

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
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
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

              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5 lg:min-w-[520px]">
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
                    {result.summary.high_utilization_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    High Util
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 shadow-xs">
                  <div className="text-lg font-bold text-slate-900">
                    {result.summary.weekly_utilization_over_70 ?? 0}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Weekly &gt;=70%
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 shadow-xs">
                  <div className="text-lg font-bold text-slate-900">
                    {result.summary.protection_tracker_active ?? 0}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Protection Issues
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

          {/* 2. MW RSL Tracker Section (All 19 Columns) */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  2. MW RSL Issue Tracker (Details)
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

            <div className="p-4">
              <RslTrackerTable
                records={[
                  ...result.rsl_tracker.active,
                  ...(showClosedRsl ? result.rsl_tracker.closed : []),
                ]}
                emptyMessage="No active RSL issues in MW RSL Tracker."
              />
            </div>
          </section>

          {/* 3. High Utilization Tracker Section (All 20 Columns) */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  3. High Utilization Tracker (High Utilized Link)
                </h2>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  {result.high_utilization?.links?.length ?? 0} Links
                </span>
              </div>
            </div>

            <div className="p-4">
              <HighUtilizationTable
                records={result.high_utilization?.links ?? []}
                emptyMessage="No matching links found in High Utilization Tracker for this site."
              />
            </div>
          </section>

          {/* 4. MW Weekly Utilization Report (Over 70% / Issues Only) */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  4. MW Weekly Utilization Report (Over 70% / Issues Only)
                </h2>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  {weeklyUtilIssues.length} Over 70% / Issue
                </span>
                {underUtilizedCountForSite > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    {underUtilizedCountForSite} Under 70% Hidden
                  </span>
                )}
              </div>
              {weeklyUtilTotalForSite > 0 && (
                <Link
                  to={`${basePath}/utilization-check?q=${encodeURIComponent(result.site_id)}`}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  View all {weeklyUtilTotalForSite} links on Utilization Check →
                </Link>
              )}
            </div>

            <div className="p-4 space-y-3">
              <WeeklyUtilizationTable
                records={weeklyUtilIssues}
                emptyMessage={
                  underUtilizedCountForSite > 0
                    ? `No over-utilized (>=70%) links for ${result.site_id}. ${underUtilizedCountForSite} under-utilized (<70%) link(s) are available on the Utilization Check page.`
                    : "No over-utilized (>=70%) links found in MW Weekly Utilization Report for this site."
                }
              />
            </div>
          </section>

          {/* 5. MW Protection Tracker Section (All 16 Columns) */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  5. MW Protection Tracker (MW Protection Link Status)
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  {result.protection_tracker?.active?.length ?? 0} Issues
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  {result.protection_tracker?.working?.length ?? 0} Working
                </span>
              </div>
              {(result.protection_tracker?.working?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setShowWorkingProt((prev) => !prev)}
                  className="text-xs font-medium text-sky-700 hover:underline"
                >
                  {showWorkingProt ? "Hide Working Links" : "Show Working Links"}
                </button>
              )}
            </div>

            <div className="p-4">
              <ProtectionTrackerTable
                records={[
                  ...(result.protection_tracker?.active ?? []),
                  ...(showWorkingProt ? result.protection_tracker?.working ?? [] : []),
                ]}
                emptyMessage="No active protection path issues found for this site."
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
