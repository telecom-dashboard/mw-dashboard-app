import React, { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
} from "@xyflow/react";

import { useTheme } from "../../context/ThemeContext";

function isSectionFiberEdge(vendor = "", vendorKey = "") {
  const v = String(vendor || "").trim().toUpperCase();
  const vk = String(vendorKey || "").trim().toUpperCase();
  return vk === "SECTION_FIBER" || v.includes("FIBER");
}

function getVendorStroke(vendor = "", vendorKey = "", isDark = false) {
  if (isSectionFiberEdge(vendor, vendorKey)) {
    return isDark ? "#FB923C" : "#C55A11";
  }

  const key = String(vendor).trim().toUpperCase();

  if (isDark) {
    switch (key) {
      case "NEC":
        return "#4ADE80";
      case "ZTE":
        return "#38BDF8";
      case "ALU":
        return "#FACC15";
      case "SIAE":
        return "#F87171";
      case "PLANNED":
        return "#818CF8";
      default:
        return "#64748B";
    }
  }

  switch (key) {
    case "NEC":
      return "#8BC34A";
    case "ZTE":
      return "#8DB3E2";
    case "ALU":
      return "#E8B200";
    case "SIAE":
      return "#FF4D4F";
    case "PLANNED":
      return "#2F5597";
    default:
      return "#94A3B8";
  }
}

function getVendorLineStyle(vendor = "", vendorKey = "") {
  if (isSectionFiberEdge(vendor, vendorKey)) {
    return "6 4";
  }

  const key = String(vendor).trim().toUpperCase();

  switch (key) {
    case "SIAE":
      return "8 5";
    case "PLANNED":
      return "3 5";
    default:
      return undefined;
  }
}

function showValue(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "-";
  }
  return value;
}

function LinkLevelEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}) {
  const { isDark } = useTheme();
  const vendor = data?.vendor || "";
  const vendorKey = data?.vendorKey || "";
  const sectionFiber = isSectionFiberEdge(vendor, vendorKey);
  const rslS1 = showValue(data?.rslS1);
  const showRslLabel = !!data?.showRslLabel;

  const isPathHighlighted = !!data?.isPathHighlighted;
  const isEdgeSelected = selected || isPathHighlighted;

  const normalStroke = getVendorStroke(vendor, vendorKey, isDark);
  const dashArray = getVendorLineStyle(vendor, vendorKey);

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 16,
    offset: 28,
  });

  const computedStyle = {
    stroke: isPathHighlighted
      ? isDark
        ? "#F8FAFC"
        : "#111827"
      : normalStroke,
    strokeWidth: isEdgeSelected ? 3.5 : sectionFiber ? 2.5 : 2.1,
    strokeDasharray: dashArray,
    opacity: 1,
    transition: "all 0.2s ease",
    filter: isPathHighlighted
      ? isDark
        ? "drop-shadow(0 0 4px rgba(56,189,248,0.65))"
        : "drop-shadow(0 0 1px rgba(0,0,0,0.28))"
      : "none",
  };

  const labelX = targetX > sourceX ? targetX - 54 : targetX + 24;
  const labelY = targetY - 14;

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={computedStyle} />

      {sectionFiber && (
        <EdgeLabelRenderer>
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-md border border-dashed border-[#C55A11]/70 bg-[#FFF7ED]/95 px-2 py-0.5 text-[9px] font-bold tracking-wide text-[#9A3412] shadow-sm dark:border-[#FB923C]/80 dark:bg-[#431407]/95 dark:text-[#FDBA74]"
            style={{
              left: `${labelX}px`,
              top: `${labelY}px`,
              whiteSpace: "nowrap",
            }}
          >
            Section Fiber
          </div>
        </EdgeLabelRenderer>
      )}

      {!sectionFiber && showRslLabel && (
        <EdgeLabelRenderer>
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-white/95 px-1.5 py-0.5 text-[8px] leading-tight text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300"
            style={{
              left: `${labelX}px`,
              top: `${labelY}px`,
              whiteSpace: "nowrap",
            }}
          >
            <div>
              <span className="font-medium text-slate-400">RSL:</span>{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-100">
                {rslS1}
              </span>
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

function areEdgePropsEqual(previousProps, nextProps) {
  const previousData = previousProps.data || {};
  const nextData = nextProps.data || {};

  return (
    previousProps.id === nextProps.id &&
    previousProps.sourceX === nextProps.sourceX &&
    previousProps.sourceY === nextProps.sourceY &&
    previousProps.targetX === nextProps.targetX &&
    previousProps.targetY === nextProps.targetY &&
    previousProps.sourcePosition === nextProps.sourcePosition &&
    previousProps.targetPosition === nextProps.targetPosition &&
    previousProps.selected === nextProps.selected &&
    previousData.vendor === nextData.vendor &&
    previousData.vendorKey === nextData.vendorKey &&
    previousData.rslS1 === nextData.rslS1 &&
    previousData.showRslLabel === nextData.showRslLabel &&
    previousData.isPathHighlighted === nextData.isPathHighlighted
  );
}

export default memo(LinkLevelEdge, areEdgePropsEqual);
