import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

const normalizeId = (value = "") => String(value || "").trim().toUpperCase();

function isAluVendor(vendor = "", vendorKey = "") {
  const vk = String(vendorKey || "").trim().toUpperCase();
  const v = String(vendor || "").trim().toUpperCase();
  return vk === "ALU" || v.includes("ALU");
}

function getVendorBadgeClass(vendorKey) {
  switch (vendorKey) {
    case "NEC":
      return "border-[#8BC34A] bg-[#C6E0B4] text-slate-900 dark:border-[#4ADE80] dark:bg-[#166534] dark:text-[#DCFCE7]";
    case "ZTE":
      return "border-[#8DB3E2] bg-[#D9E2F3] text-slate-900 dark:border-[#38BDF8] dark:bg-[#0369A1] dark:text-[#E0F2FE]";
    case "ALU":
      return "border-[#E8B200] bg-[#FFF200] text-slate-900 dark:border-[#FACC15] dark:bg-[#EAB308] dark:text-[#0F172A]";
    case "SIAE":
      return "border-dashed border-[#FF4D4F] bg-white text-slate-900 dark:border-[#F87171] dark:bg-[#450A0A] dark:text-[#FECACA]";
    case "PLANNED":
      return "border-dotted border-[#2F5597] bg-white text-slate-900 dark:border-[#818CF8] dark:bg-[#172554] dark:text-[#DBEAFE]";
    default:
      return "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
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

  const groupedIdus = useMemo(() => {
    const breakPeer = normalizeId(breakTargetSiteId);
    const byIp = new Map();

    (idus || []).forEach((idu, idx) => {
      const cleanIp = String(idu?.ip || "").trim();
      const groupKey = cleanIp || `no-ip-${idx}`;
      const peer = normalizeId(idu?.peerSite);
      const isFacingBreak =
        Boolean(breakPeer) && idu?.direction === "downlink" && peer === breakPeer;

      const linkEntry = {
        direction: idu?.direction || "downlink",
        peerSite: idu?.peerSite || "",
        port: String(idu?.port || "").trim(),
        linkId: String(idu?.linkId || "").trim(),
        isFacingBreak,
      };

      if (!byIp.has(groupKey)) {
        byIp.set(groupKey, {
          ip: cleanIp,
          vendor: idu?.vendor || "",
          vendorKey: idu?.vendorKey || "DEFAULT",
          protocol: idu?.protocol || "",
          loginUrl: idu?.loginUrl || "",
          direction: idu?.direction || "downlink",
          peerSite: idu?.peerSite || "",
          isFacingBreak,
          hasDownlink: idu?.direction === "downlink",
          hasUplink: idu?.direction === "uplink",
          isAlu: isAluVendor(idu?.vendor, idu?.vendorKey),
          links: [linkEntry],
        });
      } else {
        const group = byIp.get(groupKey);
        const dup = group.links.some(
          (l) =>
            l.direction === linkEntry.direction &&
            normalizeId(l.peerSite) === normalizeId(linkEntry.peerSite) &&
            l.port === linkEntry.port
        );
        if (!dup) {
          group.links.push(linkEntry);
        }
        if (isFacingBreak) {
          group.isFacingBreak = true;
          group.peerSite = idu?.peerSite || group.peerSite;
          group.direction = "downlink";
        }
        if (idu?.direction === "downlink") group.hasDownlink = true;
        if (idu?.direction === "uplink") group.hasUplink = true;
        if (!group.vendor && idu?.vendor) {
          group.vendor = idu.vendor;
          group.vendorKey = idu.vendorKey || group.vendorKey;
        }
        if (!group.loginUrl && idu?.loginUrl) {
          group.loginUrl = idu.loginUrl;
        }
        if (isAluVendor(idu?.vendor, idu?.vendorKey)) {
          group.isAlu = true;
        }
      }
    });

    const list = Array.from(byIp.values()).map((group) => {
      group.links.sort((a, b) => {
        if (a.isFacingBreak !== b.isFacingBreak) return a.isFacingBreak ? -1 : 1;
        if (a.direction !== b.direction) return a.direction === "downlink" ? -1 : 1;
        return String(a.peerSite || "").localeCompare(String(b.peerSite || ""));
      });
      return group;
    });

    return list.sort((a, b) => {
      if (a.isFacingBreak !== b.isFacingBreak) return a.isFacingBreak ? -1 : 1;
      if (a.hasDownlink !== b.hasDownlink) return a.hasDownlink ? -1 : 1;
      return String(a.ip || "").localeCompare(String(b.ip || ""));
    });
  }, [idus, breakTargetSiteId]);

  const uniqueIpCount = useMemo(() => {
    return groupedIdus.filter((item) => Boolean(item.ip)).length;
  }, [groupedIdus]);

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
          className="flex cursor-move items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50 px-5 py-3.5 dark:border-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900"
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
              {uniqueIpCount} unique IDU IP{uniqueIpCount === 1 ? "" : "s"} • Select IDU to Ping or Login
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
          {groupedIdus.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              No management IP configured for this site.
            </div>
          ) : (
            groupedIdus.map((idu, idx) => {
              const hasIp = Boolean(String(idu.ip || "").trim());
              const canLogin =
                !idu.isAlu &&
                Boolean(String(idu.loginUrl || idu.ip || "").trim());
              const loginTooltip = idu.isAlu
                ? "ALU uses Java app (web browser login not supported)"
                : canLogin
                  ? `Open ${idu.ip} in browser`
                  : "No login URL configured";

              return (
                <div
                  key={`${idu.ip || "noip"}-${idx}`}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                    idu.isFacingBreak
                      ? "border-rose-300 bg-rose-50/80 ring-1 ring-rose-200"
                      : "border-slate-200 bg-slate-50/70 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {idu.ip || "No IP"}
                      </span>

                      {idu.vendor && (
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-bold ${getVendorBadgeClass(
                            idu.vendorKey
                          )}`}
                        >
                          {idu.vendor}
                        </span>
                      )}

                      {idu.isFacingBreak && (
                        <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow-xs">
                          ✕ FACING BREAK
                        </span>
                      )}

                      {idu.links.length > 1 && (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                          {idu.links.length} links shared
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {idu.links.map((link, linkIdx) => {
                        const isDownlink = link.direction === "downlink";
                        return (
                          <span
                            key={`${link.direction}-${link.peerSite}-${link.port}-${linkIdx}`}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                              link.isFacingBreak
                                ? "border-rose-300 bg-rose-600 text-white"
                                : isDownlink
                                  ? "border-sky-200 bg-sky-50 text-sky-800"
                                  : "border-slate-300 bg-white text-slate-700"
                            }`}
                            title={link.linkId || undefined}
                          >
                            <span>
                              {isDownlink
                                ? `↓ Downlink${link.peerSite ? ` → ${link.peerSite}` : ""}`
                                : `↑ Uplink${link.peerSite ? ` ← ${link.peerSite}` : ""}`}
                            </span>
                            {link.port && (
                              <span
                                className={`font-normal ${
                                  link.isFacingBreak
                                    ? "text-rose-100"
                                    : "text-slate-500"
                                }`}
                              >
                                • {link.port}
                              </span>
                            )}
                          </span>
                        );
                      })}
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
                      onClick={() => {
                        if (!canLogin) return;
                        onLoginIdu?.(idu);
                      }}
                      disabled={!canLogin}
                      title={loginTooltip}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                        !canLogin
                          ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                          : idu.isFacingBreak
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
