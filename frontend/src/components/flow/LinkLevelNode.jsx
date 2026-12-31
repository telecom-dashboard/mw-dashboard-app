import React, { memo } from "react";
import { Handle, Position } from "@xyflow/react";

function getNodeStyle(vendorKey, isPop) {
  if (isPop) {
    return {
      headerClass:
        "bg-[#4472C4] text-white border-[#2F5597] dark:bg-[#1E3A8A] dark:text-white dark:border-[#60A5FA]",
      bodyClass: "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
      boxClass: "border-[#4472C4] dark:border-[#60A5FA]",
    };
  }

  switch (vendorKey) {
    case "NEC":
      return {
        headerClass:
          "bg-[#C6E0B4] text-black border-[#8BC34A] dark:bg-[#166534] dark:text-[#DCFCE7] dark:border-[#4ADE80]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#8BC34A] dark:border-[#4ADE80]",
      };
    case "ZTE":
      return {
        headerClass:
          "bg-[#D9E2F3] text-black border-[#8DB3E2] dark:bg-[#0369A1] dark:text-[#E0F2FE] dark:border-[#38BDF8]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#8DB3E2] dark:border-[#38BDF8]",
      };
    case "ALU":
      return {
        headerClass:
          "bg-[#FFF200] text-black border-[#E8B200] dark:bg-[#EAB308] dark:text-[#0F172A] dark:border-[#FACC15]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#E8B200] dark:border-[#FACC15]",
      };
    case "SIAE":
      return {
        headerClass:
          "bg-white text-black border-[#FF4D4F] dark:bg-[#450A0A] dark:text-[#FECACA] dark:border-[#F87171]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#FF4D4F] border-dashed dark:border-[#F87171]",
      };
    case "PLANNED":
      return {
        headerClass:
          "bg-white text-black border-[#2F5597] dark:bg-[#172554] dark:text-[#DBEAFE] dark:border-[#818CF8]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#2F5597] border-dotted dark:border-[#818CF8]",
      };
    case "SECTION_FIBER":
      return {
        headerClass:
          "bg-[#C55A11] text-white border-[#9A3412] dark:bg-[#B45309] dark:text-[#FEF3C7] dark:border-[#FB923C]",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-[#C55A11] border-dashed dark:border-[#FB923C]",
      };
    default:
      return {
        headerClass:
          "bg-slate-100 text-black border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600",
        bodyClass:
          "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300",
        boxClass: "border-slate-300 dark:border-slate-600",
      };
  }
}

function showValue(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "-";
  }
  return value;
}

function extractHostFromUrl(url) {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    return parsed.hostname || "";
  } catch {
    return "";
  }
}

function TraceStatusCornerBadge({ status, avgMs, statusLabel }) {
  if (!status) return null;

  if (status === "checking") {
    return (
      <span
        title="Checking ping..."
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-sky-600 shadow-md dark:border-slate-900"
      >
        <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      </span>
    );
  }

  if (status === "break_point") {
    return (
      <span
        title={`BREAK POINT: ${statusLabel || "Unreachable"}`}
        className="pointer-events-none absolute -right-2.5 -top-3 z-30 inline-flex items-center gap-0.5 rounded-full border-2 border-white bg-rose-600 px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide text-white shadow-md ring-2 ring-rose-300 dark:border-slate-900 dark:ring-rose-500/70"
      >
        <span aria-hidden="true">✕</span>
        <span>BREAK</span>
      </span>
    );
  }

  if (status === "down") {
    return (
      <span
        title={statusLabel || "Unreachable"}
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-rose-600 text-[10px] font-extrabold text-white shadow-md dark:border-slate-900"
      >
        ✕
      </span>
    );
  }

  if (status === "partial_loss") {
    return (
      <span
        title={statusLabel || "Reachable (Packet Loss)"}
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-[10px] font-extrabold text-white shadow-md dark:border-slate-900"
      >
        !
      </span>
    );
  }

  if (status === "reachable") {
    return (
      <span
        title={
          avgMs != null ? `Reachable (${avgMs}ms)` : statusLabel || "Reachable"
        }
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-[10px] font-extrabold text-white shadow-md dark:border-slate-900"
      >
        ✓
      </span>
    );
  }

  if (status === "no_ip") {
    return (
      <span
        title="No Ping IP configured"
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-slate-400 text-[9px] font-bold text-white shadow-sm dark:border-slate-900 dark:bg-slate-600"
      >
        ?
      </span>
    );
  }

  return null;
}

function LinkLevelNode({ data, selected }) {
  const styles = getNodeStyle(data.vendorKey, data.isPop);

  const handlePingClick = (e) => {
    e.stopPropagation();

    const ip =
      data?.pingIp ||
      data?.managementIp ||
      data?.site_name_s1_ip ||
      data?.site_name_s2_ip ||
      extractHostFromUrl(data?.loginUrl);

    if (data?.onPing) {
      data.onPing({
        ...data,
        pingIp: ip,
        managementIp: ip,
      });
    }
  };

  const handleTraceClick = (e) => {
    e.stopPropagation();
    if (data?.onTracePath) {
      data.onTracePath(data);
    }
  };

  const isRslMode = data?.viewMode === "rsl";
  const siteIduCount = Number(data?.uniqueIduIpCount || 0);
  const hasMultiIdu = siteIduCount > 1;
  const isAluSingleIdu =
    !hasMultiIdu &&
    (String(data?.vendorKey || "").trim().toUpperCase() === "ALU" ||
      String(data?.vendor || "").trim().toUpperCase().includes("ALU"));
  const hasLoginUrl =
    !isAluSingleIdu &&
    (Boolean(String(data?.loginUrl || data?.login_url || "").trim()) ||
      siteIduCount > 0);
  const loginLabel = hasMultiIdu ? `Login (${siteIduCount})` : "Login";
  const loginTitle = hasMultiIdu
    ? `Choose from ${siteIduCount} unique IDU IPs`
    : isAluSingleIdu
      ? "ALU uses Java app (web browser login not supported)"
      : hasLoginUrl
        ? "Open NE Web Login"
        : "No login URL configured";
  const hasLinkDetail = Boolean(data?.linkId);

  const handleLoginClick = (e) => {
    e.stopPropagation();
    if (!hasLoginUrl) return;
    if (data?.onLogin) {
      data.onLogin(data);
    }
  };

  const handleDetailClick = (e) => {
    e.stopPropagation();
    if (!hasLinkDetail) return;
    if (data?.onView) {
      data.onView(data);
    }
  };

  const isHighlighted = Boolean(selected || data?.isSelected);

  return (
    <div
      className={[
        "relative inline-block min-w-[138px] max-w-[190px] rounded-md border bg-white transition dark:bg-slate-900",
        styles.boxClass,
        isHighlighted
          ? "!border-violet-600 ring-4 ring-violet-400/55 shadow-[0_0_18px_rgba(139,92,246,0.4)] dark:!border-violet-400 dark:ring-violet-500/50 dark:shadow-[0_0_22px_rgba(167,139,250,0.45)]"
          : "",
      ].join(" ")}
    >
      {isHighlighted && (
        <span className="pointer-events-none absolute -left-2 -top-2.5 z-20 rounded-full bg-violet-600 px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-white shadow-sm dark:bg-violet-500">
          MATCH
        </span>
      )}

      <TraceStatusCornerBadge
        status={data.traceStatus}
        avgMs={data.traceAvgMs}
        statusLabel={data.traceLabel}
      />

      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-0 !bg-transparent"
      />

      <div
        className={`rounded-t-[5px] border-b px-2 py-1 text-center text-[10px] font-semibold leading-tight ${styles.headerClass}`}
      >
        <div className="break-words">{data.label}</div>

        {data.isPop ? (
          <div className="mt-0.5 text-center text-[8px] font-medium opacity-90">
            POP
          </div>
        ) : (
          data.vendor && (
            <div className="mt-0.5 text-center text-[8px] font-medium opacity-90">
              {data.vendor}
            </div>
          )
        )}
      </div>

      <div
        className={`rounded-b-[5px] text-[9px] leading-tight ${styles.bodyClass}`}
      >
        {isRslMode ? (
          <>
            {data.isPop ? (
              <div className="px-2 py-1.5">
                <div className="flex items-center justify-between gap-2 text-[8.5px]">
                  <span className="font-medium text-slate-400">IDUs</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {siteIduCount || 0} IP{siteIduCount === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 border-t border-slate-100 pt-1 text-[8px] dark:border-slate-800">
                  <span className="font-medium text-slate-400">Links</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {Array.isArray(data.siteIdus) ? data.siteIdus.length : 0}
                  </span>
                </div>
              </div>
            ) : (
              <div className="px-2 py-1.5">
                <div className="flex items-center justify-between gap-2 text-[8.5px]">
                  <span className="font-medium text-slate-400">Cap</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {data.capacityText || "-"}
                  </span>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-1 text-[8px] dark:border-slate-800">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium text-slate-400">TX</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {showValue(data.txPowerS1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 border-l border-slate-100 pl-1.5 dark:border-slate-800">
                    <span className="font-medium text-slate-400">ATPC</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {showValue(data.atpcS1)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-100 bg-slate-50/70 dark:divide-slate-700 dark:border-slate-800 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={handleDetailClick}
                disabled={!hasLinkDetail}
                title={
                  hasLinkDetail
                    ? "Open Link Budget / Summary"
                    : "No link detail available"
                }
                className={`py-1 text-[8px] font-semibold transition ${
                  hasLinkDetail
                    ? "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-300"
                    : "cursor-not-allowed text-slate-300 dark:text-slate-600"
                }`}
              >
                Detail
              </button>
              <button
                type="button"
                onClick={handleTraceClick}
                title={
                  data.isPop
                    ? "Trace all POP IDU IPs"
                    : "Trace POP -> Site path to find break point"
                }
                className="py-1 text-[8px] font-semibold text-slate-600 transition hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/70 dark:hover:text-sky-300"
              >
                Trace
              </button>
              <button
                type="button"
                onClick={handleLoginClick}
                disabled={!hasLoginUrl}
                title={loginTitle}
                className={`py-1 text-[8px] font-semibold transition ${
                  hasLoginUrl
                    ? hasMultiIdu
                      ? "bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                      : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/70 dark:hover:text-emerald-300"
                    : "cursor-not-allowed text-slate-300 dark:text-slate-600"
                }`}
              >
                {loginLabel}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-1.5 pb-1 pt-1.5">
              <button
                type="button"
                onClick={handleTraceClick}
                title={
                  data.isPop
                    ? "Trace all POP IDU IPs"
                    : "Trace POP -> Site path to find break point"
                }
                className="w-full rounded bg-sky-600 px-2 py-1 text-[9px] font-bold tracking-wide text-white shadow-xs transition hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400"
              >
                Trace Path
              </button>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-100 bg-slate-50/60 dark:divide-slate-700 dark:border-slate-800 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={handlePingClick}
                title={
                  data.isPop && hasMultiIdu
                    ? `Choose from ${siteIduCount} POP IDU IPs to ping`
                    : "Ping this node IP"
                }
                className="py-1 text-[8px] font-medium text-slate-600 transition hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/70 dark:hover:text-sky-300"
              >
                Ping
              </button>
              <button
                type="button"
                onClick={handleLoginClick}
                disabled={!hasLoginUrl}
                title={loginTitle}
                className={`py-1 text-[8px] font-medium transition ${
                  hasLoginUrl
                    ? hasMultiIdu
                      ? "bg-emerald-50/70 font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                      : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/70 dark:hover:text-emerald-300"
                    : "cursor-not-allowed text-slate-300 dark:text-slate-600"
                }`}
              >
                {loginLabel}
              </button>
              <button
                type="button"
                onClick={handleDetailClick}
                disabled={!hasLinkDetail}
                title={
                  hasLinkDetail
                    ? "Open Link Budget / Summary"
                    : "No link detail available"
                }
                className={`py-1 text-[8px] font-medium transition ${
                  hasLinkDetail
                    ? "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-300"
                    : "cursor-not-allowed text-slate-300 dark:text-slate-600"
                }`}
              >
                Detail
              </button>
            </div>
          </>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-0 !bg-transparent"
      />
    </div>
  );
}

function areNodePropsEqual(previousProps, nextProps) {
  const previousData = previousProps.data || {};
  const nextData = nextProps.data || {};

  return (
    previousProps.selected === nextProps.selected &&
    previousData.label === nextData.label &&
    previousData.vendor === nextData.vendor &&
    previousData.vendorKey === nextData.vendorKey &&
    previousData.isPop === nextData.isPop &&
    previousData.viewMode === nextData.viewMode &&
    previousData.capacityText === nextData.capacityText &&
    previousData.txPowerS1 === nextData.txPowerS1 &&
    previousData.atpcS1 === nextData.atpcS1 &&
    previousData.linkId === nextData.linkId &&
    previousData.isSelected === nextData.isSelected &&
    previousData.isPathHighlighted === nextData.isPathHighlighted &&
    previousData.loginUrl === nextData.loginUrl &&
    previousData.uniqueIduIpCount === nextData.uniqueIduIpCount &&
    previousData.siteIdus === nextData.siteIdus &&
    previousData.pingIp === nextData.pingIp &&
    previousData.managementIp === nextData.managementIp &&
    previousData.traceStatus === nextData.traceStatus &&
    previousData.traceAvgMs === nextData.traceAvgMs &&
    previousData.traceLabel === nextData.traceLabel &&
    previousData.onPing === nextData.onPing &&
    previousData.onTracePath === nextData.onTracePath &&
    previousData.onLogin === nextData.onLogin &&
    previousData.onView === nextData.onView
  );
}

export default memo(LinkLevelNode, areNodePropsEqual);
