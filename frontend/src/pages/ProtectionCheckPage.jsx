import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Database,
  GitFork,
  Layers,
  Loader2,
  Network,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Table2,
  Upload,
  X,
} from "lucide-react";

import {
  fetchProtectionCheck,
  fetchTrackerDatabaseStatus,
} from "../api/siteIssueCheckApi";
import ProtectionRouteSummaryTable from "../components/siteIssue/ProtectionRouteSummaryTable";
import ProtectionTopologyView from "../components/siteIssue/ProtectionTopologyView";
import ProtectionTrackerTable from "../components/siteIssue/ProtectionTrackerTable";
import { useAuth } from "../context/AuthContext";

const STATUS_FILTERS = [
  { key: "all", label: "All Links" },
  { key: "issue", label: "MW Down / Partial" },
  { key: "working", label: "Working / Healthy" },
];

const STATUS_FILTER_LABELS = Object.fromEntries(
  STATUS_FILTERS.map((item) => [item.key, item.label])
);

const VIEW_MODES = [
  {
    key: "topology",
    label: "POP-to-POP Topology",
    description: "Interactive hop & multi-route map",
    icon: Network,
  },
  {
    key: "table",
    label: "By Link ID (Excel Table)",
    description: "Full spreadsheet rows & columns",
    icon: Table2,
  },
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
  const urlQuery = searchParams.get("q") || "";
  const urlSvlan = searchParams.get("svlan") || "";

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [appliedQuery, setAppliedQuery] = useState(urlQuery);
  const [statusFilter, setStatusFilter] = useState("all");
  const [svlanFilter, setSvlanFilter] = useState(urlSvlan);
  const [viewMode, setViewMode] = useState("topology");
  const [offset, setOffset] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);

  const resultsSectionRef = useRef(null);

  // Sync state when URL query changes (e.g., via Command Palette or Protection Impact Badge)
  useEffect(() => {
    setQueryInput(urlQuery);
    setAppliedQuery(urlQuery);
    setSvlanFilter(urlSvlan);
    setOffset(0);
  }, [urlQuery, urlSvlan]);

  const loadDbStatus = useCallback(async (forceRefresh = false) => {
    try {
      const status = await fetchTrackerDatabaseStatus(forceRefresh);
      setDbStatus(status);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    }
  }, []);

  const loadProtectionLinks = useCallback(
    async ({ q, filter, svlan, nextOffset }) => {
      try {
        setLoading(true);
        setError("");
        const res = await fetchProtectionCheck({
          q,
          statusFilter: filter,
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
    loadDbStatus(false);
  }, [loadDbStatus]);

  useEffect(() => {
    loadProtectionLinks({
      q: appliedQuery,
      filter: statusFilter,
      svlan: svlanFilter,
      nextOffset: offset,
    });
  }, [appliedQuery, statusFilter, svlanFilter, offset, loadProtectionLinks]);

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

  const handleFilterChange = (nextFilter) => {
    setStatusFilter(nextFilter);
    setOffset(0);
  };

  const handleCardSelect = (nextFilter, nextViewMode = null) => {
    setStatusFilter(nextFilter);
    if (nextViewMode) setViewMode(nextViewMode);
    setOffset(0);
    scrollToResults();
  };

  const handleSelectSvlanFromTopology = (nextSvlan) => {
    setSvlanFilter(nextSvlan);
    setOffset(0);
    syncUrlParams(appliedQuery, nextSvlan);
  };

  const handleResetFilters = () => {
    setStatusFilter("all");
    setSvlanFilter("");
    setOffset(0);
    syncUrlParams(appliedQuery, "");
  };

  const summary = data?.summary || {
    total_links: 0,
    total_routes: 0,
    active_issues: 0,
    working_links: 0,
    shared_links_count: 0,
    filtered_total: 0,
  };
  const routesList = data?.routes_list || [];
  const records = data?.records || [];
  const topologyRecords = data?.topology_records || [];
  const verdict = data?.verdict || null;

  const totalPages = Math.max(
    1,
    Math.ceil((summary.filtered_total || 0) / PAGE_SIZE)
  );
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const hasActiveFilters = statusFilter !== "all" || Boolean(svlanFilter);

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-3 sm:space-y-6 sm:p-6">
      {/* Header + Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
              <ShieldCheck className="h-6 w-6 text-sky-600 dark:text-sky-400" />
              MW Protection Links &amp; POP-to-POP Topology
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Check whether a Link ID or Site ID is on a MW protection route,
              see multi-route shared links, and explore POP-to-POP hop topology.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`${basePath}/site-issue-check`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <SearchCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Site Issue Check
            </Link>
            <Link
              to={`${basePath}/utilization-check`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Activity className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Utilization Check
            </Link>
            {isAdmin && (
              <Link
                to="/admin/site-issue-upload"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Trackers
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                loadDbStatus(true);
                loadProtectionLinks({
                  q: appliedQuery,
                  filter: statusFilter,
                  svlan: svlanFilter,
                  nextOffset: offset,
                });
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
              placeholder="Check Link ID or Site ID (e.g. AYW5140-AYW5220, MAW2084, SVLAN, POP Path, Owner)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 dark:focus:bg-slate-800"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70 sm:flex-none"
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
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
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
                ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100"
                : verdict === "ON_PROTECTION_OK"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            <div className="flex items-center gap-3">
              {verdict === "ON_PROTECTION_ISSUE" ? (
                <ShieldAlert className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : verdict === "ON_PROTECTION_OK" ? (
                <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldOff className="h-6 w-6 shrink-0 text-slate-500 dark:text-slate-400" />
              )}
              <div>
                <div className="text-sm font-extrabold tracking-tight">
                  {verdict === "ON_PROTECTION_ISSUE"
                    ? `ON PROTECTION PATH — MW ISSUE FOUND (${appliedQuery.toUpperCase()})`
                    : verdict === "ON_PROTECTION_OK"
                      ? `ON PROTECTION PATH — ALL WORKING (${appliedQuery.toUpperCase()})`
                      : `NOT ON PROTECTION PATH (${appliedQuery.toUpperCase()})`}
                </div>
                <p className="mt-0.5 text-xs opacity-90">
                  {verdict === "ON_PROTECTION_ISSUE"
                    ? `Carrying ${summary.total_routes} POP-to-POP route(s) across ${summary.total_links} link record(s) — ${summary.active_issues} link(s) are Down or Partial.`
                    : verdict === "ON_PROTECTION_OK"
                      ? `Carrying ${summary.total_routes} POP-to-POP route(s) across ${summary.total_links} link record(s). All matching MW protection links are Working.`
                      : "No matching link or site found in the MW Protection Tracker database."}
                </p>
              </div>
            </div>

            {verdict !== "NOT_ON_PROTECTION" && (
              <button
                type="button"
                onClick={() => {
                  setViewMode(viewMode === "topology" ? "table" : "topology");
                  scrollToResults();
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-sky-800 shadow-xs ring-1 ring-sky-200 transition hover:bg-sky-50 dark:bg-slate-900 dark:text-sky-300 dark:ring-sky-700 dark:hover:bg-slate-800"
              >
                {viewMode === "topology" ? (
                  <>
                    <Table2 className="h-4 w-4" />
                    Switch to By Link ID (Excel Table)
                  </>
                ) : (
                  <>
                    <Network className="h-4 w-4" />
                    Switch to POP-to-POP Topology
                  </>
                )}
              </button>
            )}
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
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}

            {svlanFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
                <Layers className="h-3.5 w-3.5" />
                SVLAN: {svlanFilter}
                <button
                  type="button"
                  onClick={() => handleSelectSvlanFromTopology("")}
                  className="rounded p-0.5 text-sky-600 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-300 dark:hover:bg-sky-900"
                  aria-label="Clear SVLAN filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Protection Tracker:{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {dbStatus?.protection_tracker?.total_rows?.toLocaleString() ?? 0}
              </strong>{" "}
              ({formatShortDateTime(dbStatus?.protection_tracker?.imported_at)})
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Clean 4-Card KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => handleCardSelect("all")}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:border-sky-300 hover:shadow-sm dark:bg-slate-900 ${
            statusFilter === "all" && !svlanFilter
              ? "border-sky-500 ring-2 ring-sky-200 dark:ring-sky-900"
              : "border-slate-200 dark:border-slate-800"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Protection Links</span>
            <GitFork className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {summary.total_links.toLocaleString()}
            </span>
            {summary.shared_links_count > 0 && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                {summary.shared_links_count} multi-route
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("all", "topology")}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-left shadow-xs transition hover:border-indigo-400 hover:shadow-sm dark:border-indigo-900 dark:bg-indigo-950/30"
        >
          <div className="flex items-center justify-between text-xs font-medium text-indigo-900 dark:text-indigo-200">
            <span>POP-to-POP Routes</span>
            <Network className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-indigo-950 dark:text-indigo-100">
            {summary.total_routes.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("issue")}
          className={`rounded-2xl border bg-rose-50/70 p-4 text-left shadow-xs transition hover:border-rose-400 hover:shadow-sm dark:bg-rose-950/30 ${
            statusFilter === "issue"
              ? "border-rose-500 ring-2 ring-rose-200 dark:ring-rose-900"
              : "border-rose-200 dark:border-rose-900"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-rose-800 dark:text-rose-200">
            <span>MW Down / Partial</span>
            <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-900 dark:text-rose-100">
            {summary.active_issues.toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardSelect("working")}
          className={`rounded-2xl border bg-emerald-50/60 p-4 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-sm dark:bg-emerald-950/30 ${
            statusFilter === "working"
              ? "border-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900"
              : "border-emerald-200 dark:border-emerald-900"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-200">
            <span>Working / Healthy</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-900 dark:text-emerald-100">
            {summary.working_links.toLocaleString()}
          </div>
        </button>
      </div>

      {/* Prominent View Switcher: POP-to-POP Topology (Default) | By Link ID (Excel Table) */}
      <div
        ref={resultsSectionRef}
        className="scroll-mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {VIEW_MODES.map((mode) => {
          const Icon = mode.icon;
          const active = viewMode === mode.key;
          const badgeCount =
            mode.key === "topology"
              ? `${summary.total_routes.toLocaleString()} routes`
              : `${(summary.filtered_total || 0).toLocaleString()} links`;
          return (
            <button
              key={mode.key}
              type="button"
              onClick={() => setViewMode(mode.key)}
              className={`group flex items-center justify-between gap-4 rounded-2xl border-2 px-5 py-4 text-left transition-all ${
                active
                  ? "border-sky-600 bg-sky-600 text-white shadow-md ring-4 ring-sky-100 dark:ring-sky-950"
                  : "border-slate-200 bg-white text-slate-800 shadow-xs hover:border-sky-400 hover:bg-sky-50/70 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-sky-50 text-sky-600 group-hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-400"
                  }`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-extrabold tracking-tight">
                    {mode.label}
                  </div>
                  <div
                    className={`mt-0.5 text-xs font-medium ${
                      active
                        ? "text-sky-100"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {mode.description}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                  active
                    ? "bg-white text-sky-700"
                    : "bg-slate-100 text-slate-700 group-hover:bg-sky-100 group-hover:text-sky-800 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {badgeCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Content: POP-to-POP Topology (Default) | By Link ID (Excel Table) */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {viewMode === "topology"
                ? "POP-to-POP Protection Topology"
                : "Protection Links — By Link ID (Excel Table)"}
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Showing {records.length.toLocaleString()} of{" "}
              {(summary.filtered_total || 0).toLocaleString()}
            </span>
            {hasActiveFilters && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800">
                {svlanFilter ? `SVLAN ${svlanFilter} • ` : ""}
                {STATUS_FILTER_LABELS[statusFilter] || statusFilter}
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-sky-600 hover:text-sky-800 hover:underline dark:text-sky-400"
              >
                Reset Filters
              </button>
            )}
          </div>

          {viewMode === "table" && totalPages > 1 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={offset === 0 || loading}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Previous
              </button>
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={
                  offset + PAGE_SIZE >= (summary.filtered_total || 0) ||
                  loading
                }
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="p-4">
          {viewMode === "topology" && (
            <>
              <ProtectionRouteSummaryTable
                topologyRecords={topologyRecords}
                selectedSvlan={svlanFilter}
                highlightQuery={appliedQuery}
                onSelectSvlan={handleSelectSvlanFromTopology}
              />
              <ProtectionTopologyView
                topologyRecords={topologyRecords}
                routesList={routesList}
                selectedSvlan={svlanFilter}
                highlightQuery={appliedQuery}
                basePath={basePath}
                onSelectSvlan={handleSelectSvlanFromTopology}
                emptyMessage={
                  appliedQuery || hasActiveFilters
                    ? "No POP-to-POP protection routes match the current search or filter."
                    : "No MW Protection Tracker uploaded yet. Ask an Admin to upload it from Tracker Upload."
                }
              />
            </>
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
