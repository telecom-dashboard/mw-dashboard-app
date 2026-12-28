import { RadioTower } from "lucide-react";

import StandardDataTable from "../common/StandardDataTable";
import { mwTotalLinkColumns } from "../../constants/mwTotalLinkColumns";

function AdminMwTotalLinkTable({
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

    if (key === "link_type") {
      return (
        <span className="inline-flex rounded-full border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
          {value || "-"}
        </span>
      );
    }

    if (key === "sitea_ip") {
      return (
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700">
          {value || "-"}
        </span>
      );
    }

    if (key === "link_id") {
      return <span className="font-semibold text-slate-900">{value || "-"}</span>;
    }

    if (key === "duplicate_check") {
      const isDup = value && String(value).trim() !== "1";
      return (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            isDup
              ? "border border-amber-200 bg-amber-50 text-amber-700"
              : "border border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {value || "-"}
        </span>
      );
    }

    if (key === "protocol") {
      const proto = String(value || "").trim().toLowerCase();
      const protoClass =
        proto === "https"
          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border border-cyan-200 bg-cyan-50 text-cyan-700";
      return (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold lowercase ${protoClass}`}
        >
          {proto || "-"}
        </span>
      );
    }

    return value === null || value === undefined || value === "" ? "-" : String(value);
  };

  return (
    <StandardDataTable
      columns={mwTotalLinkColumns}
      rows={rows}
      selectedIds={selectedIds}
      onToggleSelectRow={onToggleSelectRow}
      onToggleSelectAll={onToggleSelectAll}
      sortConfig={sortConfig}
      onSort={onSort}
      renderCell={getCellValue}
      emptyTitle="No MW total link records found"
      emptyDescription="Try adjusting search or filter, import Excel, or create a new record."
      emptyIcon={RadioTower}
    />
  );
}

export default AdminMwTotalLinkTable;
