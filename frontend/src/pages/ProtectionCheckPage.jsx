import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  GitFork,
  Layers,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Table2,
  Upload,
  WifiOff,
  X,
} from "lucide-react";

import {
  fetchProtectionCheck,
  fetchTrackerDatabaseStatus,
} from "../api/siteIssueCheckApi";
import ProtectionTrackerTable from "../components/siteIssue/ProtectionTrackerTable";
import {
  ProtectionLinkVisualList,
  ProtectionSvlanPathView,
} from "../components/siteIssue/ProtectionVisualViews";
import { useAuth } from "../context/AuthContext";

const STATUS_FILTERS = [
  { key: "all", label: "All Links" },
  { key: "issue", label: "Active Issues" },
  { key: "working", label: "Working / Healthy" },
  { key: "mw_down", label: "MW Down / Partial" },
  { key: "isis_down", label: "ISIS Down" },
];

const STATUS_FILTER_LABELS = Object.fromEntries(
  STATUS_FILTERS.map((item) => [item.key, item.label])
);

const VIEW_MODES = [
  { key: "link_visual", label: "By Link ID (Visual)", icon: LayoutGrid },
  { key: "svlan_path", label: "By SVLAN Path", icon: Layers },
  { key: "table", label: "16-Col Table", icon: Table2 },
];

const PAGE_SIZE = 200;

function formatShortDateTime(iso) {
  if (!iso) return "Not imported";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function ProtectionCheckPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialSvlan = searchParams.get("svlan") || "";

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState("all");
  const [vendorFilter, setVendorFilter] = useState("");
  const [svlanFilter, setSvlanFilter] = useState(initialSvlan);
  const [viewMode, setViewMode] = useState(
    initialSvlan ? "svlan_path" : "link_visual"
  );
  const [offset, setOffset] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);

  const resultsSectionRef = useRef(null);

  const loadDbStatus = useCallback(async () => {
    try {
      const status = await fetchTrackerDatabaseStatus();
      setDbStatus(status);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    }
  }, []);

  const loadProtectionLinks = useCallback(
    async ({ q, filter, vendor, svlan, nextOffset }) => {
      try {
        setLoading(true);
        setError("");
        const res = await fetchProtectionCheck({
          q,
          statusFilter: filter,
          vendor,
          svlan,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setData(res);
      } catch (err) {
        const detail = err?.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Failed to load MW Protection Tracker records."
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
    loadProtectionLinks({
      q: appliedQuery,
      filter: statusFilter,
      vendor: vendorFilter,
      svlan: svlanFilter,
      nextOffset: offset,
    });
  }, [
    appliedQuery,
    statusFilter,
    vendorFilter,
    svlanFilter,
    offset,
    loadProtectionLinks,
  ]);

  const scrollToResults = () => {
    if (resultsSectionRef.current) {
      resultsSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const syncUrlParams = (nextQ, nextSvlan) => {
    const next = {};
    if (nextQ) next.q = nextQ;
    if (nextSvlan) next.svlan = nextSvlan;
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    setOffset(0);
    setSvlanFilter("");
    setAppliedQuery(cleaned);
    syncUrlParams(cleaned, "");
  };

  const handleClearSearch = () => {
    setQueryInput("");
    setAppliedQuery("");
    setSvlanFilter("");
    setOffset(0);
    setSearchParams({});
  };

  const handleFilterChange = (nextFilter, nextVendor = vendorFilter) => {
    setStatusFilter(nextFilter);
    setVendorFilter(nextVendor);
    setOffset(0);
  };

  const handleCardSelect = (nextFilter, nextVendor = "") => {
    setStatusFilter(nextFilter);
    setVendorFilter(nextVendor);
    setOffset(0);
    scrollToResults();
  };

  const handleViewFullSvlanPath = (svlanKey) => {
    setQueryInput("");
    setAppliedQuery("");
    setVendorFilter("");
    setStatusFilter("all");
    setSvlanFilter(svlanKey);
    setViewMode("svlan_path");
    setOffset(0);
    syncUrlParams("", svlanKey);
    scrollToResults();
  };

  const handleResetFilters = () => {
    setStatusFilter("all");
    setVendorFilter("");
    setSvlanFilter("");
    setOffset(0);
    syncUrlParams(appliedQuery, "");
  };

  const summary = data?.summary || {
    total_links: 0,
    total_svlans: 0,
    active_issues: 0,
    working_links: 0,
    mw_down_or_partial: 0,
    isis_down: 0,
    filtered_total: 0,
  };
  const vendorBreakdown = data?.vendor_breakdown || [];
  const svlanHopCounts = data?.svlan_hop_counts || {};
  const records = data?.records || [];
  const verdict = data?.verdict || null;

  const totalPages = Math.max(
    1,
    Math.ceil((summary.filtered_total || 0) / PAGE_SIZE)
  );
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const hasActiveFilters =
    statusFilter !== "all" || Boolean(vendorFilter) || Boolean(svlanFilter);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header + Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
              <ShieldCheck className="h-6 w-6 text-sky-600" />
              MW Protection Links
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Instantly check whether a Link ID or Site ID is on a MW protection path, inspect hop health visually, or view full SVLAN chains.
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
            <Link
              to={`${basePath}/utilization-check`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Activity className="h-3.5 w-3.5 text-sky-600" />
              Utilization Check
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
                loadProtectionLinks({
                  q: appliedQuery,
                  filter: statusFilter,
                  vendor: vendorFilter,
                  svlan: svlanFilter,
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

        {/* Search Form */}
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
              placeholder="Check Link ID or Site ID (e.g. AYW5140-AYW5220, MAW2084, SVLAN, POP Path, Owner, Vendor)..."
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
                  Checking...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Check Protection
                </>
              )}
            </button>
            {(appliedQuery || svlanFilter) && (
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

        {/* Instant Protection Verdict Banner (when searching) */}
        {appliedQuery && verdict && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              verdict === "ON_PROTECTION_ISSUE"
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : verdict === "ON_PROTECTION_OK"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-slate-300 bg-slate-100 text-slate-800"
            }`}
          >
            <div className="flex items-center gap-3">
              {verdict === "ON_PROTECTION_ISSUE" ? (
                <ShieldAlert className="h-6 w-6 shrink-0 text-rose-600" />
              ) : verdict === "ON_PROTECTION_OK" ? (
                <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-600" />
              ) : (
                <ShieldOff className="h-6 w-6 shrink-0 text-slate-500" />
              )}
              <div>
                <div className="text-sm font-extrabold tracking-tight">
                  {verdict === "ON_PROTECTION_ISSUE"
                    ? `ON PROTECTION PATH — ACTIVE ISSUE (${appliedQuery.toUpperCase()})`
                    : verdict === "ON_PROTECTION_OK"
                      ? `ON PROTECTION PATH — ALL WORKING (${appliedQuery.toUpperCase()})`
                      : `NOT ON PROTECTION PATH (${appliedQuery.toUpperCase()})`}
                </div>
                <p className="mt-0.5 text-xs opacity-90">
                  {verdict === "ON_PROTECTION_ISSUE"
                    ? `Found on ${summary.total_links} protection link(s) across ${summary.total_svlans} SVLAN path(s) — ${summary.active_issues} link(s) currently have MW Link or ISIS issues.`
                    : verdict === "ON_PROTECTION_OK"
                      ? `Found on ${summary.total_links} protection link(s) across ${summary.total_svlans} SVLAN path(s). All matching protection hops are Working / ISIS Up.`
                      : "No matching link or site found in the MW Protection Tracker database."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Filter Pills + Freshness */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.key;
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
                  onClick={() => handleFilterChange(statusFilter, "")}
                  className="rounded p-0.5 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-900"
                  aria-label="Clear vendor filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {svlanFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">
                <Layers className="h-3.5 w-3.5" />
                SVLAN: {svlanFilter}
                <button
                  type="button"
                  onClick={() => {
                    setSvlanFilter("");
                    syncUrlParams(appliedQuery, "");
                  }}
                  className="rounded p-0.5 text-sky-600 hover:bg-sky-100 hover:text-sky-900"
                  aria-label="Clear SVLAN filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-sky-600" />
              Protection Tracker:{" "}
              <strong className="text-slate-800">
                {dbStatus?.protection_tracker?.total_rows?.toLocaleString() ?? 0}
              </strong>{" "}
              ({formatShortDateTime(dbStatus?.protection_tracker?.imported_at)})
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* KPI Summary Cards (1-Click Filter) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => handleCardSelect("all", "")}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:border-sky-300 hover:shadow-sm ${
            statusFilter === "all" && !vendorFilter
              ? "border-sky-500 ring-2 ring-sky-200"
              : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Protection Links</span>
            <GitFork className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.total_links.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode("svlan_path");
            handleCardSelect("all", "");
          }}
          className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 text-left shadow-xs transition hover:border-sky-400 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-medium text-sky-800">
            <span>SVLAN Paths</span>
            <Layers className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-sky-950">
            {summary.total_svlans.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("issue", "")}
          className={`rounded-2xl border bg-rose-50/70 p-4 text-left shadow-xs transition hover:border-rose-400 hover:shadow-sm ${
            statusFilter === "issue" && !vendorFilter
              ? "border-rose-500 ring-2 ring-rose-200"
              : "border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>Active Issues</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-900">
            {summary.active_issues.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("working", "")}
          className={`rounded-2xl border bg-emerald-50/60 p-4 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-sm ${
            statusFilter === "working" && !vendorFilter
              ? "border-emerald-500 ring-2 ring-emerald-200"
              : "border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Working / Healthy</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-900">
            {summary.working_links.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("mw_down", "")}
          className={`rounded-2xl border bg-amber-50/60 p-4 text-left shadow-xs transition hover:border-amber-400 hover:shadow-sm ${
            statusFilter === "mw_down" && !vendorFilter
              ? "border-amber-500 ring-2 ring-amber-200"
              : "border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>MW Down / Partial</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-900">
            {summary.mw_down_or_partial.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("isis_down", "")}
          className={`rounded-2xl border bg-purple-50/60 p-4 text-left shadow-xs transition hover:border-purple-400 hover:shadow-sm ${
            statusFilter === "isis_down" && !vendorFilter
              ? "border-purple-500 ring-2 ring-purple-200"
              : "border-purple-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-purple-800">
            <span>ISIS Down</span>
            <WifiOff className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-purple-900">
            {summary.isis_down.toLocaleString()}
          </div>
        </button>
      </div>

      {/* Vendor Breakdown Cards */}
      {vendorBreakdown.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-sky-600" />
                Vendor-wise Protection Link Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any vendor or count to filter protection links immediately.
              </p>
            </div>
            {vendorFilter && (
              <button
                type="button"
                onClick={() => handleFilterChange(statusFilter, "")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                Show All Vendors
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {vendorBreakdown.map((item) => {
              const isSelected = vendorFilter === item.vendor;
              const isIssueActive = isSelected && statusFilter === "issue";
              const isWorkingActive = isSelected && statusFilter === "working";

              return (
                <div
                  key={item.vendor}
                  className={`rounded-xl border p-4 transition ${
                    isSelected
                      ? "border-sky-400 bg-sky-50/30 ring-2 ring-sky-100"
                      : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCardSelect("all", item.vendor)}
                      className="truncate text-left text-sm font-bold text-slate-900 hover:text-sky-700"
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
                      onClick={() => handleCardSelect("issue", item.vendor)}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        isIssueActive
                          ? "border-rose-500 bg-rose-100 ring-2 ring-rose-200"
                          : "border-rose-200 bg-rose-50/70 hover:border-rose-400 hover:bg-rose-100/70"
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-rose-800">
                        Active Issues
                      </div>
                      <div className="mt-0.5 text-xl font-extrabold text-rose-900">
                        {item.active_issues.toLocaleString()}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCardSelect("working", item.vendor)}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        isWorkingActive
                          ? "border-emerald-500 bg-emerald-100 ring-2 ring-emerald-200"
                          : "border-emerald-200 bg-emerald-50/70 hover:border-emerald-400 hover:bg-emerald-100/70"
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-emerald-800">
                        Working
                      </div>
                      <div className="mt-0.5 text-xl font-extrabold text-emerald-900">
                        {item.working_links.toLocaleString()}
                      </div>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Results Section (3-Way View Switcher: Link Visual [Default], SVLAN Path, 16-Col Table) */}
      <section
        ref={resultsSectionRef}
        className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Protection Links
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              Showing {records.length.toLocaleString()} of{" "}
              {(summary.filtered_total || 0).toLocaleString()}
            </span>
            {hasActiveFilters && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                {svlanFilter ? `SVLAN ${svlanFilter} • ` : ""}
                {vendorFilter ? `${vendorFilter} • ` : ""}
                {STATUS_FILTER_LABELS[statusFilter] || statusFilter}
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

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {VIEW_MODES.map((mode) => {
                const Icon = mode.icon;
                const active = viewMode === mode.key;
                return (
                  <button
                    key={mode.key}
                    type="button"
                    onClick={() => setViewMode(mode.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-sky-700 shadow-xs ring-1 ring-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={offset === 0 || loading}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="font-medium text-slate-600">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    offset + PAGE_SIZE >= (summary.filtered_total || 0) ||
                    loading
                  }
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-4">
          {viewMode === "link_visual" && (
            <ProtectionLinkVisualList
              records={records}
              svlanHopCounts={svlanHopCounts}
              basePath={basePath}
              highlightQuery={appliedQuery}
              onSelectSvlan={handleViewFullSvlanPath}
              emptyMessage={
                appliedQuery || hasActiveFilters
                  ? "No protection links found under the current search or filter."
                  : "No MW Protection Tracker uploaded yet. Ask an Admin to upload it from Tracker Upload."
              }
            />
          )}

          {viewMode === "svlan_path" && (
            <ProtectionSvlanPathView
              records={records}
              basePath={basePath}
              highlightQuery={appliedQuery}
              emptyMessage={
                appliedQuery || hasActiveFilters
                  ? "No protection SVLAN paths found under the current search or filter."
                  : "No MW Protection Tracker uploaded yet. Ask an Admin to upload it from Tracker Upload."
              }
            />
          )}

          {viewMode === "table" && (
            <ProtectionTrackerTable
              records={records}
              emptyMessage={
                appliedQuery || hasActiveFilters
                  ? "No protection links found under the current search or filter."
                  : "No MW Protection Tracker uploaded yet. Ask an Admin to upload it from Tracker Upload."
              }
            />
          )}
        </div>
      </section>
    </div>
  );
}
