import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  RadioTower,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  bulkDeleteMwLinkSummaries,
  createMwLinkSummary,
  deleteAllMwLinkSummaries,
  deleteMwLinkSummary,
  downloadMwLinkSummaryTemplateExcel,
  exportMwLinkSummariesExcel,
  exportSelectedMwLinkSummariesExcel,
  getMwLinkSummaries,
  getMwLinkSummaryStats,
  importMwLinkSummariesExcel,
  updateMwLinkSummary,
} from "../../api/mwLinkSummaryApi";
import { mwLinkSummaryColumns } from "../../constants/mwLinkSummaryColumns";
import AdminMwLinkSummaryForm from "../../components/admin/AdminMwLinkSummaryForm";
import AdminMwLinkSummaryTable from "../../components/admin/AdminMwLinkSummaryTable";

function AdminMwLinkSummaryPage() {
  const [rows, setRows] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [vendorFilter, setVendorFilter] = useState("All");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [viewingRow, setViewingRow] = useState(null);

  const [summary, setSummary] = useState({
    total_links: 0,
    active_traffic_links: 0,
    protection_links: 0,
    dismantled_links: 0,
    status_counts: {},
    vendor_counts: {},
    media_counts: {},
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [messageLog, setMessageLog] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [sortConfig, setSortConfig] = useState({
    key: "link_id",
    direction: "asc",
  });

  const toastTimer = useRef(null);
  const fileInputRef = useRef(null);

  const smallBtnClass =
    "inline-flex h-8 items-center justify-center gap-1 rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap transition";
  const inputClass =
    "h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none transition focus:border-sky-500";
  const modalBtnClass =
    "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50";

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const addMessageLog = (message, type = "info") => {
    setMessageLog((prev) => [
      {
        id: Date.now() + Math.random(),
        message,
        type,
        time: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 19),
    ]);
  };

  const buildQueryParams = (
    pageValue = page,
    pageSizeValue = pageSize,
    searchValue = search,
    statusValue = statusFilter,
    vendorValue = vendorFilter,
    sortValue = sortConfig
  ) => {
    const params = {
      page: pageValue,
      page_size: pageSizeValue,
      sort_by: sortValue.key,
      sort_dir: sortValue.direction,
    };

    if (searchValue.trim()) {
      params.search = searchValue.trim();
    }

    if (statusValue && statusValue !== "All") {
      params.status = statusValue;
    }

    if (vendorValue && vendorValue !== "All") {
      params.vendor = vendorValue;
    }

    return params;
  };

  const fetchSummary = async () => {
    try {
      const data = await getMwLinkSummaryStats();
      setSummary({
        total_links: data?.total_links ?? 0,
        active_traffic_links: data?.active_traffic_links ?? 0,
        protection_links: data?.protection_links ?? 0,
        dismantled_links: data?.dismantled_links ?? 0,
        status_counts: data?.status_counts ?? {},
        vendor_counts: data?.vendor_counts ?? {},
        media_counts: data?.media_counts ?? {},
      });
    } catch {
      // non-blocking
    }
  };

  const fetchRows = async (
    pageValue = page,
    pageSizeValue = pageSize,
    searchValue = search,
    statusValue = statusFilter,
    vendorValue = vendorFilter,
    sortValue = sortConfig
  ) => {
    try {
      setLoading(true);
      setError("");

      const data = await getMwLinkSummaries(
        buildQueryParams(
          pageValue,
          pageSizeValue,
          searchValue,
          statusValue,
          vendorValue,
          sortValue
        )
      );

      setRows(Array.isArray(data?.items) ? data.items : []);
      setTotal(data?.total ?? 0);
      setTotalPages(data?.total_pages ?? 0);
      setSelectedIds([]);
    } catch (err) {
      const message =
        err?.response?.data?.detail || "Failed to load link summary records";
      setError(message);
      addMessageLog(message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, [page, pageSize, search, statusFilter, vendorFilter, sortConfig]);

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const refreshAll = async ({
    pageValue = page,
    pageSizeValue = pageSize,
    searchValue = search,
    statusValue = statusFilter,
    vendorValue = vendorFilter,
    sortValue = sortConfig,
  } = {}) => {
    await Promise.all([
      fetchRows(
        pageValue,
        pageSizeValue,
        searchValue,
        statusValue,
        vendorValue,
        sortValue
      ),
      fetchSummary(),
    ]);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const handleCreate = async (payload) => {
    try {
      setSaving(true);
      setError("");
      await createMwLinkSummary(payload);
      setShowCreateForm(false);
      await refreshAll();
      showToast("Link summary record created successfully");
      addMessageLog("Link summary record created successfully", "success");
    } catch (err) {
      const message =
        err?.response?.data?.detail || "Failed to create link summary record";
      setError(message);
      showToast(message, "error");
      addMessageLog(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (payload) => {
    try {
      setSaving(true);
      setError("");
      await updateMwLinkSummary(editingRow.id, payload);
      setEditingRow(null);
      await refreshAll();
      showToast("Link summary record updated successfully");
      addMessageLog("Link summary record updated successfully", "success");
    } catch (err) {
      const message =
        err?.response?.data?.detail || "Failed to update link summary record";
      setError(message);
      showToast(message, "error");
      addMessageLog(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    setDeleteTarget({ ids: selectedIds });
    addMessageLog(
      `Delete requested for ${selectedIds.length} selected record(s)`,
      "info"
    );
  };

  const handleDeleteAll = () => {
    setDeleteTarget({ ids: [], deleteAll: true });
    addMessageLog("Delete all requested", "info");
  };

  const handleConfirmDelete = async () => {
    try {
      setSaving(true);
      setError("");

      if (deleteTarget?.deleteAll) {
        await deleteAllMwLinkSummaries();
        await refreshAll({ pageValue: 1 });
        setPage(1);
        setViewingRow(null);
        setEditingRow(null);
        setSelectedIds([]);
        setDeleteTarget(null);

        showToast("All link summary records deleted successfully");
        addMessageLog("All link summary records deleted successfully", "success");
        return;
      }

      if (!deleteTarget?.ids?.length) return;

      if (deleteTarget.ids.length === 1) {
        await deleteMwLinkSummary(deleteTarget.ids[0]);
      } else {
        await bulkDeleteMwLinkSummaries(deleteTarget.ids);
      }

      setViewingRow(null);
      setEditingRow(null);

      const nextPage =
        rows.length === deleteTarget.ids.length && page > 1 ? page - 1 : page;

      await refreshAll({ pageValue: nextPage });
      if (nextPage !== page) setPage(nextPage);

      showToast("Selected link summary record(s) deleted successfully");
      addMessageLog(
        "Selected link summary record(s) deleted successfully",
        "success"
      );

      setDeleteTarget(null);
      setSelectedIds([]);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const message =
        typeof detail === "string"
          ? detail
          : err?.response?.data?.message ||
            err?.message ||
            "Failed to delete link summary records";

      setError(message);
      showToast(message, "error");
      addMessageLog(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelDelete = () => {
    setDeleteTarget(null);
  };

  const handleSort = (key) => {
    setPage(1);
    setSortConfig((prev) => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  const handleStatusChange = (e) => {
    setPage(1);
    setStatusFilter(e.target.value);
  };

  const handleVendorChange = (e) => {
    setPage(1);
    setVendorFilter(e.target.value);
  };

  const handleCloseModal = () => {
    setShowCreateForm(false);
    setEditingRow(null);
  };

  const handleToggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = (visibleRowIds) => {
    const rowIds = visibleRowIds || rows.map((row) => row.id);
    const allSelected =
      rowIds.length > 0 && rowIds.every((id) => selectedIds.includes(id));

    setSelectedIds(allSelected ? [] : rowIds);
  };

  const selectedRows = useMemo(
    () => rows.filter((row) => selectedIds.includes(row.id)),
    [rows, selectedIds]
  );

  const handleViewSelected = () => {
    if (selectedRows.length !== 1) return;
    setViewingRow(selectedRows[0]);
  };

  const handleEditSelected = () => {
    if (selectedRows.length !== 1) return;
    setEditingRow(selectedRows[0]);
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await downloadMwLinkSummaryTemplateExcel();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mw_link_summary_template.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showToast("Template downloaded successfully");
      addMessageLog("Template downloaded successfully", "success");
    } catch {
      showToast("Failed to download template", "error");
      addMessageLog("Failed to download template", "error");
    }
  };

  const handleExportAllExcel = async () => {
    try {
      const blob = await exportMwLinkSummariesExcel(
        buildQueryParams(1, pageSize, search, statusFilter, vendorFilter, sortConfig)
      );

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mw_link_summary.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showToast("All data exported successfully");
      addMessageLog("All data exported successfully", "success");
    } catch {
      showToast("Failed to export all data", "error");
      addMessageLog("Failed to export all data", "error");
    }
  };

  const handleExportSelectedExcel = async () => {
    if (selectedIds.length === 0) return;

    try {
      const blob = await exportSelectedMwLinkSummariesExcel(selectedIds);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mw_link_summary_selected.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showToast("Selected data exported successfully");
      addMessageLog("Selected data exported successfully", "success");
    } catch {
      showToast("Failed to export selected data", "error");
      addMessageLog("Failed to export selected data", "error");
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setSaving(true);
      setError("");
      const result = await importMwLinkSummariesExcel(file, "replace");
      await refreshAll({ pageValue: 1 });
      setPage(1);

      const errorCount = result?.errors?.length || 0;
      const message = `Import done (${result.sheet_name}). Imported: ${result.created.toLocaleString()}, Replaced: ${(result.replaced || 0).toLocaleString()}, Errors: ${errorCount}`;
      showToast(message, errorCount > 0 ? "error" : "success");
      addMessageLog(message, errorCount > 0 ? "error" : "success");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const message =
        typeof detail === "string"
          ? detail
          : detail?.message || "Failed to import Link Summary Excel file";
      setError(message);
      showToast(message, "error");
      addMessageLog(message, "error");
    } finally {
      setSaving(false);
      e.target.value = "";
    }
  };

  const stats = [
    {
      label: "Total Links",
      value: summary.total_links.toLocaleString(),
      sub: "All Link Summary entries",
      icon: RadioTower,
      iconWrap: "bg-slate-200 text-slate-700",
    },
    {
      label: "With Traffic",
      value: summary.active_traffic_links.toLocaleString(),
      sub: "Rollout / SWAP / Traffic",
      icon: CheckCircle2,
      iconWrap: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Protection",
      value: summary.protection_links.toLocaleString(),
      sub: "Installed with Protection",
      icon: ShieldCheck,
      iconWrap: "bg-blue-100 text-blue-700",
    },
    {
      label: "Dismantled",
      value: summary.dismantled_links.toLocaleString(),
      sub: "Dismantled / Half-dismantled",
      icon: AlertTriangle,
      iconWrap: "bg-amber-100 text-amber-700",
    },
  ];

  const vendorOptions = useMemo(() => {
    const vendors = Object.keys(summary.vendor_counts || {})
      .filter((v) => v && v !== "Unknown")
      .sort();
    return ["All", ...vendors];
  }, [summary.vendor_counts]);

  const statusOptions = useMemo(() => {
    const entries = Object.entries(summary.status_counts || {})
      .filter(([k]) => k && k !== "Unknown")
      .sort((a, b) => b[1] - a[1]);
    return ["All", ...entries.map(([k]) => k)];
  }, [summary.status_counts]);

  const isModalOpen = showCreateForm || Boolean(editingRow);

  return (
    <div className="min-h-[calc(100vh-1rem)] w-full max-w-full overflow-hidden bg-slate-50 p-2 md:p-3">
      <div className="mx-auto w-full max-w-full space-y-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex flex-col gap-0.5">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Link Summary
            </h1>
            <p className="text-[11px] text-slate-500">
              Manage 60-column MW Level report Link Summary RF specs, design frequencies, RSL, and link statuses (including dismantled links).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.label}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                        {stat.label}
                      </div>
                      <div className="mt-0.5 text-base font-bold leading-tight text-slate-900">
                        {stat.value}
                      </div>
                      <div className="text-[10px] text-slate-400">{stat.sub}</div>
                    </div>

                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${stat.iconWrap}`}
                    >
                      <Icon size={13} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="w-full max-w-full rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-3 py-2.5">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
                  <div className="relative w-[240px]">
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      placeholder="Search LinkID, site, vendor, zone..."
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      className={`w-full pl-8 pr-8 ${inputClass}`}
                    />

                    {searchInput && (
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Clear search"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className={`${smallBtnClass} border-slate-900 bg-slate-900 text-white hover:bg-slate-800`}
                  >
                    <Search size={12} />
                    Search
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center justify-start gap-2 xl:justify-end">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className={`${smallBtnClass} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
                >
                  <FileSpreadsheet size={12} />
                  Template
                </button>

                <button
                  type="button"
                  onClick={handleExportAllExcel}
                  className={`${smallBtnClass} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
                >
                  <Download size={12} />
                  Export All
                </button>

                <button
                  type="button"
                  onClick={handleExportSelectedExcel}
                  disabled={selectedIds.length === 0}
                  className={`${smallBtnClass} border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <Download size={12} />
                  Export Selected
                </button>

                <button
                  type="button"
                  onClick={handleImportClick}
                  className={`${smallBtnClass} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
                >
                  <Upload size={12} />
                  Import
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingRow(null);
                    setShowCreateForm(true);
                  }}
                  className={`${smallBtnClass} border-sky-600 bg-sky-600 text-white hover:bg-sky-700`}
                >
                  <Plus size={12} />
                  Add Link
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </div>
            </div>
          </div>

          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                Selected:{" "}
                <span className="font-semibold text-slate-900">{selectedIds.length}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">Status</span>
                  <select
                    value={statusFilter}
                    onChange={handleStatusChange}
                    className={`${inputClass} max-w-[240px]`}
                  >
                    {statusOptions.map((st) => (
                      <option key={st} value={st}>
                        {st === "All"
                          ? "All Statuses"
                          : `${st} (${(summary.status_counts?.[st] || 0).toLocaleString()})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">Vendor</span>
                  <select
                    value={vendorFilter}
                    onChange={handleVendorChange}
                    className={`${inputClass} min-w-[70px]`}
                  >
                    {vendorOptions.map((vendor) => (
                      <option key={vendor} value={vendor}>
                        {vendor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleViewSelected}
                  disabled={selectedIds.length !== 1}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Eye size={12} />
                  View
                </button>

                <button
                  type="button"
                  onClick={handleEditSelected}
                  disabled={selectedIds.length !== 1}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-blue-300 bg-white px-2.5 text-[11px] font-medium text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Pencil size={12} />
                  Edit
                </button>

                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  disabled={selectedIds.length === 0}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-red-300 bg-white px-2.5 text-[11px] font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={12} />
                  Delete
                </button>

                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className={`${smallBtnClass} border-red-300 bg-white text-red-600 hover:bg-red-50`}
                >
                  <Trash2 size={12} />
                  Delete All
                </button>
              </div>
            </div>
          </div>

          {messageLog.length > 0 && (
            <div className="border-b border-slate-200 bg-white px-3 py-3">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">Message Log</h3>
                <button
                  onClick={() => setMessageLog([])}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>

              <div className="max-h-44 space-y-1.5 overflow-y-auto">
                {messageLog.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-md px-2.5 py-2 text-xs ${
                      item.type === "error"
                        ? "bg-red-50 text-red-700"
                        : item.type === "success"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span>{item.message}</span>
                      <span className="shrink-0 text-[10px] opacity-70">
                        {item.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {saving && (
            <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
              Processing request...
            </div>
          )}

          {loading && (
            <div className="border-b border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700">
              Loading link summary records...
            </div>
          )}

          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="flex w-full flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Link Summary Records
                </h2>
              </div>

              <div className="text-xs text-slate-600">
                Showing{" "}
                <span className="font-semibold text-slate-900">
                  {total === 0 ? 0 : (page - 1) * pageSize + 1}
                </span>
                {" - "}
                <span className="font-semibold text-slate-900">
                  {total === 0 ? 0 : Math.min(page * pageSize, total)}
                </span>
                {" of "}
                <span className="font-semibold text-slate-900">{total.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="w-full max-w-full overflow-x-auto bg-white px-2 py-2">
            <AdminMwLinkSummaryTable
              rows={rows}
              selectedIds={selectedIds}
              onToggleSelectRow={handleToggleSelectRow}
              onToggleSelectAll={handleToggleSelectAll}
              sortConfig={sortConfig}
              onSort={handleSort}
            />
          </div>

          <div className="border-t border-slate-200 bg-white px-3 py-2.5">
            <div className="flex w-full flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Rows per page</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPage(1);
                    setPageSize(Number(e.target.value));
                  }}
                  className={inputClass}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5">
                  Page <span className="font-semibold text-slate-900">{page}</span> /{" "}
                  <span className="font-semibold text-slate-900">{totalPages || 1}</span>
                </span>

                <button
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  disabled={page <= 1}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>

                <button
                  onClick={() =>
                    setPage((prev) => Math.min(prev + 1, totalPages || 1))
                  }
                  disabled={page >= totalPages}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed right-3 top-3 z-[70]">
          <div
            className={`rounded-lg px-3 py-2 text-xs font-semibold shadow-lg ${
              toast.type === "error"
                ? "bg-red-600 text-white"
                : "bg-slate-900 text-white"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-4">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={handleCloseModal}
          />

          <div className="relative z-10 max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {showCreateForm ? "Create Link Summary" : "Edit Link Summary"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {showCreateForm
                    ? "Add a new link summary record."
                    : "Update link summary RF & status details."}
                </p>
              </div>

              <button onClick={handleCloseModal} className={modalBtnClass}>
                ✕
              </button>
            </div>

            <div className="max-h-[calc(92vh-76px)] overflow-y-auto px-4 py-4">
              <AdminMwLinkSummaryForm
                key={showCreateForm ? "create" : editingRow?.id}
                initialData={editingRow}
                onSubmit={showCreateForm ? handleCreate : handleUpdate}
                onCancel={handleCloseModal}
                submitLabel={showCreateForm ? "Create" : "Update"}
              />
            </div>
          </div>
        </div>
      )}

      {viewingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-4">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setViewingRow(null)}
          />

          <div className="relative z-10 max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Link Summary Details — {viewingRow.link_id || viewingRow.site_name_s1}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Full 60-column Link Summary RF & link parameters.
                </p>
              </div>

              <button
                onClick={() => setViewingRow(null)}
                className={modalBtnClass}
              >
                ✕
              </button>
            </div>

            <div className="max-h-[calc(90vh-130px)] overflow-y-auto p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mwLinkSummaryColumns.map((col) => (
                  <div
                    key={col.key}
                    className="rounded-md border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {col.label}
                    </div>
                    <div className="mt-1 break-all text-xs font-medium text-slate-900">
                      {viewingRow[col.key] ?? "-"}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => {
                  const target = viewingRow;
                  setViewingRow(null);
                  setEditingRow(target);
                }}
                className={`${smallBtnClass} border-sky-600 bg-sky-600 text-white hover:bg-sky-700`}
              >
                <Pencil size={12} />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setViewingRow(null)}
                className={modalBtnClass}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={handleCancelDelete}
          />

          <div className="relative z-10 w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {deleteTarget.deleteAll
                ? "Delete All Link Summary Records"
                : "Delete Selected Record(s)"}
            </h3>

            <p className="mt-2 text-xs text-slate-600">
              {deleteTarget.deleteAll
                ? "Are you sure you want to permanently delete all Link Summary records? This action cannot be undone."
                : `Are you sure you want to delete ${deleteTarget.ids.length} selected Link Summary record(s)?`}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelDelete}
                disabled={saving}
                className={modalBtnClass}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminMwLinkSummaryPage;
