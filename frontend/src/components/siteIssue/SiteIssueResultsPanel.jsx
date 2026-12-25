import React, { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  GitBranch,
  HelpCircle,
  Loader2,
  RefreshCw,
  Shield,
  ShieldAlert,
  Upload,
} from "lucide-react";

import HighUtilizationTable from "./HighUtilizationTable";
import ProtectionTrackerTable from "./ProtectionTrackerTable";
import RslTrackerTable from "./RslTrackerTable";
import WeeklyUtilizationTable from "./WeeklyUtilizationTable";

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
        box: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100",
        badge: "bg-rose-600 text-white",
        icon: ShieldAlert,
        title: "ACTIVE ISSUE FOUND",
        subtitle:
          "This site currently has one or more open issues across MW trackers.",
      };
    case "WARNING":
      return {
        box: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100",
        badge: "bg-amber-500 text-white",
        icon: AlertTriangle,
        title: "HIGH UTILIZATION WARNING",
        subtitle:
          "No open ticket found, but this site has over-utilized (>=70%) MW radio links.",
      };
    case "OK":
      return {
        box: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
        badge: "bg-emerald-600 text-white",
        icon: CheckCircle2,
        title: "NO ACTIVE ISSUE",
        subtitle:
          "Site found in database with no active tickets, protection faults, or >=70% utilization alerts.",
      };
    default:
      return {
        box: "border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
        badge: "bg-slate-600 text-white",
        icon: HelpCircle,
        title: "SITE NOT FOUND",
        subtitle:
          "No matching records found in any of the 5 imported MW trackers.",
      };
  }
}

function SiteIssueResultsPanel({
  siteQuery = "",
  result = null,
  loading = false,
  error = "",
  dbStatus = null,
  loadingStatus = false,
  onRefreshStatus,
  onBackToTopology,
  basePath = "/admin",
  isAdmin = false,
}) {
  const [showClosedIssues, setShowClosedIssues] = useState(false);
  const [showClosedRsl, setShowClosedRsl] = useState(false);
  const [showWorkingProt, setShowWorkingProt] = useState(false);

  useEffect(() => {
    setShowClosedIssues(false);
    setShowClosedRsl(false);
    setShowWorkingProt(false);
  }, [result?.site_id]);

  const verdictStyle = result ? getVerdictStyles(result.verdict) : null;
  const VerdictIcon = verdictStyle?.icon;

  const weeklyUtilIssues = result?.weekly_utilization?.issues ?? [];
  const weeklyUtilTotalForSite =
    result?.weekly_utilization?.total_links_for_site ?? 0;
  const underUtilizedCountForSite = Math.max(
    0,
    weeklyUtilTotalForSite - weeklyUtilIssues.length
  );

  const protImpact = result?.protection_impact;
  const isOnProtection = Boolean(protImpact?.is_on_protection);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-3 sm:p-5">
      {/* Compact Database Freshness + Quick Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <Database className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Trackers:
          </span>
          <span>
            Issue:{" "}
            <strong className="text-slate-900 dark:text-white">
              {dbStatus?.issue_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>{" "}
            <span className="text-[11px] text-slate-400">
              ({formatShortDateTime(dbStatus?.issue_tracker?.imported_at)})
            </span>
          </span>
          <span>
            RSL:{" "}
            <strong className="text-slate-900 dark:text-white">
              {dbStatus?.rsl_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>
          </span>
          <span>
            High Util:{" "}
            <strong className="text-slate-900 dark:text-white">
              {dbStatus?.high_utilization?.total_rows?.toLocaleString() ?? 0}
            </strong>
          </span>
          <span>
            Weekly Util:{" "}
            <strong className="text-slate-900 dark:text-white">
              {dbStatus?.weekly_utilization?.total_rows?.toLocaleString() ?? 0}
            </strong>
          </span>
          <span>
            Protection:{" "}
            <strong className="text-slate-900 dark:text-white">
              {dbStatus?.protection_tracker?.total_rows?.toLocaleString() ?? 0}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`${basePath}/utilization-check`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Activity className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Utilization Check
          </Link>
          {isAdmin && (
            <Link
              to="/admin/site-issue-upload"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Excel
            </Link>
          )}
          {onRefreshStatus && (
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-14 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-7 w-7 animate-spin text-sky-600 dark:text-sky-400" />
          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Checking 5 MW trackers for{" "}
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {siteQuery || "..."}
            </span>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          {error}
        </div>
      ) : !result ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto max-w-md space-y-2">
            <h3 className="text-base font-bold text-slate-800 dark:text-white">
              Search a Site ID or Click Any Node
            </h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Use the search bar above (or click any site on{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Topology &amp; Trace
              </span>
              ) to check MW Issue Tracker, RSL Tracker, High Utilization, Weekly
              Utilization (&gt;=70%), and Protection Tracker together.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Verdict Banner */}
          <div
            className={`rounded-2xl border-2 p-4 shadow-sm sm:p-5 ${verdictStyle.box}`}
          >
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
                    {isOnProtection && (
                      <Link
                        to={`${basePath}/protection-links?q=${encodeURIComponent(
                          result.site_id
                        )}`}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold transition ${
                          protImpact.has_protection_issue
                            ? "bg-rose-600 text-white hover:bg-rose-700"
                            : "bg-sky-600 text-white hover:bg-sky-700"
                        }`}
                        title={`SVLANs: ${(protImpact.svlans || []).join(", ")}`}
                      >
                        <Shield className="h-3 w-3" />
                        On {protImpact.total_routes} Protection Route
                        {protImpact.total_routes > 1 ? "s" : ""} (
                        {(protImpact.svlans || []).slice(0, 2).join(", ")}
                        {(protImpact.svlans || []).length > 2 ? "…" : ""}) →
                      </Link>
                    )}
                    {onBackToTopology && (
                      <button
                        type="button"
                        onClick={onBackToTopology}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-slate-700 transition hover:bg-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <GitBranch className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                        View on Topology
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-sm opacity-90">
                    {verdictStyle.subtitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5 lg:min-w-[520px]">
                <div className="rounded-xl bg-white/85 p-2.5 shadow-xs dark:bg-slate-900/80">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {result.summary.issue_tracker_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Open Issues
                  </div>
                </div>
                <div className="rounded-xl bg-white/85 p-2.5 shadow-xs dark:bg-slate-900/80">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {result.summary.rsl_tracker_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Open RSL
                  </div>
                </div>
                <div className="rounded-xl bg-white/85 p-2.5 shadow-xs dark:bg-slate-900/80">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {result.summary.high_utilization_active}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    High Util
                  </div>
                </div>
                <div className="rounded-xl bg-white/85 p-2.5 shadow-xs dark:bg-slate-900/80">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {result.summary.weekly_utilization_over_70 ?? 0}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Weekly &gt;=70%
                  </div>
                </div>
                <div className="rounded-xl bg-white/85 p-2.5 shadow-xs dark:bg-slate-900/80">
                  <div className="text-lg font-bold text-slate-900 dark:text-white">
                    {result.summary.protection_tracker_active ?? 0}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Protection Issues
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1. MW Issue Tracker Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. MW Issue Tracker
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                  {result.issue_tracker.active.length} Active
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {result.issue_tracker.closed.length} Closed
                </span>
              </div>
              {result.issue_tracker.closed.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClosedIssues((prev) => !prev)}
                  className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  {showClosedIssues
                    ? "Hide Closed History"
                    : "Show Closed History"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto p-4">
              {result.issue_tracker.active.length === 0 && !showClosedIssues ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No active issues in MW Issue Tracker.
                </p>
              ) : (
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                  <thead className="bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Issue Site / Link
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Vendor / Region
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Issue Type</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Alarm &amp; BO Suggestion
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Owner / Escalated
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {[
                      ...result.issue_tracker.active,
                      ...(showClosedIssues ? result.issue_tracker.closed : []),
                    ].map((row) => (
                      <tr
                        key={row.id}
                        className={
                          row.is_active_issue
                            ? "bg-rose-50/40 dark:bg-rose-500/[0.08]"
                            : "bg-white dark:bg-slate-900"
                        }
                      >
                        <td className="px-3 py-2.5 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                              row.is_active_issue
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-1 dark:ring-rose-500/35"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {row.current_status || "Open"}
                          </span>
                          {row.aging_days && (
                            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              Aging: {row.aging_days}d
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top font-medium text-slate-900 dark:text-white">
                          <div>{row.issue_site_id || "-"}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.link_id ||
                              `${row.site_a || ""} - ${row.site_b || ""}`}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700 dark:text-slate-200">
                          <div>{row.vendor || "-"}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.region || "-"} ({row.week || "-"})
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-800 dark:text-slate-200">
                          <div className="font-medium">
                            {row.issue_type || "-"}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.configuration || ""}
                          </div>
                        </td>
                        <td className="max-w-sm px-3 py-2.5 align-top text-slate-700 dark:text-slate-200">
                          <div>{row.alarm_description || "-"}</div>
                          {row.mw_bo_suggestion && (
                            <div className="mt-1 text-[11px] text-sky-700 dark:text-cyan-300">
                              BO: {row.mw_bo_suggestion}
                            </div>
                          )}
                          {row.plan_remarks && (
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              Plan: {row.plan_remarks}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-slate-700 dark:text-slate-200">
                          <div>{row.owner || "-"}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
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
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2. MW RSL Issue Tracker (Details)
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                  {result.rsl_tracker.active.length} Active
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {result.rsl_tracker.closed.length} Closed
                </span>
              </div>
              {result.rsl_tracker.closed.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClosedRsl((prev) => !prev)}
                  className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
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

          {/* 3. High Utilization Tracker Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  3. High Utilization Tracker (High Utilized Link)
                </h2>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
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

          {/* 4. MW Weekly Utilization Report */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  4. MW Weekly Utilization Report (Over 70% / Issues Only)
                </h2>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  {weeklyUtilIssues.length} Over 70% / Issue
                </span>
                {underUtilizedCountForSite > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    {underUtilizedCountForSite} Under 70% Hidden
                  </span>
                )}
              </div>
              {weeklyUtilTotalForSite > 0 && (
                <Link
                  to={`${basePath}/utilization-check?q=${encodeURIComponent(
                    result.site_id
                  )}`}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  View all {weeklyUtilTotalForSite} links on Utilization Check →
                </Link>
              )}
            </div>

            <div className="space-y-3 p-4">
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

          {/* 5. MW Protection Tracker Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  5. MW Protection Tracker (MW Protection Link Status)
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                  {result.protection_tracker?.active?.length ?? 0} Issues
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  {result.protection_tracker?.working?.length ?? 0} Working
                </span>
              </div>
              <div className="flex items-center gap-3">
                {isOnProtection && (
                  <Link
                    to={`${basePath}/protection-links?q=${encodeURIComponent(
                      result.site_id
                    )}`}
                    className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Open POP-to-POP Topology →
                  </Link>
                )}
                {(result.protection_tracker?.working?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowWorkingProt((prev) => !prev)}
                    className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    {showWorkingProt
                      ? "Hide Working Links"
                      : "Show Working Links"}
                  </button>
                )}
              </div>
            </div>

            <div className="p-4">
              <ProtectionTrackerTable
                records={[
                  ...(result.protection_tracker?.active ?? []),
                  ...(showWorkingProt
                    ? result.protection_tracker?.working ?? []
                    : []),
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

export default memo(SiteIssueResultsPanel);
