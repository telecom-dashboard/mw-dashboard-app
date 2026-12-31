import { Link } from "react-router-dom";
import {
  Eye,
  EyeOff,
  GitBranch,
  History,
  Loader2,
  Search,
  Shield,
  ShieldAlert,
} from "lucide-react";

export default function LinkLevelTopBar({
  searchInput,
  setSearchInput,
  handleSearchSubmit,
  handleClear,
  findError,
  searching,
  activeTab,
  onChangeTab,
  issueSiteId,
  issueLoading,
  issueVerdict,
  issueCount,
  protectionImpact,
  protectionQuerySite = "",
  basePath = "/admin",
  autoTraceOnSearch,
  onToggleAutoTrace,
  viewMode,
  onChangeViewMode,
  showLegendCard,
  onToggleLegend,
  showHistoryDrawer,
  onToggleHistory,
  flappingCount = 0,
}) {
  const isOnProtection = Boolean(protectionImpact?.is_on_protection);
  const protSite =
    protectionQuerySite ||
    protectionImpact?.matched_sites?.[0] ||
    issueSiteId ||
    "";
  const renderIssueTabBadge = () => {
    if (issueLoading) {
      return (
        <Loader2 className="h-3 w-3 animate-spin text-current opacity-80" />
      );
    }
    if (!issueSiteId || !issueVerdict) return null;

    if (issueVerdict === "ISSUE") {
      return (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
          {issueCount}
        </span>
      );
    }
    if (issueVerdict === "WARNING") {
      return (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
          {issueCount}
        </span>
      );
    }
    if (issueVerdict === "OK") {
      return (
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-extrabold leading-none text-white">
          ✓
        </span>
      );
    }
    return (
      <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-slate-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
        0
      </span>
    );
  };

  return (
    <div className="z-30 shrink-0 border-b border-slate-200 bg-white px-3 py-2.5 shadow-xs sm:px-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2">
        <form
          onSubmit={handleSearchSubmit}
          className="flex w-full flex-wrap items-center gap-2"
        >
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Site ID, POP, Link ID, or IP (e.g. MAW2242, MAW2772, 172.17.61.242)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900 dark:focus:ring-sky-900"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                {activeTab === "topology" && autoTraceOnSearch
                  ? "Search & Trace"
                  : "Search"}
              </>
            )}
          </button>

          {searchInput && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Clear
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 2-Tab Unified Workspace Switcher + Protection Impact Badge */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
              role="tablist"
              aria-label="Workspace View"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "topology"}
                onClick={() => onChangeTab("topology")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${
                  activeTab === "topology"
                    ? "bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Topology &amp; Trace
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "issues"}
                onClick={() => onChangeTab("issues")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${
                  activeTab === "issues"
                    ? "bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Site Issues
                {issueSiteId && (
                  <span className="hidden font-mono text-[10px] font-bold text-slate-400 sm:inline">
                    ({issueSiteId})
                  </span>
                )}
                {renderIssueTabBadge()}
              </button>
            </div>

            {isOnProtection && (
              <Link
                to={`${basePath}/protection-links?q=${encodeURIComponent(
                  protSite
                )}`}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold shadow-xs transition ${
                  protectionImpact.has_protection_issue
                    ? "border border-rose-300 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-700"
                    : "border border-sky-300 bg-sky-600 text-white hover:bg-sky-700 dark:border-sky-700"
                }`}
                title={`SVLANs: ${(protectionImpact.svlans || []).join(", ")}`}
              >
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Protection: {protectionImpact.total_routes} Route
                  {protectionImpact.total_routes > 1 ? "s" : ""}
                </span>
                {(protectionImpact.svlans || []).length > 0 && (
                  <span className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    {protectionImpact.svlans.slice(0, 2).join(", ")}
                    {protectionImpact.svlans.length > 2 ? "…" : ""}
                  </span>
                )}
                <span>→</span>
              </Link>
            )}
          </div>

          {/* Topology-specific Controls */}
          {activeTab === "topology" && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onToggleAutoTrace}
                title="Automatically run 1-Click Path Trace when searching a site"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  autoTraceOnSearch
                    ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    autoTraceOnSearch ? "bg-sky-600 dark:bg-sky-400" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                Auto-Trace
              </button>

              <div
                className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                role="group"
                aria-label="Link Level View Mode"
              >
                <button
                  type="button"
                  onClick={() => onChangeViewMode("tx")}
                  title="Simple view for Shifting Engineers (Trace Path hero + Ping/Login/Detail)"
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
                    viewMode === "tx"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  TX Status
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode("rsl")}
                  title="RF / RSL view (Shows RSL, Capacity, TX Power, ATPC)"
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
                    viewMode === "rsl"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  RSL / RF
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleHistory}
                title="View Team Live Ping & Path Trace History"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  showHistoryDrawer
                    ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Trace History</span>
                {flappingCount > 0 && (
                  <span className="inline-flex items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {flappingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleLegend}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  showLegendCard
                    ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
                title={showLegendCard ? "Hide Legend window" : "Show Legend window"}
              >
                {showLegendCard ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Hide Legend</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Legend</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {findError && activeTab === "topology" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
            {findError}
          </div>
        )}
      </div>
    </div>
  );
}
