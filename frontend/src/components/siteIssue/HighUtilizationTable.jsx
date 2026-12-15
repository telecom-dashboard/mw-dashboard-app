export const HIGH_UTIL_COLUMNS = [
  { key: "link_id", label: "LinkID" },
  { key: "link_ba", label: "LinkB-A" },
  { key: "tx_zone", label: "TX Zone" },
  { key: "vendor", label: "Vendor" },
  { key: "capacity", label: "Capacity" },
  { key: "bandwidth", label: "BanDZidth" },
  { key: "identified_week", label: "Identified Week" },
  { key: "capacity_of_link", label: "Capacity of the link" },
  { key: "throughput_mbps", label: "Throughput Mbps" },
  { key: "planning_capacity", label: "Planning Capacity" },
  { key: "utilization_status", label: "Utilization Status" },
  { key: "planning_utilization", label: "Planning Utilization" },
  { key: "case_close_week_no", label: "Case Close Week No." },
  { key: "mw_project_planning", label: "MW Project/Planning" },
  { key: "mw_solution_final", label: "MW Solution (Final)" },
  { key: "mw_reroute_link_id", label: "MW Reroute Link ID" },
  { key: "mw_solution_temporary", label: "MW Solution (Temporary)" },
  { key: "issue_type", label: "Issue Type" },
  { key: "issue_closed_date", label: "Issue Closed Date." },
  { key: "wo_no", label: "WO No." },
];

function getUtilStatusBadge(status) {
  if (!status) return "bg-slate-100 text-slate-600";
  const s = status.toLowerCase();
  if (s.includes(">90")) return "bg-rose-100 text-rose-800";
  if (s.includes("80-90")) return "bg-amber-100 text-amber-800";
  if (s.includes("70-80")) return "bg-yellow-100 text-yellow-800";
  if (s.includes("monitoring")) return "bg-sky-100 text-sky-800";
  return "bg-slate-100 text-slate-700";
}

export default function HighUtilizationTable({
  records = [],
  emptyMessage = "No high utilization records found.",
}) {
  if (!records.length) {
    return <p className="text-sm text-slate-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-max divide-y divide-slate-200 text-left text-xs">
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            {HIGH_UTIL_COLUMNS.map((col, idx) => (
              <th
                key={col.key}
                className={`whitespace-nowrap px-3 py-2.5 font-semibold ${
                  idx === 0
                    ? "sticky left-0 z-10 bg-slate-50 shadow-[1px_0_0_0_#e2e8f0]"
                    : ""
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {records.map((row) => {
            const rowBg = row.has_reported_issue
              ? "bg-rose-50/40"
              : row.is_high_utilization
              ? "bg-amber-50/30"
              : "bg-white";

            return (
              <tr key={row.id} className={rowBg}>
                {HIGH_UTIL_COLUMNS.map((col, idx) => {
                  const val = row[col.key];
                  const display = val !== null && val !== undefined && val !== "" ? val : "-";

                  if (col.key === "link_id") {
                    return (
                      <td
                        key={col.key}
                        className={`sticky left-0 z-10 whitespace-nowrap px-3 py-2.5 font-semibold text-slate-900 shadow-[1px_0_0_0_#e2e8f0] ${
                          row.has_reported_issue
                            ? "bg-rose-50"
                            : row.is_high_utilization
                            ? "bg-amber-50"
                            : "bg-white"
                        }`}
                      >
                        {display}
                      </td>
                    );
                  }

                  if (col.key === "utilization_status" && display !== "-") {
                    return (
                      <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${getUtilStatusBadge(
                            display
                          )}`}
                        >
                          {display}
                        </span>
                      </td>
                    );
                  }

                  if (col.key === "issue_type" && display !== "-") {
                    const isNoIssue = String(display).trim().toLowerCase() === "no issue";
                    return (
                      <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${
                            isNoIssue
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {display}
                        </span>
                      </td>
                    );
                  }

                  return (
                    <td
                      key={col.key}
                      className="whitespace-nowrap px-3 py-2.5 text-slate-700"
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
