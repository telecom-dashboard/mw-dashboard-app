import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldAlert,
  Upload,
} from "lucide-react";

import {
  fetchTrackerDatabaseStatus,
  fetchUtilizationCheck,
} from "../api/siteIssueCheckApi";
import HighUtilizationTable from "../components/siteIssue/HighUtilizationTable";
import WeeklyUtilizationTable from "../components/siteIssue/WeeklyUtilizationTable";
import { useAuth } from "../context/AuthContext";

const USAGE_FILTERS = [
  { key: "all", label: "All Links" },
  { key: "over", label: "Over Utilized (>=70%)" },
  { key: "under", label: "Under Utilized (<70%)" },
  { key: "issue", label: "Reported Issues" },
];

const PAGE_SIZE = 200;

function formatShortDateTime(iso) {
  if (!iso) return "Not imported";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function UtilizationCheckPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [usageFilter, setUsageFilter] = useState("all");
  const [offset, setOffset] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);

  const loadDbStatus = useCallback(async () => {
    try {
      const status = await fetchTrackerDatabaseStatus();
      setDbStatus(status);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    }
  }, []);

  const loadUtilization = useCallback(
    async ({ q, filter, nextOffset }) => {
      try {
        setLoading(true);
        setError("");
        const res = await fetchUtilizationCheck({
          q,
          usageFilter: filter,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setData(res);
      } catch (err) {
        const detail = err?.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Failed to load MW Utilization records."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadDbStatus();
  }, [loadDbStatus]);

  useEffect(() => {
    loadUtilization({ q: appliedQuery, filter: usageFilter, nextOffset: offset });
  }, [appliedQuery, usageFilter, offset, loadUtilization]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    setOffset(0);
    setAppliedQuery(cleaned);
    if (cleaned) {
      setSearchParams({ q: cleaned });
    } else {
      setSearchParams({});
    }
  };

  const handleClearSearch = () => {
    setQueryInput("");
    setAppliedQuery("");
    setOffset(0);
    setSearchParams({});
  };

  const handleFilterChange = (nextFilter) => {
    setUsageFilter(nextFilter);
    setOffset(0);
  };

  const summary = data?.summary || {
    total_links: 0,
    over_utilized: 0,
    under_utilized: 0,
    reported_issues: 0,
    filtered_total: 0,
    high_utilization_tracker_matches: 0,
  };
  const records = data?.records || [];
  const highUtilMatches = data?.high_utilization_records || [];

  const totalPages = Math.max(1, Math.ceil((summary.filtered_total || 0) / PAGE_SIZE));
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header + Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
              <Activity className="h-6 w-6 text-sky-600" />
              MW Link Utilization Check
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Search and inspect all MW radio links — both over-utilized (&gt;=70%) and under-utilized (&lt;70%) — from the Weekly Utilization Report &amp; High Utilization Tracker.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`${basePath}/site-issue-check`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <SearchCheck className="h-3.5 w-3.5 text-sky-600" />
              Site Issue Check
            </Link>
            {isAdmin && (
              <Link
                to="/admin/site-issue-upload"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Trackers
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                loadDbStatus();
                loadUtilization({
                  q: appliedQuery,
                  filter: usageFilter,
                  nextOffset: offset,
                });
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search Site ID, Link Name, Township, Zone, TX Vendor, Ring ID, or PBA Site..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Search Links
                </>
              )}
            </button>
            {appliedQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {/* Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {USAGE_FILTERS.map((f) => {
              const active = usageFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => handleFilterChange(f.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-sky-600 text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-sky-600" />
              Weekly Util:{" "}
              <strong className="text-slate-800">
                {dbStatus?.weekly_utilization?.total_rows?.toLocaleString() ?? 0}
              </strong>{" "}
              ({formatShortDateTime(dbStatus?.weekly_utilization?.imported_at)})
            </span>
            <span>
              High Util Tracker:{" "}
              <strong className="text-slate-800">
                {dbStatus?.high_utilization?.total_rows?.toLocaleString() ?? 0}
              </strong>
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Matching Links</span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.total_links.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>Over Utilized (&gt;=70%)</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-900">
            {summary.over_utilized.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Under Utilized (&lt;70%)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-900">
            {summary.under_utilized.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>Reported Issues</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-900">
            {summary.reported_issues.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Matching High Utilization Tracker Records (shown when searching) */}
      {appliedQuery && highUtilMatches.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/50 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                High Utilization Tracker Matches
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {highUtilMatches.length} Links
              </span>
            </div>
            <span className="text-xs text-slate-500">
              From High Utilization Tracker (20 columns)
            </span>
          </div>
          <div className="p-4">
            <HighUtilizationTable records={highUtilMatches} />
          </div>
        </section>
      )}

      {/* Weekly Utilization Report Table (All Links: Over & Under 70%) */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              MW Weekly Utilization Report (All Links)
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              Showing {records.length.toLocaleString()} of{" "}
              {(summary.filtered_total || 0).toLocaleString()}
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={offset === 0 || loading}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="font-medium text-slate-600">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= (summary.filtered_total || 0) || loading}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="p-4">
          <WeeklyUtilizationTable
            records={records}
            emptyMessage={
              appliedQuery
                ? `No matching links found for "${appliedQuery}" under the selected filter.`
                : "No MW Weekly Utilization Report uploaded yet. Ask an Admin to upload it from Tracker Upload."
            }
          />
        </div>
      </section>
    </div>
  );
}
