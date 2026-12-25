import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, Radio, Search } from "lucide-react";

import {
  fetchTrackerDatabaseStatus,
  lookupSiteIssues,
} from "../api/siteIssueCheckApi";
import SiteIssueResultsPanel from "../components/siteIssue/SiteIssueResultsPanel";
import { useAuth } from "../context/AuthContext";

export default function SiteIssueCheckPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const initialQuery = (
    searchParams.get("site_id") ||
    searchParams.get("site") ||
    ""
  )
    .trim()
    .toUpperCase();

  const [siteInput, setSiteInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [result, setResult] = useState(null);

  const [dbStatus, setDbStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const loadDbStatus = useCallback(async (forceRefresh = false) => {
    try {
      setLoadingStatus(true);
      const data = await fetchTrackerDatabaseStatus(forceRefresh);
      setDbStatus(data);
    } catch (err) {
      console.error("Failed to fetch tracker DB status:", err);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadDbStatus(false);
  }, [loadDbStatus]);

  const runLookup = useCallback(async (rawSite) => {
    const cleaned = String(rawSite || "").trim().toUpperCase();
    if (cleaned.length < 2) {
      setSearchError(
        "Please enter a valid Site ID (e.g. BAW5178, AYW5140, MWW3147)."
      );
      return;
    }

    try {
      setSearching(true);
      setSearchError("");
      setActiveQuery(cleaned);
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
  }, []);

  // Auto-run lookup when navigated with ?site_id=... or ?site=...
  useEffect(() => {
    const urlSite = (
      searchParams.get("site_id") ||
      searchParams.get("site") ||
      ""
    )
      .trim()
      .toUpperCase();
    if (urlSite && urlSite.length >= 2) {
      setSiteInput(urlSite);
      runLookup(urlSite);
    }
  }, [searchParams, runLookup]);

  const handleSearch = (e) => {
    e.preventDefault();
    const cleaned = siteInput.trim().toUpperCase();
    if (cleaned.length < 2) {
      setSearchError(
        "Please enter a valid Site ID (e.g. BAW5178, AYW5140, MWW3147)."
      );
      return;
    }
    setSearchParams({ site_id: cleaned }, { replace: true });
    runLookup(cleaned);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:p-5">
      {/* Header + 1-Click Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            <Radio className="h-6 w-6 text-sky-600 dark:text-sky-400" />
            MW Site Issue Checker
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Type a Site ID to check Issue Tracker, RSL Tracker, High Utilization,
            Weekly Utilization (&gt;=70% only), and MW Protection Tracker in one
            click.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="mt-4 flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={siteInput}
              onChange={(e) => setSiteInput(e.target.value)}
              placeholder="Enter Site ID (e.g., BAW5178, AYW5140, MWW3147)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-base font-medium uppercase tracking-wide text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 dark:focus:bg-slate-800"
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
      </div>

      {/* Unified Results Panel (includes Cross-Tracker Protection Impact Badge) */}
      <SiteIssueResultsPanel
        siteQuery={activeQuery}
        result={result}
        loading={searching}
        error={searchError}
        dbStatus={dbStatus}
        loadingStatus={loadingStatus}
        onRefreshStatus={() => loadDbStatus(true)}
        basePath={basePath}
        isAdmin={isAdmin}
      />
    </div>
  );
}
