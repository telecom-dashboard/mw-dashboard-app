import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Database,
  Network,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { adminMenuGroups, adminMenuItems } from "../../constants/adminMenuConfig";
import { fetchTrackerDatabaseStatus } from "../../api/siteIssueCheckApi";

function formatShortDate(iso) {
  if (!iso) return "Not imported";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminDashboard() {
  const navigate = useNavigate();
  const [siteQuery, setSiteQuery] = useState("");

  const {
    data: dbStatus,
    isFetching: loadingStatus,
    refetch: refetchStatus,
  } = useQuery({
    queryKey: ["site-issue-check", "status"],
    queryFn: fetchTrackerDatabaseStatus,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const handleQuickTraceSubmit = (e) => {
    e.preventDefault();
    const cleaned = siteQuery.trim().toUpperCase();
    if (!cleaned) {
      navigate("/admin/link-level");
      return;
    }
    navigate(`/admin/link-level?site=${encodeURIComponent(cleaned)}&trace=1`);
  };

  const groupedModules = useMemo(() => {
    const visible = [...adminMenuItems]
      .filter((item) => item.visible && item.path !== "/admin")
      .sort((a, b) => a.order - b.order);

    return adminMenuGroups
      .map((group) => ({
        ...group,
        items: visible.filter((item) => item.group === group.key),
      }))
      .filter((group) => group.items.length > 0);
  }, []);

  const trackerCards = useMemo(
    () => [
      {
        label: "Issue Tracker",
        count: dbStatus?.issue_tracker?.total_rows ?? 0,
        updated: formatShortDate(dbStatus?.issue_tracker?.imported_at),
        to: "/admin/site-issue-check",
        accent: "text-rose-600 dark:text-rose-400",
      },
      {
        label: "RSL Tracker",
        count: dbStatus?.rsl_tracker?.total_rows ?? 0,
        updated: formatShortDate(dbStatus?.rsl_tracker?.imported_at),
        to: "/admin/site-issue-check",
        accent: "text-amber-600 dark:text-amber-400",
      },
      {
        label: "High Utilization",
        count: dbStatus?.high_utilization?.total_rows ?? 0,
        updated: formatShortDate(dbStatus?.high_utilization?.imported_at),
        to: "/admin/utilization-check",
        accent: "text-orange-600 dark:text-orange-400",
      },
      {
        label: "Weekly Utilization",
        count: dbStatus?.weekly_utilization?.total_rows ?? 0,
        updated: formatShortDate(dbStatus?.weekly_utilization?.imported_at),
        to: "/admin/utilization-check",
        accent: "text-sky-600 dark:text-sky-400",
      },
      {
        label: "Protection Tracker",
        count: dbStatus?.protection_tracker?.total_rows ?? 0,
        updated: formatShortDate(dbStatus?.protection_tracker?.imported_at),
        to: "/admin/protection-links",
        accent: "text-emerald-600 dark:text-emerald-400",
      },
    ],
    [dbStatus]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-2 py-2 sm:px-3 sm:py-3">
      {/* NOC Command Hero + Global 1-Click Site Search */}
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-sky-50/70 p-5 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/30 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              <Radio className="h-3.5 w-3.5" />
              NOC Command Home
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Microwave Network Operations
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Enter any Site ID to launch Link Level topology with automatic Path Trace and live 5-tracker issue check.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/link-level"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700"
            >
              <Network className="h-4 w-4" />
              Open Link Level
            </Link>
            <Link
              to="/admin/site-issue-upload"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Tracker Upload
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleQuickTraceSubmit}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={siteQuery}
              onChange={(e) => setSiteQuery(e.target.value)}
              placeholder="Quick Trace & Check Site ID (e.g. SAW0316, MAW2242, YAW4039)..."
              className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm font-medium uppercase tracking-wide text-slate-900 shadow-xs outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-sky-900"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-sky-700"
          >
            <Search className="h-4 w-4" />
            Trace &amp; Check Site
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </section>

      {/* Live Tracker Database Health Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Database className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Imported Tracker Database Status
          </div>
          <button
            type="button"
            onClick={() => refetchStatus()}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RefreshCw
              className={`h-3 w-3 ${loadingStatus ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {trackerCards.map((card) => (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs transition hover:border-sky-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {card.label}
              </div>
              <div className={`mt-1 text-2xl font-extrabold ${card.accent}`}>
                {card.count.toLocaleString()}
              </div>
              <div className="mt-1 truncate text-[10px] text-slate-400 dark:text-slate-500">
                Updated: {card.updated}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3-Tier Categorized Module Launchpad */}
      <div className="space-y-6">
        {groupedModules.map((group) => (
          <section key={group.key} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-700 dark:text-slate-200">
                {group.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {group.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isFeatured = Boolean(item.featured);

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
                      isFeatured
                        ? "border-sky-300 bg-sky-50/70 shadow-xs sm:col-span-2 dark:border-sky-700 dark:bg-sky-950/30"
                        : "border-slate-200 bg-white shadow-xs hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                          isFeatured
                            ? "bg-sky-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 group-hover:bg-sky-600 group-hover:text-white dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        <Icon size={18} />
                      </div>
                      {isFeatured && (
                        <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Primary Workspace
                        </span>
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.label}
                        </h3>
                        <ArrowRight
                          size={14}
                          className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600 dark:group-hover:text-sky-400"
                        />
                      </div>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default AdminDashboard;
