import { useMemo } from "react";
import { ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react";

function splitEndpoints(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/\s*[-–—>]+\s*/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

function getHopStatus(rec) {
  const s = (rec.mw_link_status || "").trim().toLowerCase();
  if (!s || s === "working") return "working";
  if (s.includes("partial")) return "partial";
  return "issue";
}

/**
 * Builds an ordered site chain from a route's MW Link(A-B) hops, e.g.:
 * MWW3128 → MAW2175 → MAW2178 → MAW2177 → MAW2438 → MAW2179 → MAW2116
 */
function buildRouteChain(hops, popPath) {
  const popEnds = splitEndpoints(popPath);
  const popSet = new Set(popEnds);

  const rawEdges = hops.map((rec) => {
    const pair = splitEndpoints(rec.mw_link_ab || rec.unique_link_id);
    return {
      a: pair[0] || (rec.mw_link_ab || rec.unique_link_id || "?").trim().toUpperCase(),
      b: pair[1] || null,
      status: getHopStatus(rec),
      linkLabel: (rec.mw_link_ab || rec.unique_link_id || "").trim().toUpperCase(),
    };
  });

  // Build ordered node list with edge status between consecutive nodes
  // If hops are chained A-B, B-C, C-D -> nodes: [A, B, C, D], edges: [st(A-B), st(B-C), st(C-D)]
  // Also handles reversed consecutive hops (e.g., B-A followed by B-C) gracefully.
  const segments = [];
  let currentNodes = [];
  let currentEdgeStatuses = [];

  for (let i = 0; i < rawEdges.length; i += 1) {
    const { a, b, status, linkLabel } = rawEdges[i];
    if (!b) {
      if (currentNodes.length > 0) {
        segments.push({ nodes: currentNodes, edgeStatuses: currentEdgeStatuses });
        currentNodes = [];
        currentEdgeStatuses = [];
      }
      segments.push({ nodes: [linkLabel], edgeStatuses: [] });
      continue;
    }

    if (currentNodes.length === 0) {
      // Orient first hop toward popEnds[0] if possible
      if (popEnds[0] && b === popEnds[0] && a !== popEnds[0]) {
        currentNodes = [b, a];
      } else {
        currentNodes = [a, b];
      }
      currentEdgeStatuses = [status];
    } else {
      const last = currentNodes[currentNodes.length - 1];
      if (a === last) {
        currentNodes.push(b);
        currentEdgeStatuses.push(status);
      } else if (b === last) {
        currentNodes.push(a);
        currentEdgeStatuses.push(status);
      } else if (currentNodes.length === 2 && a === currentNodes[0]) {
        // First hop was reversed relative to second hop; flip first hop
        currentNodes = [currentNodes[1], currentNodes[0], b];
        currentEdgeStatuses.push(status);
      } else if (currentNodes.length === 2 && b === currentNodes[0]) {
        currentNodes = [currentNodes[1], currentNodes[0], a];
        currentEdgeStatuses.push(status);
      } else {
        // Disconnected hop segment
        segments.push({ nodes: currentNodes, edgeStatuses: currentEdgeStatuses });
        currentNodes = [a, b];
        currentEdgeStatuses = [status];
      }
    }
  }

  if (currentNodes.length > 0) {
    segments.push({ nodes: currentNodes, edgeStatuses: currentEdgeStatuses });
  }

  return { segments, popSet };
}

export default function ProtectionRouteSummaryTable({
  topologyRecords = [],
  selectedSvlan = "",
  highlightQuery = "",
  onSelectSvlan,
}) {
  const routes = useMemo(() => {
    const grouped = new Map();
    for (const rec of topologyRecords) {
      const svlan = (rec.svlan || "-").trim();
      const pop = (rec.pop_to_pop_paths || "-").trim();
      const key = `${svlan}::${pop}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          svlan,
          popPath: pop,
          hops: [],
          issueCount: 0,
        });
      }
      const entry = grouped.get(key);
      entry.hops.push(rec);
      if (getHopStatus(rec) !== "working") {
        entry.issueCount += 1;
      }
    }

    return Array.from(grouped.values()).map((entry) => {
      const { segments, popSet } = buildRouteChain(entry.hops, entry.popPath);
      return {
        ...entry,
        segments,
        popSet,
      };
    });
  }, [topologyRecords]);

  if (!routes.length) return null;

  const qUpper = (highlightQuery || "").trim().toUpperCase();

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
            POP-to-POP Route Hop Summary
          </h3>
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-500/35">
            {routes.length} {routes.length === 1 ? "route" : "routes"}
          </span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Click any route row to isolate it in the topology below
        </span>
      </div>

      <div className="max-h-72 overflow-auto">
        <table className="w-full min-w-[720px] divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
            <tr className="divide-x divide-slate-200 dark:divide-slate-800">
              <th className="w-24 whitespace-nowrap px-3 py-2 font-bold">
                SVLAN
              </th>
              <th className="w-48 whitespace-nowrap px-3 py-2 font-bold">
                POP to POP Paths
              </th>
              <th className="px-3 py-2 font-bold">Hops (MW Link A-B)</th>
              <th className="w-28 whitespace-nowrap px-3 py-2 text-center font-bold">
                Hops / Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
            {routes.map((route) => {
              const isSelected =
                Boolean(selectedSvlan) &&
                route.svlan.toLowerCase() === selectedSvlan.trim().toLowerCase();

              return (
                <tr
                  key={route.key}
                  onClick={() => {
                    if (!onSelectSvlan || route.svlan === "-") return;
                    onSelectSvlan(isSelected ? "" : route.svlan);
                  }}
                  className={`cursor-pointer divide-x divide-slate-200 transition dark:divide-slate-800/80 ${
                    isSelected
                      ? "bg-sky-50/90 ring-1 ring-inset ring-sky-300 dark:bg-cyan-500/15 dark:ring-cyan-500/40"
                      : route.issueCount > 0
                        ? "bg-rose-50/30 hover:bg-rose-50/70 dark:bg-rose-500/[0.08] dark:hover:bg-rose-500/[0.14]"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/45"
                  }`}
                >
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 ${
                        isSelected
                          ? "bg-sky-600 text-white dark:bg-cyan-500 dark:text-slate-950"
                          : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-cyan-300"
                      }`}
                    >
                      {route.svlan}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-indigo-950 dark:text-slate-100">
                    {route.popPath}
                  </td>

                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-y-1.5">
                      {route.segments.map((seg, segIdx) => (
                        <div
                          key={segIdx}
                          className="inline-flex flex-wrap items-center gap-1"
                        >
                          {segIdx > 0 && (
                            <span className="mx-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                              |
                            </span>
                          )}
                          {seg.nodes.map((nodeId, idx) => {
                            const isPop = route.popSet.has(nodeId);
                            const isMatch =
                              Boolean(qUpper) && nodeId.includes(qUpper);
                            const edgeStatus =
                              idx < seg.edgeStatuses.length
                                ? seg.edgeStatuses[idx]
                                : null;

                            return (
                              <span
                                key={`${segIdx}-${idx}-${nodeId}`}
                                className="inline-flex items-center gap-1"
                              >
                                <span
                                  className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                    isMatch
                                      ? "bg-violet-600 text-white ring-2 ring-violet-300 shadow-xs dark:bg-violet-500 dark:ring-violet-400"
                                      : isPop
                                        ? "bg-indigo-900 text-white dark:bg-indigo-600"
                                        : "border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                  }`}
                                >
                                  {nodeId}
                                </span>
                                {edgeStatus && (
                                  <ArrowRight
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      edgeStatus === "issue"
                                        ? "text-rose-600 dark:text-rose-400"
                                        : edgeStatus === "partial"
                                          ? "text-amber-500 dark:text-amber-400"
                                          : "text-emerald-600 dark:text-emerald-400"
                                    }`}
                                  />
                                )}
                              </span>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5 text-center">
                    <div className="inline-flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        {route.hops.length}{" "}
                        {route.hops.length === 1 ? "hop" : "hops"}
                      </span>
                      {route.issueCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-1 dark:ring-rose-500/35">
                          <ShieldAlert className="h-3 w-3" />
                          {route.issueCount} Issue
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/35">
                          <CheckCircle2 className="h-3 w-3" />
                          Working
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
