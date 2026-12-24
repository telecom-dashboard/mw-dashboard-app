import React, { memo } from "react";
import { Handle, Position } from "@xyflow/react";

function getNodeStyle(vendorKey, isPop) {
  if (isPop) {
    return {
      headerClass: "bg-[#4472C4] text-white border-[#2F5597]",
      bodyClass: "bg-white text-slate-600",
      boxClass: "border-[#4472C4]",
    };
  }

  switch (vendorKey) {
    case "NEC":
      return {
        headerClass: "bg-[#C6E0B4] text-black border-[#8BC34A]",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-[#8BC34A]",
      };
    case "ZTE":
      return {
        headerClass: "bg-[#D9E2F3] text-black border-[#8DB3E2]",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-[#8DB3E2]",
      };
    case "ALU":
      return {
        headerClass: "bg-[#FFF200] text-black border-[#E8B200]",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-[#E8B200]",
      };
    case "SIAE":
      return {
        headerClass: "bg-white text-black border-[#FF4D4F]",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-[#FF4D4F] border-dashed",
      };
    case "PLANNED":
      return {
        headerClass: "bg-white text-black border-[#2F5597]",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-[#2F5597] border-dotted",
      };
    default:
      return {
        headerClass: "bg-slate-100 text-black border-slate-300",
        bodyClass: "bg-white text-slate-600",
        boxClass: "border-slate-300",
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
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-sky-600 shadow-md"
      >
        <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      </span>
    );
  }

  if (status === "break_point") {
    return (
      <span
        title={`BREAK POINT: ${statusLabel || "Unreachable"}`}
        className="pointer-events-none absolute -right-2.5 -top-3 z-30 inline-flex items-center gap-0.5 rounded-full border-2 border-white bg-rose-600 px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide text-white shadow-md ring-2 ring-rose-300"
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
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-rose-600 text-[10px] font-extrabold text-white shadow-md"
      >
        ✕
      </span>
    );
  }

  if (status === "partial_loss") {
    return (
      <span
        title={statusLabel || "Reachable (Packet Loss)"}
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-[10px] font-extrabold text-white shadow-md"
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
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-[10px] font-extrabold text-white shadow-md"
      >
        ✓
      </span>
    );
  }

  if (status === "no_ip") {
    return (
      <span
        title="No Ping IP configured"
        className="pointer-events-none absolute -right-2.5 -top-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-slate-400 text-[9px] font-bold text-white shadow-sm"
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

  return (
    <div
      className={[
        "relative inline-block min-w-[126px] max-w-[190px] rounded-md border bg-white transition",
        styles.boxClass,
        selected ? "border-red-600 ring-2 ring-red-500" : "",
      ].join(" ")}
    >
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

        {data.vendor && !data.isPop && (
          <div className="mt-0.5 text-center text-[8px] font-medium opacity-90">
            {data.vendor}
          </div>
        )}
      </div>

      <div
        className={`rounded-b-[5px] px-2 py-1 text-[9px] leading-tight ${styles.bodyClass}`}
      >
        {!data.isPop ? (
          <>
            <div className="text-center font-medium">
              Capacity: {data.capacityText || "-"}
            </div>

            <div className="mt-1 border-t border-slate-100 pt-1 text-[8px]">
              <div className="text-center">
                <span className="font-medium text-slate-700">TX Power:</span>{" "}
                {showValue(data.txPowerS1)}
              </div>

              <div className="mt-0.5 text-center">
                <span className="font-medium text-slate-700">ATPC:</span>{" "}
                {showValue(data.atpcS1)}
              </div>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1 border-t border-slate-100 pt-1.5">
              <button
                type="button"
                onClick={handlePingClick}
                className="rounded-sm border border-sky-300 bg-sky-50 px-1.5 py-1 text-[8px] font-medium text-sky-700 transition hover:bg-sky-100"
              >
                Ping
              </button>
              <button
                type="button"
                onClick={handleTraceClick}
                title="Trace POP -> Site path to find break point"
                className="rounded-sm border border-rose-300 bg-rose-50 px-1.5 py-1 text-[8px] font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                Trace
              </button>
            </div>
          </>
        ) : (
          <div className="text-center">{data.capacityText || ""}</div>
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
    previousData.capacityText === nextData.capacityText &&
    previousData.txPowerS1 === nextData.txPowerS1 &&
    previousData.atpcS1 === nextData.atpcS1 &&
    previousData.isSelected === nextData.isSelected &&
    previousData.isPathHighlighted === nextData.isPathHighlighted &&
    previousData.loginUrl === nextData.loginUrl &&
    previousData.pingIp === nextData.pingIp &&
    previousData.managementIp === nextData.managementIp &&
    previousData.traceStatus === nextData.traceStatus &&
    previousData.traceAvgMs === nextData.traceAvgMs &&
    previousData.traceLabel === nextData.traceLabel &&
    previousData.onPing === nextData.onPing &&
    previousData.onTracePath === nextData.onTracePath
  );
}

export default memo(LinkLevelNode, areNodePropsEqual);
