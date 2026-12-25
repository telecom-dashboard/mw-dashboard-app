function formatNumber(val, digits = 2) {
  if (val === null || val === undefined || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toFixed(digits);
}

function formatPct(val) {
  if (val === null || val === undefined || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `${num.toFixed(1)}%`;
}

function getUsageBadge(row) {
  const pct = row.max_week_pct ?? row.max4_avg_pct;
  if (row.is_high_utilization) {
    if (pct !== null && pct !== undefined && Number(pct) >= 90) {
      return {
        label: "Over (>=90%)",
        cls: "bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300",
      };
    }
    return {
      label: "Over (>=70%)",
      cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300",
    };
  }
  return {
    label: "Under (<70%)",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300",
  };
}

export default function WeeklyUtilizationTable({
  records = [],
  emptyMessage = "No matching records found in MW Weekly Utilization Report.",
}) {
  if (!records || records.length === 0) {
    return <p className="text-sm text-slate-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-[1650px] divide-y divide-slate-200 text-left text-xs">
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Usage Flag</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Link Name (A-B)</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Site A / Site B</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Zone / Township</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">TX Vendor</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Link Type</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Status</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Actual Cap (Mbps)</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Planned Cap (Mbps)</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Max of Week</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Max 4 Avg</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">PBA Site ID</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Issue Type</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Actual Status</th>
            <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Remark</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
          {records.map((row) => {
            const badge = getUsageBadge(row);
            const rowHighlight = row.has_reported_issue
              ? "bg-rose-50/40 dark:bg-rose-950/30"
              : row.is_high_utilization
              ? "bg-amber-50/40 dark:bg-amber-950/25"
              : "bg-white dark:bg-slate-900";

            return (
              <tr key={row.id} className={rowHighlight}>
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top font-semibold text-slate-900">
                  <div>{row.link_name_ab || "-"}</div>
                  {row.link_name_ba && (
                    <div className="text-[11px] font-normal text-slate-500">
                      {row.link_name_ba}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  <div>{row.site_a || "-"}</div>
                  <div className="text-[11px] text-slate-500">{row.site_b || "-"}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  <div>{row.zone || row.state_province || "-"}</div>
                  <div className="text-[11px] text-slate-500">{row.township || "-"}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  <div>{row.tx_vendor || "-"}</div>
                  {row.idu_type_model && (
                    <div className="text-[11px] text-slate-500">{row.idu_type_model}</div>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  <div>{row.link_type || "-"}</div>
                  {row.channel_width && (
                    <div className="text-[11px] text-slate-500">{row.channel_width}</div>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  {row.status || "-"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top font-medium text-slate-900">
                  {formatNumber(row.max_actual_capacity_mbps, 1)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  {formatNumber(row.max_planned_capacity_mbps, 1)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  <div className="font-semibold text-slate-900">
                    {formatPct(row.max_week_pct)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatNumber(row.max_week_mbps, 2)} Mbps
                    {row.max_week_category ? ` (${row.max_week_category})` : ""}
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  <div className="font-medium text-slate-800">
                    {formatPct(row.max4_avg_pct)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatNumber(row.max4_avg_mbps, 2)} Mbps
                    {row.max4_avg_category ? ` (${row.max4_avg_category})` : ""}
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  {row.pba_site_id || "-"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  {row.issue_type ? (
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                        row.has_reported_issue
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {row.issue_type}
                    </span>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 align-top text-slate-700">
                  {row.actual_status || "-"}
                </td>
                <td className="max-w-xs px-3 py-2 align-top text-slate-700">
                  {row.report_remark || row.remarks || "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
