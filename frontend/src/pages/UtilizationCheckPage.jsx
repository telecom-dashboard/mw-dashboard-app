import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  Flame,
  Gauge,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldAlert,
  Upload,
  X,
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
  { key: "80_90", label: "80% - 90%" },
  { key: "gt_90", label: ">90%" },
  { key: "under", label: "Under Utilized (<70%)" },
  { key: "issue", label: "Reported Issues" },
];

const USAGE_FILTER_LABELS = Object.fromEntries(
  USAGE_FILTERS.map((item) => [item.key, item.label])
);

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
  const [vendorFilter, setVendorFilter] = useState("");
  const [offset, setOffset] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);

  const tableSectionRef = useRef(null);

  const loadDbStatus = useCallback(async () => {
    try {
      const status = await fetchTrackerDatabaseStatus();
      setDbStatus(status);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    }
  }, []);

  const loadUtilization = useCallback(
    async ({ q, filter, vendor, nextOffset }) => {
      try {
        setLoading(true);
        setError("");
        const res = await fetchUtilizationCheck({
          q,
          usageFilter: filter,
          vendor,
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
    loadUtilization({
      q: appliedQuery,
      filter: usageFilter,
      vendor: vendorFilter,
      nextOffset: offset,
    });
  }, [appliedQuery, usageFilter, vendorFilter, offset, loadUtilization]);

  const scrollToTable = () => {
    if (tableSectionRef.current) {
      tableSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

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

  const handleFilterChange = (nextFilter, nextVendor = vendorFilter) => {
    setUsageFilter(nextFilter);
    setVendorFilter(nextVendor);
    setOffset(0);
  };

  const handleCardSelect = (nextFilter, nextVendor = "") => {
    setUsageFilter(nextFilter);
    setVendorFilter(nextVendor);
    setOffset(0);
    scrollToTable();
  };

  const handleResetFilters = () => {
    setUsageFilter("all");
    setVendorFilter("");
    setOffset(0);
  };

  const summary = data?.summary || {
    total_links: 0,
    over_utilized: 0,
    under_utilized: 0,
    reported_issues: 0,
    band_80_90: 0,
    gt_90: 0,
    filtered_total: 0,
    high_utilization_tracker_matches: 0,
  };
  const vendorBreakdown = data?.vendor_breakdown || [];
  const records = data?.records || [];
  const highUtilMatches = data?.high_utilization_records || [];

  const totalPages = Math.max(
    1,
    Math.ceil((summary.filtered_total || 0) / PAGE_SIZE)
  );
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const hasActiveFilters = usageFilter !== "all" || Boolean(vendorFilter);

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
              Search and inspect all MW radio links — both over-utilized (&gt;=70%) and under-utilized (&lt;70%) — with vendor-wise 80%–90% and &gt;90% breakdown.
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
                  vendor: vendorFilter,
                  nextOffset: offset,
                });
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Search Input */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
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

        {/* Filter Pills + Active Vendor Chip */}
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

            {vendorFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
                <Building2 className="h-3.5 w-3.5" />
                Vendor: {vendorFilter}
                <button
                  type="button"
                  onClick={() => handleFilterChange(usageFilter, "")}
                  className="rounded p-0.5 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-900"
                  aria-label="Clear vendor filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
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

      {/* KPI Summary Cards (Clickable to filter table) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => handleCardSelect("all", "")}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:border-sky-300 hover:shadow-sm ${
            usageFilter === "all" && !vendorFilter
              ? "border-sky-500 ring-2 ring-sky-200"
              : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Links</span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.total_links.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("over", "")}
          className={`rounded-2xl border bg-amber-50/50 p-4 text-left shadow-xs transition hover:border-amber-400 hover:shadow-sm ${
            usageFilter === "over" && !vendorFilter
              ? "border-amber-500 ring-2 ring-amber-200"
              : "border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>Over (&gt;=70%)</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-900">
            {summary.over_utilized.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("80_90", "")}
          className={`rounded-2xl border bg-orange-50/60 p-4 text-left shadow-xs transition hover:border-orange-400 hover:shadow-sm ${
            usageFilter === "80_90" && !vendorFilter
              ? "border-orange-500 ring-2 ring-orange-200"
              : "border-orange-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-orange-800">
            <span>80% – 90%</span>
            <Gauge className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-orange-900">
            {(summary.band_80_90 || 0).toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("gt_90", "")}
          className={`rounded-2xl border bg-rose-50/70 p-4 text-left shadow-xs transition hover:border-rose-400 hover:shadow-sm ${
            usageFilter === "gt_90" && !vendorFilter
              ? "border-rose-500 ring-2 ring-rose-200"
              : "border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>&gt;90% Critical</span>
            <Flame className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-900">
            {(summary.gt_90 || 0).toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("under", "")}
          className={`rounded-2xl border bg-emerald-50/50 p-4 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-sm ${
            usageFilter === "under" && !vendorFilter
              ? "border-emerald-500 ring-2 ring-emerald-200"
              : "border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Under (&lt;70%)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-900">
            {summary.under_utilized.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("issue", "")}
          className={`rounded-2xl border bg-purple-50/50 p-4 text-left shadow-xs transition hover:border-purple-400 hover:shadow-sm ${
            usageFilter === "issue" && !vendorFilter
              ? "border-purple-500 ring-2 ring-purple-200"
              : "border-purple-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-purple-800">
            <span>Reported Issues</span>
            <ShieldAlert className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-purple-900">
            {summary.reported_issues.toLocaleString()}
          </div>
        </button>
      </div>

      {/* Vendor-wise 80% - 90% and >90% Cards */}
      {vendorBreakdown.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-sky-600" />
                Vendor-wise Utilization (80% – 90% &amp; &gt;90%)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any count or vendor card below to view the matching link list in the table.
              </p>
            </div>
            {vendorFilter && (
              <button
                type="button"
                onClick={() => handleFilterChange(usageFilter, "")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                Show All Vendors
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {vendorBreakdown.map((item) => {
              const isSelectedVendor = vendorFilter === item.vendor;
              const is8090Active = isSelectedVendor && usageFilter === "80_90";
              const isGt90Active = isSelectedVendor && usageFilter === "gt_90";

              return (
                <div
                  key={item.vendor}
                  className={`rounded-xl border p-4 transition ${
                    isSelectedVendor
                      ? "border-sky-400 bg-sky-50/30 ring-2 ring-sky-100"
                      : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCardSelect("all", item.vendor)}
                      className="truncate text-left text-sm font-bold text-slate-900 hover:text-sky-700"
                      title={`View all ${item.vendor} links`}
                    >
                      {item.vendor}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCardSelect("all", item.vendor)}
                      className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-sky-50 hover:text-sky-700"
                    >
                      {item.total_links.toLocaleString()} links
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleCardSelect("80_90", item.vendor)}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        is8090Active
                          ? "border-orange-500 bg-orange-100 ring-2 ring-orange-200"
                          : "border-orange-200 bg-orange-50/70 hover:border-orange-400 hover:bg-orange-100/70"
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-orange-800">
                        80% – 90%
                      </div>
                      <div className="mt-0.5 text-xl font-extrabold text-orange-900">
                        {item.band_80_90.toLocaleString()}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCardSelect("gt_90", item.vendor)}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        isGt90Active
                          ? "border-rose-500 bg-rose-100 ring-2 ring-rose-200"
                          : "border-rose-200 bg-rose-50/70 hover:border-rose-400 hover:bg-rose-100/70"
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-rose-800">
                        &gt;90%
                      </div>
                      <div className="mt-0.5 text-xl font-extrabold text-rose-900">
                        {item.gt_90.toLocaleString()}
                      </div>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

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
      <section
        ref={tableSectionRef}
        className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              MW Weekly Utilization Report
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              Showing {records.length.toLocaleString()} of{" "}
              {(summary.filtered_total || 0).toLocaleString()}
            </span>
            {hasActiveFilters && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                {vendorFilter ? `${vendorFilter} • ` : ""}
                {USAGE_FILTER_LABELS[usageFilter] || usageFilter}
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-sky-600 hover:text-sky-800 hover:underline"
              >
                Reset Filters
              </button>
            )}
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
                disabled={
                  offset + PAGE_SIZE >= (summary.filtered_total || 0) || loading
                }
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
              appliedQuery || hasActiveFilters
                ? "No matching links found under the selected search or filter."
                : "No MW Weekly Utilization Report uploaded yet. Ask an Admin to upload it from Tracker Upload."
            }
          />
        </div>
      </section>
    </div>
  );
}
