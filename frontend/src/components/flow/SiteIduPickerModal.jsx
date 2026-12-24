import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

const normalizeId = (value = "") => String(value || "").trim().toUpperCase();

function getVendorBadgeClass(vendorKey) {
  switch (vendorKey) {
    case "NEC":
      return "border-[#8BC34A] bg-[#C6E0B4] text-slate-900";
    case "ZTE":
      return "border-[#8DB3E2] bg-[#D9E2F3] text-slate-900";
    case "ALU":
      return "border-[#E8B200] bg-[#FFF200] text-slate-900";
    case "SIAE":
      return "border-dashed border-[#FF4D4F] bg-white text-slate-900";
    case "PLANNED":
      return "border-dotted border-[#2F5597] bg-white text-slate-900";
    default:
      return "border-slate-300 bg-slate-100 text-slate-700";
  }
}

function SiteIduPickerModal({
  open,
  siteId,
  idus = [],
  breakTargetSiteId = "",
  onClose,
  onPingIdu,
  onLoginIdu,
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const dragOriginRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) {
      setOffset({ x: 0, y: 0 });
      draggingRef.current = false;
      return;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    const handleMouseMove = (event) => {
      if (!draggingRef.current) return;
      setOffset({
        x: event.clientX - dragOriginRef.current.x,
        y: event.clientY - dragOriginRef.current.y,
      });
    };

    const handleMouseUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [open, onClose]);

  const sortedIdus = useMemo(() => {
    const breakPeer = normalizeId(breakTargetSiteId);
    const enriched = (idus || []).map((idu) => {
      const peer = normalizeId(idu.peerSite);
      const isFacingBreak =
        Boolean(breakPeer) && idu.direction === "downlink" && peer === breakPeer;
      return { ...idu, isFacingBreak };
    });

    return enriched.sort((a, b) => {
      if (a.isFacingBreak !== b.isFacingBreak) return a.isFacingBreak ? -1 : 1;
      if (a.direction !== b.direction) return a.direction === "downlink" ? -1 : 1;
      return String(a.peerSite || "").localeCompare(String(b.peerSite || ""));
    });
  }, [idus, breakTargetSiteId]);

  const uniqueIpCount = useMemo(() => {
    return new Set(
      (idus || [])
        .map((item) => String(item.ip || "").trim())
        .filter(Boolean)
    ).size;
  }, [idus]);

  if (!open) return null;

  const handleDragStart = (event) => {
    if (event.target.closest("button")) return;
    draggingRef.current = true;
    dragOriginRef.current = {
      x: event.clientX - offset.x,
      y: event.clientY - offset.y,
    };
  };

  return (
    <div
      className="fixed inset-0 z-[94] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <div
          className="flex cursor-move items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50 px-5 py-3.5"
          onMouseDown={handleDragStart}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
              Multi-IDU Site Login
            </div>
            <h2 className="truncate text-base font-bold text-slate-900">
              {siteId || "-"}
            </h2>
            <p className="text-[11px] text-slate-500">
              {uniqueIpCount} unique IP{uniqueIpCount === 1 ? "" : "s"} • Select Uplink or Downlink IDU to open
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-2.5 overflow-y-auto p-4">
          {sortedIdus.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              No management IP configured for this site.
            </div>
          ) : (
            sortedIdus.map((idu, idx) => {
              const isDownlink = idu.direction === "downlink";
              const hasIp = Boolean(String(idu.ip || "").trim());
              const hasLogin = Boolean(String(idu.loginUrl || idu.ip || "").trim());

              return (
                <div
                  key={`${idu.direction}-${idu.ip || "noip"}-${idu.peerSite || idx}-${idx}`}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                    idu.isFacingBreak
                      ? "border-rose-300 bg-rose-50/80 ring-1 ring-rose-200"
                      : "border-slate-200 bg-slate-50/70 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                          idu.isFacingBreak
                            ? "border-rose-300 bg-rose-600 text-white"
                            : isDownlink
                              ? "border-sky-200 bg-sky-50 text-sky-800"
                              : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {isDownlink
                          ? `↓ Downlink${idu.peerSite ? ` → ${idu.peerSite}` : ""}`
                          : `↑ Uplink${idu.peerSite ? ` ← ${idu.peerSite}` : ""}`}
                      </span>

                      {idu.isFacingBreak && (
                        <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow-xs">
                          ✕ FACING BREAK
                        </span>
                      )}

                      {idu.vendor && (
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-bold ${getVendorBadgeClass(
                            idu.vendorKey
                          )}`}
                        >
                          {idu.vendor}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {idu.ip || "No IP"}
                      </span>
                      {idu.port && (
                        <span className="text-[11px] text-slate-500">
                          Port: <span className="font-medium text-slate-700">{idu.port}</span>
                        </span>
                      )}
                      {idu.linkId && (
                        <span className="truncate text-[10px] text-slate-400">
                          {idu.linkId}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPingIdu?.(idu)}
                      disabled={!hasIp}
                      className="rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Ping
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoginIdu?.(idu)}
                      disabled={!hasLogin}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        idu.isFacingBreak
                          ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                          : "border border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      Login
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(SiteIduPickerModal);
