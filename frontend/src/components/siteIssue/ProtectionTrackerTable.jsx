export const PROTECTION_COLUMNS = [
  { key: "svlan", label: "SVLAN" },
  { key: "pop_to_pop_paths", label: "POP to POP Paths" },
  { key: "point_to_point_peering", label: "Point to Point Peering" },
  { key: "mw_link_ab", label: "MW Link(A-B)" },
  { key: "unique_link_id", label: "Unique Link ID" },
  { key: "mw_vendor", label: "MW Vendor" },
  { key: "config", label: "Config" },
  { key: "plan_capacity", label: "Plan Capacity" },
  { key: "report_capacity", label: "Report Capacity" },
  { key: "min_capacity_on_mw_paths", label: "Min Capacity On MW Paths" },
  { key: "mw_link_status", label: "MW Link Status" },
  { key: "owner", label: "Owner" },
  { key: "rca", label: "RCA" },
  { key: "isis_protocol_status", label: "ISIS Protocol Status (IP Team Update)" },
  { key: "mw_remark", label: "MW Remark" },
  { key: "ip_mw_remark", label: "IP / MW Remark" },
];

function getMwStatusBadge(status) {
  if (!status)
    return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  const s = status.trim().toLowerCase();
  if (s === "working")
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/35";
  if (s.includes("partial"))
    return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-1 dark:ring-amber-500/35";
  if (s.includes("down"))
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-1 dark:ring-rose-500/35";
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
}

function getIsisBadge(status) {
  if (!status)
    return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  const s = status.trim().toLowerCase();
  if (s === "up")
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/35";
  if (s === "down")
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-1 dark:ring-rose-500/35";
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
}

export default function ProtectionTrackerTable({
  records = [],
  emptyMessage = "No matching protection path records found.",
}) {
  if (!records.length) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {emptyMessage}
      </p>
    );
  }

  // Compute Excel-style rowSpan merging for consecutive identical SVLAN blocks
  const svlanSpanMap = new Map();
  let runStart = 0;
  while (runStart < records.length) {
    const val = (records[runStart].svlan || "").trim();
    if (!val) {
      svlanSpanMap.set(runStart, 1);
      runStart += 1;
      continue;
    }
    let runEnd = runStart + 1;
    while (
      runEnd < records.length &&
      (records[runEnd].svlan || "").trim() === val
    ) {
      runEnd += 1;
    }
    svlanSpanMap.set(runStart, runEnd - runStart);
    for (let k = runStart + 1; k < runEnd; k += 1) {
      svlanSpanMap.set(k, 0);
    }
    runStart = runEnd;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-800">
      <table className="min-w-max divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
        <thead className="bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-300">
          <tr className="divide-x divide-slate-200 dark:divide-slate-800">
            {PROTECTION_COLUMNS.map((col, idx) => (
              <th
                key={col.key}
                className={`whitespace-nowrap px-3 py-2.5 font-bold ${
                  idx === 0
                    ? "sticky left-0 z-10 bg-sky-100 text-center text-sky-950 shadow-[1px_0_0_0_#cbd5e1] dark:bg-slate-950 dark:text-cyan-300 dark:shadow-[1px_0_0_0_#1e293b]"
                    : ""
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
          {records.map((row, rowIdx) => {
            const svlanSpan = svlanSpanMap.get(rowIdx) ?? 1;
            return (
              <tr
                key={row.id}
                className={`divide-x divide-slate-200 transition-colors hover:bg-sky-50/40 dark:divide-slate-800/80 dark:hover:bg-slate-800/45 ${
                  row.is_active_issue
                    ? "bg-rose-50/40 dark:bg-rose-500/[0.08]"
                    : "bg-white dark:bg-slate-900"
                }`}
              >
                {PROTECTION_COLUMNS.map((col, idx) => {
                  const val = row[col.key];
                  const display =
                    val !== null && val !== undefined && val !== "" ? val : "-";

                  if (idx === 0) {
                    if (svlanSpan === 0) return null;
                    return (
                      <td
                        key={col.key}
                        rowSpan={svlanSpan}
                        className="sticky left-0 z-10 whitespace-nowrap bg-emerald-50/80 px-3 py-2.5 text-center align-middle font-mono font-bold text-slate-900 shadow-[1px_0_0_0_#cbd5e1] dark:bg-slate-950 dark:text-cyan-300 dark:shadow-[1px_0_0_0_#1e293b]"
                      >
                        {display}
                      </td>
                    );
                  }

                  if (col.key === "mw_link_status" && display !== "-") {
                    return (
                      <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${getMwStatusBadge(
                            display
                          )}`}
                        >
                          {display}
                        </span>
                      </td>
                    );
                  }

                  if (col.key === "isis_protocol_status" && display !== "-") {
                    return (
                      <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${getIsisBadge(
                            display
                          )}`}
                        >
                          {display}
                        </span>
                      </td>
                    );
                  }

                  if (
                    col.key === "rca" ||
                    col.key === "mw_remark" ||
                    col.key === "ip_mw_remark"
                  ) {
                    return (
                      <td
                        key={col.key}
                        className="max-w-xs whitespace-normal px-3 py-2.5 text-slate-700 dark:text-slate-200"
                      >
                        {display}
                      </td>
                    );
                  }

                  return (
                    <td
                      key={col.key}
                      className="whitespace-nowrap px-3 py-2.5 text-slate-700 dark:text-slate-200"
                    >
                      {display}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
