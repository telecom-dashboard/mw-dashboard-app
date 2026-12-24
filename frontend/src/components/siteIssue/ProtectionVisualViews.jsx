import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitFork,
  Layers,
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

function getIsisBadgeClass(status) {
  const s = (status || "").trim().toLowerCase();
  if (s === "up") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (s.includes("down")) return "bg-rose-100 text-rose-800 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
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
  svlanHopCounts = {},
  basePath = "/client",
  highlightQuery = "",
  onSelectSvlan,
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
        const isIssue = !!rec.is_active_issue;
        const svlanKey = (rec.svlan || "").trim();
        const totalHops = svlanKey ? svlanHopCounts[svlanKey] || 1 : 0;
        const hasRemarks = Boolean(rec.rca || rec.mw_remark || rec.ip_mw_remark);

        const siteAHighlight = matchesHighlight(siteA, highlightQuery);
        const siteBHighlight = matchesHighlight(siteB, highlightQuery);

        return (
          <article
            key={rec.id}
            className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition hover:shadow-md ${
              isIssue
                ? "border-rose-300 ring-1 ring-rose-100"
                : "border-slate-200 hover:border-sky-300"
            }`}
          >
            {/* Card Header: Link ID + Status Badges */}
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
                  {rec.unique_link_id && rec.unique_link_id !== linkId && (
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                      {rec.unique_link_id}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                  {svlanKey && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-100/80 px-2 py-0.5 font-semibold text-sky-900">
                      <Layers className="h-3 w-3" />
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

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${mwMeta.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${mwMeta.dot}`} />
                  MW: {mwMeta.label}
                </span>
                {rec.isis_protocol_status && (
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getIsisBadgeClass(
                      rec.isis_protocol_status
                    )}`}
                  >
                    ISIS: {rec.isis_protocol_status}
                  </span>
                )}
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
                {svlanKey && onSelectSvlan ? (
                  <button
                    type="button"
                    onClick={() => onSelectSvlan(svlanKey)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    View Full SVLAN {svlanKey} Path ({totalHops}{" "}
                    {totalHops === 1 ? "hop" : "hops"})
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    SVLAN not specified
                  </span>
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

export function ProtectionSvlanPathView({
  records = [],
  basePath = "/client",
  highlightQuery = "",
  emptyMessage = "No matching protection SVLAN paths found.",
}) {
  if (!records.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  const groupMap = new Map();
  for (const rec of records) {
    const svlanKey = (rec.svlan || "Unassigned").trim();
    const popKey = (rec.pop_to_pop_paths || "").trim();
    const compositeKey = `${svlanKey}::${popKey}`;
    if (!groupMap.has(compositeKey)) {
      groupMap.set(compositeKey, {
        key: compositeKey,
        svlan: svlanKey,
        popToPop: popKey || "-",
        minCapacity: rec.min_capacity_on_mw_paths || "-",
        hops: [],
        issueCount: 0,
      });
    }
    const group = groupMap.get(compositeKey);
    group.hops.push(rec);
    if (rec.is_active_issue) group.issueCount += 1;
    if (group.minCapacity === "-" && rec.min_capacity_on_mw_paths) {
      group.minCapacity = rec.min_capacity_on_mw_paths;
    }
  }

  const groups = Array.from(groupMap.values()).sort(
    (a, b) => b.issueCount - a.issueCount || a.svlan.localeCompare(b.svlan)
  );

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const hasIssue = group.issueCount > 0;
        return (
          <div
            key={group.key}
            className={`overflow-hidden rounded-2xl border bg-white shadow-xs ${
              hasIssue ? "border-rose-300" : "border-slate-200"
            }`}
          >
            {/* Path Header */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
                hasIssue
                  ? "border-rose-100 bg-rose-50/70"
                  : "border-slate-100 bg-slate-50/70"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white">
                  <Layers className="h-3.5 w-3.5" />
                  SVLAN {group.svlan}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {group.popToPop}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                  {group.hops.length}{" "}
                  {group.hops.length === 1 ? "Hop" : "Hops"}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                  Min Cap: <strong>{group.minCapacity}</strong>
                </span>
              </div>

              <div>
                {hasIssue ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {group.issueCount} Hop{group.issueCount > 1 ? "s" : ""} Issue
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All Hops Working
                  </span>
                )}
              </div>
            </div>

            {/* Visual End-to-End Hop Chain */}
            <div className="divide-y divide-slate-100 p-4">
              {group.hops.map((hop, idx) => {
                const { siteA, siteB, linkId } = parseLinkEndpoints(hop);
                const mwMeta = getMwStatusMeta(hop.mw_link_status);
                const isMatch =
                  matchesHighlight(linkId, highlightQuery) ||
                  matchesHighlight(hop.unique_link_id, highlightQuery);

                return (
                  <div
                    key={hop.id}
                    className={`flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between ${
                      isMatch ? "rounded-xl bg-sky-50/70 px-3" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${
                          hop.is_active_issue ? "bg-rose-500" : "bg-emerald-500"
                        }`}
                      >
                        {idx + 1}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {linkId}
                          </span>
                          {siteA && siteB && (
                            <span className="hidden items-center gap-1 text-[11px] text-slate-500 sm:inline-flex">
                              <span>{siteA}</span>
                              <ArrowRight className="h-3 w-3" />
                              <span>{siteB}</span>
                            </span>
                          )}
                          {hop.mw_vendor && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {hop.mw_vendor}
                            </span>
                          )}
                          {hop.config && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {hop.config}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          <span>
                            Cap:{" "}
                            <strong className="text-slate-700">
                              {hop.report_capacity || "-"} /{" "}
                              {hop.plan_capacity || "-"}
                            </strong>
                          </span>
                          {hop.point_to_point_peering && (
                            <span>Peering: {hop.point_to_point_peering}</span>
                          )}
                          {hop.owner && <span>Owner: {hop.owner}</span>}
                          {hop.rca && (
                            <span className="font-medium text-rose-700">
                              RCA: {hop.rca}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-9 md:pl-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${mwMeta.badge}`}
                      >
                        MW: {mwMeta.label}
                      </span>
                      {hop.isis_protocol_status && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getIsisBadgeClass(
                            hop.isis_protocol_status
                          )}`}
                        >
                          ISIS: {hop.isis_protocol_status}
                        </span>
                      )}
                      {siteA && siteA !== "Site A" && (
                        <Link
                          to={`${basePath}/site-issue-check?site_id=${encodeURIComponent(
                            siteA
                          )}`}
                          className="ml-1 text-[11px] font-semibold text-sky-700 hover:underline"
                        >
                          Check
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
