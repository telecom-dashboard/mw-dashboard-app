export const RSL_COLUMNS = [
  { key: "week", label: "WK" },
  { key: "region", label: "Region" },
  { key: "link_id", label: "Link ID" },
  { key: "capacity", label: "Capacity" },
  { key: "vendor", label: "Vendor" },
  { key: "planned_tx_power", label: "Planned Tx Power" },
  { key: "planned_rsl", label: "Planned RSL" },
  { key: "max_actual_rsl", label: "3 days Max Actual RSL" },
  { key: "rsl_difference", label: "RSL difference" },
  { key: "impact_site", label: "Impact Site" },
  { key: "priority", label: "Priority" },
  { key: "status", label: "Status" },
  { key: "closed_date", label: "Closed Date" },
  { key: "wo_number", label: "WO Number" },
  { key: "bo_remarks", label: "BO Remarks" },
  { key: "field_remarks", label: "Field Remarks" },
  { key: "field_action_remarks", label: "Field Action Taken & Remarks" },
  { key: "escalated_date", label: "Escalated Date" },
  { key: "aging_day", label: "Aging Day" },
];

export default function RslTrackerTable({
  records = [],
  emptyMessage = "No active RSL issues in MW RSL Tracker.",
}) {
  if (!records.length) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="min-w-max divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
        <thead className="bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
          <tr>
            {RSL_COLUMNS.map((col) => (
              <th
                key={col.key}
                className="whitespace-nowrap px-3 py-2.5 font-semibold"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
          {records.map((row) => (
            <tr
              key={row.id}
              className={`transition-colors ${
                row.is_active_issue
                  ? "bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-500/[0.08] dark:hover:bg-rose-500/[0.14]"
                  : "bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/45"
              }`}
            >
              {RSL_COLUMNS.map((col) => {
                const val = row[col.key];
                const display =
                  val !== null && val !== undefined && val !== "" ? val : "-";

                if (col.key === "link_id") {
                  return (
                    <td
                      key={col.key}
                      className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-900 dark:text-white"
                    >
                      {display}
                    </td>
                  );
                }

                if (col.key === "status") {
                  return (
                    <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${
                          row.is_active_issue
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-1 dark:ring-rose-500/35"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {display}
                      </span>
                    </td>
                  );
                }

                if (
                  col.key === "bo_remarks" ||
                  col.key === "field_remarks" ||
                  col.key === "field_action_remarks"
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
