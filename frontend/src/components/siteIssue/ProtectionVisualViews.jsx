import { Link } from "react-router-dom";
import {
  ArrowRight,
  GitFork,
  Layers,
  Network,
  Radio,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";

function getMwStatusMeta(status) {
  const s = (status || "").trim().toLowerCase();
  if (s === "working") {
    return {
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
      line: "border-emerald-400",
      dot: "bg-emerald-500",
      label: status,
    };
  }
  if (s.includes("partial")) {
    return {
      badge: "bg-amber-100 text-amber-800 border-amber-200",
      line: "border-amber-400 border-dashed",
      dot: "bg-amber-500",
      label: status,
    };
  }
  if (s.includes("down") || (s && s !== "working")) {
    return {
      badge: "bg-rose-100 text-rose-800 border-rose-200",
      line: "border-rose-400 border-dashed",
      dot: "bg-rose-500",
      label: status,
    };
  }
  return {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    line: "border-slate-300",
    dot: "bg-slate-400",
    label: status || "-",
  };
}

export function parseLinkEndpoints(record) {
  const raw = (record?.mw_link_ab || record?.unique_link_id || "").trim();
  if (!raw) return { siteA: "Site A", siteB: "Site B", linkId: "-" };

  const cleaned = raw.replace(/\s*(?:<->|<=>|->|=>|to)\s*/gi, "-");
  const parts = cleaned
    .split(/[-_/,]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return {
      siteA: parts[0],
      siteB: parts[1],
      linkId: raw,
    };
  }

  return {
    siteA: raw,
    siteB: "",
    linkId: raw,
  };
}

function matchesHighlight(text, query) {
  if (!query || !text) return false;
  return String(text).toLowerCase().includes(query.trim().toLowerCase());
}

export function ProtectionLinkVisualList({
  records = [],
  basePath = "/client",
  highlightQuery = "",
  onViewInTopology,
  emptyMessage = "No matching protection links found.",
}) {
  if (!records.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {records.map((rec) => {
        const { siteA, siteB, linkId } = parseLinkEndpoints(rec);
        const mwMeta = getMwStatusMeta(rec.mw_link_status);
        const isIssue = Boolean(rec.is_mw_issue);
        const svlanKey = (rec.svlan || "").trim();
        const routesOnLink = rec.routes_on_link || [];
        const routeCount = rec.route_count_on_link || routesOnLink.length || 1;
        const isMultiRoute = routeCount > 1;
        const hasRemarks = Boolean(rec.rca || rec.mw_remark || rec.ip_mw_remark);

        const siteAHighlight = matchesHighlight(siteA, highlightQuery);
        const siteBHighlight = matchesHighlight(siteB, highlightQuery);

        return (
          <article
            key={rec.id}
            className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition hover:shadow-md ${
              isIssue
                ? "border-rose-300 ring-1 ring-rose-100"
                : isMultiRoute
                  ? "border-indigo-200 hover:border-indigo-400"
                  : "border-slate-200 hover:border-sky-300"
            }`}
          >
            {/* Card Header: Link ID + Multi-Route + MW Link Status */}
            <div
              className={`flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3 ${
                isIssue
                  ? "border-rose-100 bg-rose-50/60"
                  : "border-slate-100 bg-slate-50/60"
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {isIssue ? (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <h3 className="truncate font-mono text-sm font-bold text-slate-900">
                    {linkId}
                  </h3>
                  {isMultiRoute && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Layers className="h-3 w-3" />
                      Carries {routeCount} Routes
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                  {svlanKey && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-100/80 px-2 py-0.5 font-semibold text-sky-900">
                      SVLAN {svlanKey}
                    </span>
                  )}
                  {rec.pop_to_pop_paths && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                      <GitFork className="h-3 w-3 text-slate-400" />
                      {rec.pop_to_pop_paths}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${mwMeta.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${mwMeta.dot}`} />
                  {mwMeta.label}
                </span>
              </div>
            </div>

            {/* Visual Link Diagram Strip */}
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-3">
                {/* Site A Node */}
                <div
                  className={`flex min-w-0 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold shadow-2xs ${
                    siteAHighlight
                      ? "border-sky-500 bg-sky-100 text-sky-950 ring-2 ring-sky-200"
                      : "border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <Radio className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                  <span className="truncate font-mono">{siteA}</span>
                </div>

                {/* Connecting Link Visual */}
                <div className="flex min-w-0 flex-1 flex-col items-center">
                  <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] font-semibold text-slate-600">
                    {rec.mw_vendor && (
                      <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                        {rec.mw_vendor}
                      </span>
                    )}
                    {rec.config && (
                      <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                        {rec.config}
                      </span>
                    )}
                  </div>

                  <div className="my-1.5 flex w-full items-center">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${mwMeta.dot}`} />
                    <div className={`w-full border-t-2 ${mwMeta.line}`} />
                    <span className={`h-2 w-2 shrink-0 rounded-full ${mwMeta.dot}`} />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                    <span>
                      Report:{" "}
                      <strong className="text-slate-800">
                        {rec.report_capacity || "-"}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Plan:{" "}
                      <strong className="text-slate-800">
                        {rec.plan_capacity || "-"}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Site B Node */}
                {siteB ? (
                  <div
                    className={`flex min-w-0 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold shadow-2xs ${
                      siteBHighlight
                        ? "border-sky-500 bg-sky-100 text-sky-950 ring-2 ring-sky-200"
                        : "border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                    <span className="truncate font-mono">{siteB}</span>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-500">
                    Protection Link
                  </div>
                )}
              </div>

              {/* Multi-Route Shared Paths List */}
              {isMultiRoute && routesOnLink.length > 0 && (
                <div className="mt-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                    POP-to-POP Routes Passing Through This Link ({routeCount})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {routesOnLink.map((rt) => (
                      <button
                        key={rt.route_key}
                        type="button"
                        onClick={() => onViewInTopology?.({ svlan: rt.svlan })}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-900 transition hover:bg-indigo-100"
                      >
                        {rt.svlan && (
                          <span className="text-indigo-600">
                            SVLAN {rt.svlan}
                          </span>
                        )}
                        {rt.pop_to_pop_paths && (
                          <span>• {rt.pop_to_pop_paths}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Metadata Grid */}
              <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <div className="text-[10px] font-medium text-slate-400">
                    Point to Point Peering
                  </div>
                  <div
                    className="mt-0.5 truncate font-semibold text-slate-700"
                    title={rec.point_to_point_peering || "-"}
                  >
                    {rec.point_to_point_peering || "-"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <div className="text-[10px] font-medium text-slate-400">
                    Min Path Capacity
                  </div>
                  <div className="mt-0.5 truncate font-semibold text-slate-700">
                    {rec.min_capacity_on_mw_paths || "-"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <div className="flex items-center gap-1 text-[10px] font-medium text-slate-400">
                    <User className="h-3 w-3" />
                    Owner
                  </div>
                  <div
                    className="mt-0.5 truncate font-semibold text-slate-700"
                    title={rec.owner || "-"}
                  >
                    {rec.owner || "-"}
                  </div>
                </div>
              </div>

              {/* Remarks / RCA Banner if present */}
              {hasRemarks && (
                <div
                  className={`mt-2.5 space-y-1 rounded-lg border px-3 py-2 text-[11px] ${
                    isIssue
                      ? "border-rose-200 bg-rose-50/70 text-rose-900"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {rec.rca && (
                    <div>
                      <span className="font-bold">RCA:</span> {rec.rca}
                    </div>
                  )}
                  {rec.mw_remark && (
                    <div>
                      <span className="font-bold">MW Remark:</span> {rec.mw_remark}
                    </div>
                  )}
                  {rec.ip_mw_remark && (
                    <div>
                      <span className="font-bold">IP / MW Remark:</span>{" "}
                      {rec.ip_mw_remark}
                    </div>
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                {onViewInTopology ? (
                  <button
                    type="button"
                    onClick={() =>
                      onViewInTopology(
                        isMultiRoute ? { linkQuery: linkId } : { svlan: svlanKey }
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100"
                  >
                    <Network className="h-3.5 w-3.5" />
                    {isMultiRoute
                      ? `View All ${routeCount} Routes in Topology`
                      : `View POP-to-POP Topology`}
                  </button>
                ) : (
                  <span />
                )}

                {siteA && siteA !== "Site A" && (
                  <Link
                    to={`${basePath}/site-issue-check?site_id=${encodeURIComponent(
                      siteA
                    )}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-sky-700"
                  >
                    <SearchCheck className="h-3.5 w-3.5" />
                    Check {siteA} Issues
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
