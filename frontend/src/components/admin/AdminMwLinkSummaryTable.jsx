import { RadioTower } from "lucide-react";

import StandardDataTable from "../common/StandardDataTable";
import { mwLinkSummaryColumns } from "../../constants/mwLinkSummaryColumns";

function AdminMwLinkSummaryTable({
  rows = [],
  selectedIds = [],
  onToggleSelectRow,
  onToggleSelectAll,
  sortConfig,
  onSort,
}) {
  const getCellValue = (row, key) => {
    const value = row?.[key];

    if (key === "vendor") {
      const upper = String(value || "").trim().toUpperCase();
      const vendorClass =
        upper === "NEC"
          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
          : upper === "ZTE"
          ? "border border-sky-200 bg-sky-50 text-sky-700"
          : upper === "ALU"
          ? "border border-amber-200 bg-amber-50 text-amber-700"
          : upper === "SIAE"
          ? "border border-rose-200 bg-rose-50 text-rose-700"
          : "border border-slate-200 bg-slate-50 text-slate-700";

      return (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${vendorClass}`}
        >
          {value || "-"}
        </span>
      );
    }

    if (key === "status") {
      const lower = String(value || "").toLowerCase();
      const statusClass = lower.includes("dismantle")
        ? "border border-red-200 bg-red-50 text-red-700"
        : lower.includes("protection")
        ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
        : lower.includes("with traffic")
        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
        : lower.includes("without traffic") || lower.includes("confirm")
        ? "border border-amber-200 bg-amber-50 text-amber-700"
        : "border border-slate-200 bg-slate-50 text-slate-700";

      return (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass}`}
        >
          {value || "-"}
        </span>
      );
    }

    if (key === "media_type") {
      const lower = String(value || "").toLowerCase();
      const mediaClass = lower.includes("fiber")
        ? "border border-violet-200 bg-violet-50 text-violet-700"
        : lower.includes("pop")
        ? "border border-blue-200 bg-blue-50 text-blue-700"
        : "border border-slate-200 bg-slate-50 text-slate-700";

      return (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${mediaClass}`}
        >
          {value || "-"}
        </span>
      );
    }

    if (key === "capacity" || key === "frequency_mhz") {
      return (
        <span className="inline-flex rounded-full border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
          {value || "-"}
        </span>
      );
    }

    if (key === "link_id") {
      return <span className="font-semibold text-slate-900">{value || "-"}</span>;
    }

    return value === null || value === undefined || value === "" ? "-" : String(value);
  };

  return (
    <StandardDataTable
      columns={mwLinkSummaryColumns}
      rows={rows}
      selectedIds={selectedIds}
      onToggleSelectRow={onToggleSelectRow}
      onToggleSelectAll={onToggleSelectAll}
      sortConfig={sortConfig}
      onSort={onSort}
      renderCell={getCellValue}
      emptyTitle="No link summary records found"
      emptyDescription="Try adjusting search or status filter, import MW Level report Excel, or create a new record."
      emptyIcon={RadioTower}
    />
  );
}

export default AdminMwLinkSummaryTable;
